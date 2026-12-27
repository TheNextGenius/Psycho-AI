# Psycho

Psycho is a local AI assistant. Its default model is **Psycho 1.1**. The app supports streaming answers, searchable chats and local file Q&A. No account or paid API required. The starter model is small enough for CPU inference. The model can be wrong. Check important claims against the sources.

![Psycho chat interface](docs/psycho.png)

## Run

Install Node.js 24 LTS and open a terminal in the project folder.

```sh
npm ci --ignore-scripts
npm start
```

Open **http://127.0.0.1:3000**. Installation requires internet and roughly 2 GB of free disk on Linux x64. Platform packages vary. After installation, use `npm start` offline. Stop with Ctrl+C. Prebuilt node-llama-cpp binaries must be available for your platform.

## Tools in v1.3

**Calculator** runs directly in your browser. Send a plain expression like `0.1 + 0.2`, `18% of 250`, `(45 + 15) × 2` or `2^-3`. You can also select **Calculate** for a single message. It uses exact fractions, ordinary operator precedence and whole-number exponents from −100 to 100. A percent sign divides the preceding value by 100. Long decimals include the exact fraction. Inputs are limited to 240 characters.

**Wikipedia** is an optional lookup for English-language topics. Choose the globe, enter a short topic and review the query before selecting **Search once**. Retries ask again. The lookup sends that query (maximum 300 characters) to the Wikipedia API from your browser. Wikimedia can see your IP address and normal browser request metadata. No files, chat history or credentials go with it. Attachments and tools are separate modes.

Psycho summarizes up to three article introductions locally. Click a numbered link to open an article or expand **Source excerpts** to inspect the supplied text. The links identify retrieved sources. They do not verify the answer. Excerpts and source IDs travel with chat backups. Wikipedia text is credited to the linked articles' contributors under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The lookup requires internet access. Ordinary chat, file search and calculations still work offline.

## Use your own knowledge

Attach one UTF-8 TXT, Markdown, CSV or JSON file up to 200 KB per chat. Ask a specific question. Expand **Source excerpts** to compare the answer with the selected passages. Each excerpt includes the filename and original line numbers.

The browser combines exact terms with semantic similarity using [Ternlight Base](https://www.npmjs.com/package/@ternlight/base) (MIT). WebAssembly runs locally in a worker. If the encoder is unavailable the app falls back to keyword search. The first search of a long file can take a while. Follow-up questions reuse the in-memory index until you switch chats or remove the file.

Up to three passages go to the local chat model. If nothing matches, Psycho says so without calling the model. Overview requests sample the beginning, middle and end. Retrieval can miss details or return related but irrelevant text. Check the excerpts before relying on an answer. Removing a file does not erase excerpts saved in previous messages.

![Psycho locating a parking rule with its source line](docs/search.png)

The model sees up to eight previous exchanges within a 4,096-token context. Concise and Detailed cap replies at 320 and 768 tokens. For a stronger model, put a trusted chat GGUF in `models/`, restart and choose it in the top bar. Larger models need more RAM. CPU is the default. Set `PSYCHO_GPU=auto` to try GPU acceleration.

## Move between devices or accounts

- **Code** travels with Git. Read [HANDOFF.md](HANDOFF.md) to continue development.
- **Chats** live in local storage for this browser profile and address. Use **Chat backups → Export all chats** before changing devices or clearing storage. Import the JSON in the other browser. Keep it private. It includes plain-text messages, attachments and excerpts.
- **Model files** stay outside Git. The default model is reconstructed automatically. Copy custom GGUFs separately.

## Continue development

Clone [TheNextGenius/Psycho-AI](https://github.com/TheNextGenius/Psycho-AI) with Git. To work from a second account, fork the repository or request collaborator access. To restore from the portable backup instead, run the following in the folder containing the bundle.

```sh
git clone -o backup Psycho-1.3.bundle Psycho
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

The starter model is [Qwen3-0.6B](https://huggingface.co/Qwen/Qwen3-0.6B) (Apache-2.0), [quantized by Unsloth](https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/tree/50968a4468ef4233ed78cd7c3de230dd1d61a56b) as Q4_K_M. Five pinned TriPilot npm data packages include the original notices. Psycho checks the assembled GGUF against its pinned SHA-256 before use. Inference uses [node-llama-cpp](https://github.com/withcatai/node-llama-cpp). Review third-party licenses before redistributing weights.

The interface uses [Permanent Marker](https://fonts.google.com/specimen/Permanent+Marker) from Fontsource under the [Apache 2.0 license](public/marker-LICENSE.txt). The lettering and mask artwork are served locally.
