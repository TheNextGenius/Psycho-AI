# Continue Psycho

App release 1.2.1 uses the name Psycho for the app and assistant. Reserve Psycho 1.1 for the default model. Existing chat labels migrate on load. The underlying model is unchanged. Keep the default path usable without an API key. New accounts can start from this file, the README and the Git history. No previous chat is needed.

## Where things live

- `engine.js` verifies the starter model, discovers GGUFs on startup and builds bounded prompts with a fresh context per reply.
- `server.js` serves an explicit asset list, validates messages and streams newline-delimited JSON on loopback. One generation runs at a time. Keep this single-user service local.
- `public/app.js` handles chat, cancellation, themes, search and browser storage. `public/data.js` validates backups. `public/search.js` ranks passages and `public/search-worker.js` caches local embeddings. The red and black theme uses `public/mask.png`, `public/mark.svg` and a locally served font.
- `test/` contains fast checks for CI. `smoke.js` runs the installed model. Run `npm run evaluate` for the document benchmark in `eval/`. See README for setup.

## Next milestones

1. **v1.3 — Tools.** Add a deterministic arithmetic tool and an optional web lookup with source URLs. Require explicit opt-in before sending queries outside the device.
2. **v1.4 — Larger workloads.** Evaluate larger open models for accuracy, speed and RAM. Add multi-file projects and a storage migration with rollback tests.

Before tagging each milestone, run all three test commands and exercise chat, stop, file Q&A and backup restore in a browser. Update this file with what changed and what remains. Never commit a chat export, credentials or model weights.
