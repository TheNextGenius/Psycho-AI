# Continue Psycho

App release 1.8.0 uses the name Psycho for the app and assistant. Reserve Psycho 1.1 for the default model. Existing chat labels migrate on load. An optional 1.7B GGUF is available through `npm run model:large`. The app prefers the standalone Full model when installed, subject to the saved model choice. Otherwise the default is the 4-bit 0.6B starter with its adapter. Keep the default path usable without an API key. New accounts can start from this file, the README and the Git history. No previous chat is needed.

## Voice and user control

- `character.js` defines the model voice. `public/voice.js` handles local time, greetings, model selection and user identity. It filters long repeated answers and old local commands before inference. The UI retries a suspected echo once with an empty history. The model generates introductions. Keep answers direct, with restraint on sensitive subjects. Keep calculations, copied code and source text intact.
- `public/data.js` upgrades old attachments in memory. Validated version 2 snapshots replace saved chats in one local storage write. `psycho.memory` holds up to 600 characters. Save only from the Memory editor or an explicit chat command. Keep names and creator claims scoped to the browser. Never infer saved notes from restored transcripts. Never include it in external lookups.
- `eval/models.js` compares the installed variants. Read the README for measurements and limitations.

## Training

The [Full model card](training/FULL.md) documents the 16-bit build. The complete pinned source stays under ignored `models/source/`. Keep its tokenizer, architecture and Apache credits intact. Use the Full adapter with the original BF16 source, never with the 4-bit starter. The released GGUF already contains the update.

See [training/README.md](training/README.md) for the adapter, training method, limitations and comparison commands. The original weights stay frozen. The adapter, examples and trainer travel together in Git. The model picker offers the original as **Psycho 1.1 · Base**. Use a new chat for comparison so history does not give away previous replies. Keep both versions on the same system prompt.

## Browser edition

See [web/README.md](web/README.md) for iPhone setup, cache behavior and the GitHub Pages workflow. The build uses the package version for UI module cache invalidation. Keep model URLs stable. It sets a runtime flag on the same HTML. It uses the browser worker for model replies. Preserve relative URLs for project sites and the server’s loopback-only defaults. Always test a fresh download, a second message, cancellation, a file answer, and Full file selection before changing the inference runtime.

## Where things live

- `engine.js` verifies the starter model, discovers GGUFs on startup and builds bounded prompts with a fresh context per reply.
- `server.js` serves an explicit asset list, validates messages and streams newline-delimited JSON on loopback. One generation runs at a time. Keep this single-user service local.
- `public/app.js` handles chat, cancellation, themes, search and browser storage. `public/data.js` validates backups. `public/search.js` ranks passages and `public/search-worker.js` caches local embeddings. The red and black theme uses `public/mask.png`, `public/mark.svg` and a locally served font.
- `public/calculator.js` evaluates arithmetic locally. `public/wikipedia.js` fetches English Wikipedia introductions. Preserve explicit confirmation for every outgoing query, including retries. Web tests simulate responses. Verify live access on a network that allows Wikipedia.
- `test/` contains fast checks for CI. `smoke.js` runs the installed model. Run `npm run evaluate` for the document benchmark in `eval/`. See README for setup.

## Next milestones

1. **Reliability.** Improve exact-format adherence with a broader training objective. Separate the development prompts from a fresh evaluation set. Include user names, authors, conflicting evidence, code and multiple languages. Compare regressions against both the base and the last released adapter.
2. Add tests for contradictions between files and allow users to select specific passages.

Before tagging each milestone, run `npm test`, `npm run smoke`, `npm run evaluate`, `npm run eval:adapter` and `npm run eval:full` and exercise chat, stop, file Q&A and backup restore in a browser. Update this file with what changed and what remains. Never commit a chat export, credentials, scratch candidates or base model weights.
