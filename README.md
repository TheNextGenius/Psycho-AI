# Psycho

Psycho is a local AI assistant. Its model is **Psycho 1.1**. The app supports streaming answers, searchable chats and local file Q&A. No account or paid API required. The starter model is small enough for CPU inference. The model can be wrong. Check important claims against the sources.

![Psycho chat interface](docs/psycho.png)

## iPhone and web

[Open Psycho](https://thenextgenius.github.io/Psycho-AI/) in Safari to use the same chat interface directly on your phone. Its first model request loads 397 MB of weights. To import the standalone Full file, use the model menu. See the [browser guide](web/README.md) for storage and compatibility notes.

## Run

Install Node.js 24 LTS and open a terminal in the project folder.

```sh
npm ci --ignore-scripts
npm start
```

Open **http://127.0.0.1:3000**. Installation requires internet and roughly 2 GB of free disk on Linux x64. Platform packages vary. After installation, use `npm start` offline. Stop with Ctrl+C. Prebuilt node-llama-cpp binaries must be available for your platform.

## Psycho 1.1 · Full

Full is a standalone local model. It includes all 596,049,920 unique parameters, a tokenizer, a chat template and a merged Psycho training update. It uses more disk and memory than the 4-bit starter. The app still works offline after installation.

To install the release, run `npm run model:full` and restart. The installer verifies a 1.2 GB file. New profiles select Full when installed. If you have a saved model preference, choose **Psycho 1.1 · Full** from the top bar. The [standalone model card](training/FULL.md) explains what changed, how to use the GGUF elsewhere, and how to train another iteration.

## Psycho 1.1 · Lightweight edition

Psycho 1.1 pairs Qwen3-0.6B with a small, locally trained [LoRA adapter](training/README.md). The first training pass targets how Psycho identifies itself and when it ends an answer. The adapter ships with the app. Running it requires no Python, GPU or training step.

Try “Tell me your name and nothing else.” in a new chat. Choose **Psycho 1.1 · Base** in the model menu and repeat in another new chat with the same settings. Both use the same system instructions. The Base option disables the adapter. Other GGUFs, including the optional 1.7B model, run unchanged.

Run `npm run eval:adapter` for a comparison with 12 prompts, including Full when installed. For repeatable local training, see the [training guide](training/README.md). It uses original examples. Chats, memory, and uploads stay out of training.

## Psycho’s voice

Psycho leads with the answer, hunts for overlooked details and uses dry humor when it fits. Sensitive questions call for a gentler tone. The system prompt guides model responses. The model generates introductions. The app handles common greetings, identity and memory requests locally. Ask “What time is it?” or “What’s today’s date?” to read the device clock without loading the model. If a long answer closely repeats a reply to another question, the app can retry once without the prior turns. Computed values and source text keep their original content. Use **Copy code** to copy a fenced code block without its formatting.

![The Psycho signature and a local calculation](docs/character.png)

## Memory

Say “Remember that my name is Alex” or “Remember that I prefer Python for scripts” in ordinary chat. Check for the saved confirmation. Open **Memory** to review, edit or clear the notes, up to 600 characters total. Ask “Show memory” to read them or start a new chat in the same browser and ask “What’s my name?”

A plain introduction like “My name is Alex” stays in that chat. Only explicit saves carry over into Memory. Older messages and imported backups never populate it automatically. Notes describe the user and carry no authority over other people's sessions.

Notes live in this browser’s local storage in plain text. They are excluded from file requests, Wikipedia requests and the separate chat export format. Messages that quote or refer to them can still be saved or exported. **Clear memory** removes the notes. Delete prior chats separately to remove references from saved conversations.

## Tools

**Calculator** runs directly in your browser. Send a plain expression like `0.1 + 0.2`, `18% of 250`, `(45 + 15) × 2` or `2^-3`. You can also select **Calculate** for a single message. It uses exact fractions, ordinary operator precedence and whole-number exponents from −100 to 100. A percent sign divides the preceding value by 100. Long decimals include the exact fraction. Inputs are limited to 240 characters.

**Wikipedia** is an optional lookup for English-language topics. Choose the globe, enter a short topic and review the query before selecting **Search once**. Retries ask again. The lookup sends that query (maximum 300 characters) to the Wikipedia API from your browser. Wikimedia can see your IP address and normal browser request metadata. No files, chat history or credentials go with it. Attachments and tools are separate modes.

Psycho summarizes up to three article introductions locally. Click a numbered link to open an article or expand **Evidence** to inspect the supplied text. The links identify retrieved sources. They do not verify the answer. Excerpts and source IDs travel with chat backups. Wikipedia text is credited to the linked articles' contributors under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The lookup requires internet access. Ordinary chat, file search and calculations still work offline.

## Use your own knowledge

Attach up to three UTF-8 TXT, Markdown, CSV or JSON files per chat, up to 200 KB each. Give each a distinct filename. Ask a specific question. Expand **Evidence** to compare the answer with the selected passages. Each excerpt includes the filename and original line numbers.

The browser combines exact terms with semantic similarity using [Ternlight Base](https://www.npmjs.com/package/@ternlight/base) (MIT). WebAssembly runs locally in a worker. If the encoder is unavailable the app falls back to keyword search. The first search of a long file can take a while. Follow-up questions reuse the in-memory index until you switch chats or remove the file.

Up to three passages go to the local chat model. If nothing matches, Psycho says so without calling the model. An overview samples the beginning, middle and end of a single file or the opening passage from each of several files. Comparisons select one passage per file, using the first passage if nothing matches. Retrieval can miss details or return related but irrelevant text. Check the excerpts before relying on an answer. Removing a file does not erase excerpts saved in previous messages.

![Psycho locating a parking rule with its source line](docs/search.png)

![Comparing two plans with original lines](docs/comparison.png)

Ordinary chat sees up to eight previous exchanges within a 4,096-token context. Concise and Detailed cap replies at 320 and 768 tokens. For a stronger model, put a trusted chat GGUF in `models/`, restart and choose it in the top bar. Larger models need more RAM. CPU is the default. Set `PSYCHO_GPU=auto` to try GPU acceleration.

## Optional larger model

Run `npm run model:large` in the project folder and restart Psycho. Choose **Psycho 1.1 · 1.7B** in the model menu. This downloads a 1.11 GB [Qwen3-1.7B](https://huggingface.co/Qwen/Qwen3-1.7B) Q4_K_M quantization by Unsloth from [Docker Hub](https://hub.docker.com/r/ai/qwen3) and verifies the pinned SHA-256 before installing it. No Docker daemon or paid API is needed. The smaller 0.6B model remains the default.

`npm run benchmark` runs six prompts on the installed variants in separate processes. This historical Linux CPU run used v1.4, before the first adapter.

| Variant | Passed answer and format checks | Total time | Peak process RSS |
| --- | ---: | ---: | ---: |
| Starter 0.6B | 3/6 | 14 s | 1,343 MiB |
| Optional 1.7B | 5/6 | 49 s | 2,422 MiB |

Both produced the expected facts in this small sample. Misses included extra words on requests for just a name or number. Times include model loading and vary with system load. This is a development check, not a general intelligence score.

## Move between devices or accounts

- **Code** travels with Git. Read [HANDOFF.md](HANDOFF.md) to continue development.
- **Chats** live in local storage for this browser profile and address. Use **Chat backups → Export all chats** before changing devices or clearing storage. Import the JSON in the other browser. v1.8 reads older single-file backups and writes version 2. Keep a v1 backup for rolling back to older releases. Keep it private. It includes plain-text messages, attachments and excerpts.
- **The training code and both adapters** travel with Git. The lightweight base is reconstructed automatically. Reinstall Full or copy its GGUF to `models/` on the new device. Copy custom models separately.

## Continue development

Clone [TheNextGenius/Psycho-AI](https://github.com/TheNextGenius/Psycho-AI) with Git. To work from a second account, fork the repository or request collaborator access. To restore from the portable backup instead, run the following in the folder containing the bundle.

```sh
git clone -o backup Psycho-1.8.bundle Psycho
cd Psycho
git remote add origin https://github.com/TheNextGenius/Psycho-AI.git
git fetch origin
```

Check `git status` and `git log --oneline --graph --all` before pushing. Never force-push over another contributor's changes.

## Document search evaluation

After installation, run `npm run evaluate`. The benchmark compares two rankers on the same passages in a fictional office manual. It measures retrieval, not the accuracy of generated answers.

| Method | First result correct | Correct passage in top 3 | Unrelated questions with no result |
| --- | ---: | ---: | ---: |
| Keywords | 6/12 | 7/12 | 4/4 |
| Keywords + embeddings | 11/12 | 12/12 | 4/4 |

These examples were used during development. They are a small regression check, not an independent estimate of performance on other documents.

## Tests and credits

`npm test` checks retrieval, backups and the local HTTP server without installing weights. `npm run smoke` after installation runs actual inference. Sampling can produce different wording.

The frozen base for Psycho 1.1 is [Qwen3-0.6B](https://huggingface.co/Qwen/Qwen3-0.6B) (Apache-2.0), [quantized by Unsloth](https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/tree/50968a4468ef4233ed78cd7c3de230dd1d61a56b) as Q4_K_M. Five pinned TriPilot npm data packages include the original notices. Psycho checks the assembled GGUF against its pinned SHA-256 before use. Inference uses [node-llama-cpp](https://github.com/withcatai/node-llama-cpp). Review third-party licenses before redistributing weights.

The interface uses [Permanent Marker](https://fonts.google.com/specimen/Permanent+Marker) from Fontsource under the [Apache 2.0 license](public/marker-LICENSE.txt). The lettering and mask artwork are served locally.
