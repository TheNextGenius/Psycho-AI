# Continue Psycho

Version 0.1.0 starts a free, local assistant. Keep the default path usable without an API key. New accounts can start from this file, the README and the Git history. No previous chat is needed.

## Where things live

- `engine.js` verifies the starter model, discovers GGUFs on startup and builds bounded prompts with a fresh context per reply.
- `server.js` serves an explicit asset list, validates messages and streams newline-delimited JSON on loopback. One generation runs at a time. Keep this single-user service local.
- `public/app.js` handles chat, cancellation, themes, search and browser storage. `public/data.js` handles retrieval and backup validation. `public/wave.js` draws the point cloud.
- `test/` contains fast checks for CI. `smoke.js` runs the installed model. See README for setup.

## Next milestones

1. **v0.2 — Better answers from documents.** Start with a fixed set of questions, expected passages and unanswerable examples. Measure retrieval success, then add local embeddings and compare them with keyword ranking. Keep excerpts visible.
2. **v0.3 — Tools.** Add a deterministic arithmetic tool and an optional web lookup with source URLs. Require explicit opt-in before sending queries outside the device.
3. **v0.4 — Larger workloads.** Evaluate larger open models for accuracy, speed and RAM. Add multi-file projects and a storage migration with rollback tests.

Before tagging each milestone, run both test commands and exercise chat, stop, file Q&A and backup restore in a browser. Update this file with what changed and what remains. Never commit a chat export, credentials or model weights.
