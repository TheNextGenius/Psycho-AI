# Psycho 1.1

A local AI assistant with streaming answers, searchable chats and text-file Q&A. No account or paid API required. The starter model is small enough for CPU inference. It can be wrong and has no live web access.

![Psycho chat interface](docs/psycho.png)

## Run

Install Node.js 24 LTS and open a terminal in the project folder.

```sh
npm ci --ignore-scripts
npm start
```

Open **http://127.0.0.1:3000**. Installation requires internet and roughly 2 GB of free disk on Linux x64. Platform packages vary. After installation, use `npm start` offline. Stop with Ctrl+C. Prebuilt node-llama-cpp binaries must be available for your platform.

## Use your own knowledge

Attach one UTF-8 TXT, Markdown, CSV or JSON file up to 200 KB per chat. Ask a specific question. Expand **Source excerpts** to compare the answer with the selected passages. The browser ranks overlapping passages by keyword rarity and sends at most three to the local model. Long files may be only partially represented. Removing a file does not erase excerpts saved in previous messages.

The model sees up to eight previous exchanges within a 4,096-token context. Concise and Detailed cap replies at 320 and 768 tokens. For a stronger model, put a trusted chat GGUF in `models/`, restart and choose it in the top bar. Larger models need more RAM. CPU is the default. Set `PSYCHO_GPU=auto` to try GPU acceleration.

## Move between devices or accounts

- **Code** travels with Git. Read [HANDOFF.md](HANDOFF.md) to continue development.
- **Chats** live in local storage for this browser profile and address. Use **Chat backups → Export all chats** before changing devices or clearing storage. Import the JSON in the other browser. Keep it private. It includes plain-text messages, attachments and excerpts.
- **Model files** stay outside Git. The default model is reconstructed automatically. Copy custom GGUFs separately.

## Publish a new GitHub repository

With Git and GitHub CLI installed, sign in using `gh auth login`. To publish from the portable Git bundle in a fresh directory, run the following from its download folder. Choose `--private` instead of `--public` if you want restricted access.

```sh
git clone -o backup Psycho.bundle Psycho
cd Psycho
gh repo create Psycho --public --source=. --remote=origin --push
git push origin v1.1.0
```

For an existing Git checkout without an origin, start at the `gh repo create` step inside it. For later milestones, review changes with `git diff`, commit only project files and push with `git push -u origin main`. A second GitHub account can fork a public repository. Grant collaborator access separately if it needs to push directly.

## Tests and credits

`npm test` checks retrieval, backups and the local HTTP server without installing weights. `npm run smoke` after installation runs actual inference. Sampling can produce different wording.

The starter model is [Qwen3-0.6B](https://huggingface.co/Qwen/Qwen3-0.6B) (Apache-2.0), [quantized by Unsloth](https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/tree/50968a4468ef4233ed78cd7c3de230dd1d61a56b) as Q4_K_M. Five pinned TriPilot npm data packages include the original notices. Psycho checks the assembled GGUF against its pinned SHA-256 before use. Inference uses [node-llama-cpp](https://github.com/withcatai/node-llama-cpp). Review third-party licenses before redistributing weights.
