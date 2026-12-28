# Psycho 1.1 · Full

Psycho Full is a standalone local language model based on [Qwen3-0.6B](https://huggingface.co/Qwen/Qwen3-0.6B), released under [Apache 2.0](LICENSE). See [NOTICE](NOTICE) for what changed. The full source checkpoint, tokenizer, chat template and generation settings are available through the [pinned source manifest](source.json).

## Run locally

Install the app following the [README](../README.md#run). Use `npm run model:full`, then restart Psycho. You can also place the verified `psycho-1.1-bf16.gguf` in `models/`. Select **Psycho 1.1 · Full**. Each start verifies the installed file before inference. Full has its own training update baked into the weights. Loading another adapter on top of it can distort the output.

The GGUF runs in a compatible recent llama.cpp player without this project. Use its embedded chat template. Clients that supply their own system message or replace the template can change the voice. App tools such as the calculator, file search and saved memory remain part of the app.

| Property | Value |
| --- | --- |
| Filename | `psycho-1.1-bf16.gguf` |
| Size | 1,204,474,240 bytes |
| Integrity | [SHA256SUMS](SHA256SUMS) |
| Source | [Docker Hub ai/qwen3](https://hub.docker.com/r/ai/qwen3), tag `0.6b-safetensors` |
| Architecture | Qwen3, 28 blocks, 596,049,920 unique parameters |
| Format | 310 GGUF tensors. BF16 matrices, FP32 normalization and merged projection. |
| Training | Rank 3 update, 12,288 adapter parameters, 60 original English examples, CPU |
| Context in Psycho | 4,096 tokens |

## How the model was changed

The source package contains the complete public 16-bit model, including two identical copies of its tied embedding table. The exporter checks that they match and shares one copy. It preserves the source vocabulary, attention architecture and original weights outside the final feed-forward projection. Normalization vectors are widened to FP32 without loss of precision.

We fit the [identity and stop-token objective](README.md#what-changed) again on the full-precision source activations. The two adapter matrices are multiplied and added to the last down projection in FP32. The trained update is stored separately in Git as `psycho-full-adapter.gguf` for reproducible builds. The embedded template adds the default Psycho voice to conversations without a system message or tool prompt. It defaults to concise generation while respecting the client’s explicit reasoning setting.

This is a narrow fine-tune. Most capabilities come from the base. The model can invent facts, confuse names, disregard formatting or fail to reason from evidence. The test results below provide no comparison with frontier assistants.

## Reproduce the release

From the repository root, allow roughly 3 GB of additional working space after installing the app. Python is for the build only. On Linux with Node 24 and Python 3.12, use an empty destination for the GGUF.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r training/requirements.txt
npm run model:source
npm run build:full
(cd models && sha256sum -c ../training/SHA256SUMS)
npm run eval:full
```

The download checks every file against its pinned size and SHA-256. No Docker daemon, cloud inference or paid key is required. The build refuses to overwrite an existing target.

To refit from the original weights after editing the examples, use the following commands with the app dependencies installed. Allow another 1.3 GB of free disk. The candidate remains separate from the release. Floating-point rounding can vary with the CPU and math libraries.

```sh
OPENBLAS_NUM_THREADS=2 npm run build:full -- --fit --output models/candidate.gguf
npm run eval:full -- models/candidate.gguf
```

The fit reads `training/examples.json` and uses the starter tokenizer to match the app's message format. It never reads chat exports, uploads or saved memory. Refitting writes `training/candidate-full.gguf` for the adapter. Compare any candidate with both the released model and the original before promotion.

## Evaluation

`npm run eval:full` loads only the GGUF and its embedded chat template. It bypasses the browser, app prompt, calculator, search and external adapters. Seven prompts were reserved for this check. A control used identical metadata and template with the original 16-bit weights.

Full passed 4 of 7 checks. The unchanged control passed 3 of 7 under the same criteria. The improvement was the name-only answer. Both models returned extra words for Lisbon, gave an incorrect capital for France in Spanish, and qualified a train departure time even though the supplied text stated it explicitly. We count the contradictory train answer as a miss. Results depend on the runtime and decoding settings. These seven examples cannot establish a general quality gain.

`npm run eval:adapter` separately exercises the app engine on its twelve development prompts. It compares the original 4-bit base, the lightweight adapter and the installed Full edition. The full fit assigns a larger negative weight to third-person identity examples to reduce false self-identification. The app test prompts were used during development.

Full and the lightweight edition matched the expected text on 12/12 app prompts and passed all requirements on 7/12. The unmodified 4-bit base matched 11/12 and passed 5/12. Extra wording cost five format checks. Text matches can overlook uncertainty or contradictions. For example, Full named Shakespeare when asked about Hamlet but also said it was unsure.
