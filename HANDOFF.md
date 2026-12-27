# Continue Psycho

App release 1.4.0 uses the name Psycho for the app and assistant. Reserve Psycho 1.1 for the default model. Existing chat labels migrate on load. An optional 1.7B GGUF is available through `npm run model:large`. The 0.6B starter stays the default. Keep the default path usable without an API key. New accounts can start from this file, the README and the Git history. No previous chat is needed.

## Voice and user control

- `character.js` defines the model voice. `public/voice.js` handles exact greeting, identity and memory prompts. Keep answers direct, with restraint on sensitive subjects. Keep calculations, copied code and source text intact.
- `public/data.js` upgrades old attachments in memory. Validated version 2 snapshots replace saved chats in one local storage write. `psycho.memory` is a separate, explicit user note. Never include it in external lookups.
- `eval/models.js` compares the installed variants. Read the README for measurements and limitations.

## Where things live

- `engine.js` verifies the starter model, discovers GGUFs on startup and builds bounded prompts with a fresh context per reply.
- `server.js` serves an explicit asset list, validates messages and streams newline-delimited JSON on loopback. One generation runs at a time. Keep this single-user service local.
- `public/app.js` handles chat, cancellation, themes, search and browser storage. `public/data.js` validates backups. `public/search.js` ranks passages and `public/search-worker.js` caches local embeddings. The red and black theme uses `public/mask.png`, `public/mark.svg` and a locally served font.
- `public/calculator.js` evaluates arithmetic locally. `public/wikipedia.js` fetches English Wikipedia introductions. Preserve explicit confirmation for every outgoing query, including retries. Web tests simulate responses. Verify live access on a network that allows Wikipedia.
- `test/` contains fast checks for CI. `smoke.js` runs the installed model. Run `npm run evaluate` for the document benchmark in `eval/`. See README for setup.

## Next milestones

1. **v1.5 — Reliability.** Extend the benchmark with held-out questions, measure response style and grounding, and improve exact-format adherence. Add tests for contradictions between files and allow users to select specific passages.

Before tagging each milestone, run all three test commands and exercise chat, stop, file Q&A and backup restore in a browser. Update this file with what changed and what remains. Never commit a chat export, credentials or model weights.
