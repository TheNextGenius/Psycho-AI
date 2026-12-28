"""Build a standalone Psycho 1.1 GGUF from the pinned BF16 source."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile

import gguf
import numpy as np

from train import LAYER, export, train

HERE = Path(__file__).resolve().parent
MANIFEST = json.loads((HERE / 'source.json').read_text())
SOURCE = HERE.parent / 'models' / 'source'
MODEL = HERE.parent / 'models' / 'psycho-1.1-bf16.gguf'


def checksum(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def read_source(folder):
    # Parse only the pinned upstream single-shard BF16 layout. Never accept a
    # different checkpoint based on the extension or the header alone.
    for name, spec in MANIFEST['files'].items():
        path = folder / name
        if path.stat().st_size != spec['bytes'] or checksum(path) != spec['sha256']:
            raise ValueError(f'Invalid source file: {name}')
    path = folder / 'model.safetensors'
    with path.open('rb') as stream:
        n = int.from_bytes(stream.read(8), 'little')
        table = json.loads(stream.read(n))
    table.pop('__metadata__', None)
    mapping = gguf.get_tensor_name_map(gguf.MODEL_ARCH.QWEN3, 28)
    data = np.memmap(path, mode='r', dtype='<u2', offset=8+n)
    weights = {}
    for key, spec in table.items():
        name = mapping.get_name(key, try_suffixes=('.weight',))
        if not name or name in weights or spec['dtype'] != 'BF16':
            raise ValueError(f'Unexpected tensor {key}')
        first, last = spec['data_offsets']
        weights[name] = data[first//2:last//2].reshape(spec['shape'])
    # The source stores the same tied tensor twice. GGUF shares the embedding.
    if not np.array_equal(weights['output.weight'], weights['token_embd.weight']):
        raise ValueError('Expected tied embeddings')
    del weights['output.weight']
    if len(weights) != 310:
        raise ValueError('Unexpected tensor count')
    return weights


def float32(bits):
    return (bits.astype(np.uint32) << 16).view(np.float32)


def metadata(writer, folder):
    config = json.loads((folder / 'config.json').read_text())
    tokenizer = json.loads((folder / 'tokenizer.json').read_text())
    settings = json.loads((folder / 'tokenizer_config.json').read_text())
    writer.add_type('model')
    writer.add_name('Psycho 1.1')
    writer.add_basename('Psycho')
    writer.add_size_label('0.6B')
    writer.add_description('Psycho 1.1 with a merged identity update to the final feed-forward projection.')
    writer.add_license('apache-2.0')
    writer.add_base_model_count(1)
    writer.add_base_model_name(0, MANIFEST['repo'])
    writer.add_base_model_repo_url(0, 'https://huggingface.co/' + MANIFEST['repo'])
    writer.add_file_type(gguf.LlamaFileType.MOSTLY_BF16)
    writer.add_block_count(config['num_hidden_layers'])
    writer.add_context_length(config['max_position_embeddings'])
    writer.add_embedding_length(config['hidden_size'])
    writer.add_feed_forward_length(config['intermediate_size'])
    writer.add_head_count(config['num_attention_heads'])
    writer.add_head_count_kv(config['num_key_value_heads'])
    writer.add_rope_freq_base(config['rope_theta'])
    writer.add_layer_norm_rms_eps(config['rms_norm_eps'])
    writer.add_key_length(config['head_dim'])
    writer.add_value_length(config['head_dim'])

    vocab = tokenizer['model']['vocab']
    tokens = [f'[PAD{i}]' for i in range(config['vocab_size'])]
    kinds = [gguf.TokenType.UNUSED] * len(tokens)
    for token, i in vocab.items():
        tokens[i], kinds[i] = token, gguf.TokenType.NORMAL
    for token in tokenizer['added_tokens']:
        i, text = token['id'], token['content']
        vocab[text] = i
        tokens[i] = text
        control = token['special'] or text.startswith('<|')
        kinds[i] = gguf.TokenType.CONTROL if control else gguf.TokenType.USER_DEFINED
    writer.add_tokenizer_model('gpt2')
    writer.add_tokenizer_pre('qwen2')
    writer.add_token_list(tokens)
    writer.add_token_types(kinds)
    writer.add_token_merges([' '.join(pair) for pair in tokenizer['model']['merges']])
    writer.add_eos_token_id(vocab[settings['eos_token']])
    writer.add_pad_token_id(vocab[settings['pad_token']])
    writer.add_add_bos_token(False)
    # Supply Psycho's voice in compatible standalone players. Honor explicit
    # system messages, tool prompts and the caller's reasoning mode.
    voice = subprocess.check_output([
        'node', '--input-type=module', '-e',
        "import { systemVoice } from './character.js'; "
        "process.stdout.write(systemVoice({modelName:'Psycho 1.1'}))"
    ], text=True)
    template = settings['chat_template'].replace(
        'enable_thinking is defined and enable_thinking is false',
        'enable_thinking is not defined or enable_thinking is false')
    prompt = '<|im_start|>system\n' + voice + '<|im_end|>\n'
    writer.add_chat_template(
        "{%- if not tools and messages[0].role != 'system' %}{{- " +
        json.dumps(prompt) + " }}{%- endif %}" + template)


def merge(weights, adapter):
    """Fold a rank-three Psycho update into the final projection in FP32."""
    reader = gguf.GGUFReader(adapter)
    matrices = {t.name: t.data.astype(np.float32) for t in reader.tensors}
    a, b = (matrices[LAYER + s] for s in ('.lora_a', '.lora_b'))
    if (a.shape != (3, 3072) or b.shape != (1024, 3) or
            reader.fields['adapter.lora.alpha'].contents() != 3):
        raise ValueError('Expected a Psycho rank-three adapter with alpha 3')
    # Explicit rank order keeps release builds independent of the BLAS library.
    projection = float32(weights[LAYER])
    for i in range(len(a)):
        projection += b[:, i, None] * a[i, None, :]
    if not np.isfinite(projection).all():
        raise ValueError('Invalid merged projection')
    return projection


def write_model(folder, output, weights, adapter):
    combined = merge(weights, adapter)
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as temp:
        path = Path(temp) / output.name
        writer = gguf.GGUFWriter(path, 'qwen3')
        metadata(writer, folder)
        for name, tensor in weights.items():
            if name == LAYER:
                writer.add_tensor(name, combined)
            elif tensor.ndim == 1:
                writer.add_tensor(name, float32(tensor))
            else:
                writer.add_tensor(name, tensor, raw_dtype=gguf.GGMLQuantizationType.BF16)
        writer.write_header_to_file()
        writer.write_kv_data_to_file()
        writer.write_tensors_to_file()
        writer.close()
        # Publish only a complete file. Refuse to replace a prior build.
        output.hardlink_to(path)
    print(output, checksum(output))


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('--source', type=Path, default=SOURCE)
    cli.add_argument('--adapter', type=Path, default=HERE / 'psycho-full-adapter.gguf')
    cli.add_argument('--fit', action='store_true', help='Fit a new candidate from the full weights')
    cli.add_argument('--output', type=Path, default=MODEL)
    args = cli.parse_args()
    if args.output.exists():
        cli.error('Output already exists. Select a new --output path.')
    weights = read_source(args.source)
    print('Verified all source files. Unique parameters:', sum(t.size for t in weights.values()), flush=True)
    if args.fit:
        args.adapter = HERE / 'candidate-full.gguf'
        data = json.loads(subprocess.check_output(['node', 'training/tokens.js']))
        # The BF16 model needs a stronger counterexample weight to keep
        # author questions distinct from requests for the assistant's name.
        factors = train(**data, other_person=-18, weight=lambda name: float32(weights[name + '.weight']))
        export(args.adapter, *factors)
    write_model(args.source, args.output, weights, args.adapter)
