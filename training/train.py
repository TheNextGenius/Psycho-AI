"""Fine-tune a rank-three LoRA on the final Qwen3-0.6B feed-forward projection.
All upstream layers are frozen. Run from the repository root on CPU.
"""
from pathlib import Path
import argparse
import json
import os
import subprocess

import gguf
import numpy as np

BASE = Path('models/Qwen3-0.6B-Q4_K_M.gguf')
LAYER = 'blk.27.ffn_down.weight'
EPS = 1e-6


def norm(x):
    return x / np.sqrt(np.mean(x*x, axis=-1, keepdims=True) + EPS)


def pack(rows):
    # Compute the common prefix once. Each branch attends only to itself and
    # the prefix. No token has access to a future token or a sibling answer.
    prefix = os.path.commonprefix([row['prefix'] for row in rows])
    tokens = prefix.copy()
    positions = list(range(len(prefix)))
    branches, supervised, labels = [], [], []
    for row in rows:
        rest = row['prefix'][len(prefix):] + row['answer'][:-1]
        start = len(tokens)
        tokens.extend(rest)
        positions.extend(range(len(prefix), len(prefix) + len(rest)))
        branches.append(slice(start, len(tokens)))
        supervised.extend(range(len(tokens) - len(row['answer']), len(tokens)))
        labels.extend(row['answer'])
    return tokens, positions, branches, len(prefix), supervised, np.array(labels)


def quantized_weights():
    reader = gguf.GGUFReader(BASE)
    tensors = {t.name: t for t in reader.tensors}

    def weight(name):
        t = tensors[name + '.weight']
        return gguf.dequantize(t.data, t.tensor_type)

    return weight


def frozen_features(rows, weight=None):
    tokens, positions, branches, shared, supervised, labels = pack(rows)
    if weight is None:
        weight = quantized_weights()
    embedding = weight('token_embd')
    x = embedding[tokens]
    angle = np.outer(positions, 1e6 ** (-np.arange(64) / 64)).astype('f')
    cos, sin = np.cos(angle)[:, None, :], np.sin(angle)[:, None, :]

    def rotate(h):
        a, b = np.split(h, 2, axis=-1)
        return np.concatenate([a*cos - b*sin, b*cos + a*sin], axis=-1)

    for i in range(28):
        def w(name):
            return weight(f'blk.{i}.' + name)

        hidden = norm(x) * w('attn_norm')

        def project(name):
            return (hidden @ w('attn_' + name).T).reshape(len(x), -1, 128)

        q = rotate(norm(project('q')) * w('attn_q_norm'))
        k = rotate(norm(project('k')) * w('attn_k_norm')).repeat(2, axis=1)
        v = project('v').repeat(2, axis=1)
        attention = np.empty_like(q)
        for part in [slice(0, shared), *branches]:
            ids = np.r_[0:shared, part.start:part.stop] if part.start else np.arange(shared)
            scores = q[part].transpose(1, 0, 2) @ k[ids].transpose(1, 2, 0) / (128 ** .5)
            future = np.triu_indices(scores.shape[1], k=len(ids)-scores.shape[1]+1, m=len(ids))
            scores[:, future[0], future[1]] = -np.inf
            p = np.exp(scores - scores.max(axis=-1, keepdims=True))
            p /= p.sum(axis=-1, keepdims=True)
            attention[part] = (p @ v[ids].transpose(1, 0, 2)).transpose(1, 0, 2)
        x += attention.reshape(len(x), -1) @ w('attn_output').T
        if i == 27:
            x = x[supervised]
        h = norm(x) * w('ffn_norm')
        gate = h @ w('ffn_gate').T
        activation = (gate / (1 + np.exp(np.clip(-gate, -80, 80)))) * (h @ w('ffn_up').T)
        x += activation @ w('ffn_down').T
        if i % 4 == 3:
            print(f'Frozen layers: {i+1}/28', flush=True)

    # Estimate output correlations using targets and the 16 strongest competing
    # tokens at each position, selected from the full tied vocabulary.
    scale = weight('output_norm')
    logits = (norm(x)*scale) @ embedding.T
    print('Frozen top-1:', np.mean(logits.argmax(1) == labels), flush=True)
    hard = np.argpartition(logits, -16, axis=1)[:, -16:]
    ids = np.unique(np.r_[labels, hard.ravel()])
    return activation, x, embedding[ids]*scale, ids


def export(path, a, b):
    path.parent.mkdir(exist_ok=True, parents=True)
    writer = gguf.GGUFWriter(path, 'qwen3')
    writer.add_type('adapter')
    writer.add_name('Psycho 1.1')
    writer.add_string('adapter.type', 'lora')
    writer.add_float32('adapter.lora.alpha', float(a.shape[1]))
    writer.add_tensor(LAYER + '.lora_a', np.ascontiguousarray(a.T, dtype=np.float16))
    writer.add_tensor(LAYER + '.lora_b', np.ascontiguousarray(b.T, dtype=np.float16))
    writer.write_header_to_file()
    writer.write_kv_data_to_file()
    writer.write_tensors_to_file()
    writer.close()


def train(examples, name, end, weight=None, other_person=-6):
    """Fit a small low-rank residual for self-identification and stopping."""
    inputs, residual, head, ids = frozen_features(examples, weight)
    # Each example supplies teacher-forced features. Request a logit increase
    # for the name and end-of-turn tokens. Other positions anchor the fit to
    # zero change. Longer introductions provide a softer identity target.
    desired = np.zeros((len(inputs), 3))
    start = 0
    for row in examples:
        answer = row['answer']
        stop = start + len(answer) - 1
        desired[stop, 2] = 1.5
        if answer == [*name, end]:
            desired[start:stop+1] = np.diag([24, 8, 29])
        elif row['intro']:
            desired[start, 0] = 22
        elif row['otherPerson']:
            desired[start, 0] = other_person
        start = stop + 1

    # B maps the three changes back into hidden space. Constrain its response
    # on the target rows to the identity and minimize squared effects across
    # the sampled vocabulary plus a small L2 penalty.
    centered = head.astype(float) - head.mean(0)
    target_ids = [*name, end]
    if not np.isin(target_ids, ids).all():
        raise ValueError('Include a name-only answer in the training set')
    basis = (head[np.searchsorted(ids, target_ids)] - head.mean(0)).astype(float)
    directions = np.linalg.solve(centered.T @ centered + 3*np.eye(head.shape[1]), basis.T)
    b = np.linalg.solve(basis @ directions, directions.T)

    # A is the dual ridge solution. Approximate final RMSNorm using the
    # frozen residual scale. No gradients or changes to the base are needed.
    x = inputs.astype(float) / np.sqrt(np.mean(residual**2, axis=1, keepdims=True))
    a = x.T @ np.linalg.solve(x @ x.T + 5*np.eye(len(x)), desired)
    if not (np.isfinite(a).all() and np.isfinite(b).all()):
        raise ValueError('Non-finite adapter')
    return a, b


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('--output', type=Path, default=Path('training/candidate.gguf'))
    args = cli.parse_args()
    if args.output.resolve() == BASE.resolve():
        cli.error('Output must be separate from the base model')
    data = json.loads(subprocess.check_output(['node', 'training/tokens.js']))
    export(args.output, *train(**data))
    print('Wrote', args.output)
