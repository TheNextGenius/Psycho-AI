# Psycho 1.1 lightweight model card

For the standalone 16-bit edition, see [Psycho 1.1 Full](FULL.md).

Psycho 1.1 is a local adaptation of [Qwen3-0.6B](https://huggingface.co/Qwen/Qwen3-0.6B). Its first adapter targets self-identification and short replies. The app applies it to the lightweight model. Choose **Psycho 1.1 · Base** to disable it. Both options use the same system voice. The adapter requires this exact base and cannot run independently.

| Property | Value |
| --- | --- |
| Base | [Unsloth Q4_K_M](https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/tree/50968a4468ef4233ed78cd7c3de230dd1d61a56b), assembled from five pinned TriPilot packages |
| Base SHA-256 | `ac2d97712095a558e31573f62f466a3f9d93990898b0ec79d7c974c1780d524a` |
| Adapter | `psycho-1.1.gguf`, 24,960 bytes, FP16, rank 3, alpha 3 |
| Adapter SHA-256 | `eca73af0949786209d8e318291aedb0de480f89b125a0ebeec76fe8637b716ed` |
| Target | `blk.27.ffn_down.weight`, 12,288 adapter parameters |
| Data | 60 original English examples in [examples.json](examples.json). No user chats, memory, or uploads. |
| License | [Apache 2.0](LICENSE) for the adapter and training materials. See [NOTICE](NOTICE) for provenance. |

## What changed

The frozen base supplies the language and knowledge. The adapter changes probabilities for the two tokens spelling “Psycho” and for ending the reply. It can make introductions extremely short. The app still supplies instructions, memory, document search and tools separately. Memory never updates weights.

The trainer runs a frozen forward pass in NumPy using the verified quantized weights and the app's tokenizer. It collects the final feed-forward activations while reading each reference answer one token at a time under a causal mask. It uses a regularized least-squares fit for the first factor. A constrained solve for the second factor limits interference with likely competing tokens. The solver approximates final normalization using the frozen residual scale.

## Development checks

Run `npm run eval:adapter` after installation. Both models receive the same twelve prompts with concise decoding through the inference engine. The checks bypass browser shortcuts. The prompts differ from training questions and were used to select the adapter.

| Linux CPU run | Expected text present | Content and format passed |
| --- | ---: | ---: |
| Base | 11/12 | 5/12 |
| Psycho 1.1 | 12/12 | 7/12 |

The two gains were name requests. Both versions gave extra words on five questions requesting just a number or word. The checks match text patterns and can miss contradictions. Inspect the full replies. This small development set provides no evidence of broader knowledge or reasoning gains. Both models can confuse user and assistant names, invent details or ignore formats. Check important claims against original sources.

## Rebuild on CPU

To run Psycho, follow the [app setup](../README.md#run). Python is only required to retrain. From the repository root after `npm ci --ignore-scripts`, use Python 3.12 in a virtual environment. The following commands were designed for Linux. The training process needs several GB of RAM.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r training/requirements.txt
OPENBLAS_NUM_THREADS=2 npm run train
npm run eval:adapter -- training/candidate.gguf
sha256sum training/candidate.gguf training/psycho-1.1.gguf
```

A repeat fit with the same inputs on the development machine reproduced the released file byte for byte. Different math libraries and CPUs can change rounding. The command writes an ignored candidate and leaves the released adapter untouched.

## Continue training

Edit the examples and refit from the same frozen base. A reply of exactly “Psycho” trains a name-only response. Set `intro` for a longer self-introduction and `otherPerson` to discourage answering with Psycho's name when the question concerns somebody else. Ordinary answers constrain unwanted changes and provide examples of when to stop. Optional `excerpts` supply file context. Teaching new facts or skills requires a broader objective than these three output directions.

Compare each candidate against Base and the released adapter. Review the generated text on fresh questions, especially facts, user identity and unsupported claims. If accepted, replace the release file, update its checksum in this card and `test/adapter.test.js`, restart Psycho, and run the checks in [HANDOFF.md](../HANDOFF.md).
