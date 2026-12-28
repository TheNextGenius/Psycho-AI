# Psycho in Safari

The browser build uses the same Psycho UI and system voice as the desktop app. It runs inference in a WebAssembly worker with [wllama](https://github.com/ngxson/wllama). The Safari compatibility build, model files and visual assets come from the same site. No model API key or chat server is required.

## Use it

Open the published site in Safari. Try “What is the capital of Japan?” over Wi-Fi. The first model request downloads about 397 MB of weights plus the runtime. Keep the tab open during setup. Downloads are checked in 16 MiB parts, so a retry can reuse completed parts when browser storage is available. Clearing website data also removes saved chats and cached parts.

Psycho 1.1 uses the same 4-bit base and trained identity adapter as the lightweight desktop edition. To use the exact [Full release](../training/FULL.md), tap the model name, save the 1.2 GB model to Files and tap **Choose Full from Files**. The browser checks the file against its release fingerprints without uploading it. Select it again after reloading the page. Full needs more working memory and can take over a minute to answer. A phone under memory pressure may close the tab. Use the default if this happens.

Ask “What time is it?” to use the phone clock. To save a name, say “Remember that my name is Alex” and check **Memory** in the sidebar. These actions need no model download. Chat history and memory use this browser profile’s local storage. Returning in a different app’s built-in browser may open a separate profile. The public host serves static files and can see file requests. Chat text and attachments stay in your browser. The optional Wikipedia search sends only a confirmed search query. The browser version has a 3,072-token context and caps replies at 256 or 512 tokens.

## Build

From the repository root with Node 24, run the following.

```sh
npm ci --ignore-scripts
npm ci --ignore-scripts --prefix web
npm run build:web
python3 -m http.server 3159 --bind 127.0.0.1 --directory web/dist
```

Visit http://127.0.0.1:3159 locally. Use HTTPS for other devices. The Pages workflow builds the same allowlisted assets in a clean checkout, runs tests and publishes only `web/dist`. The output is about 416 MiB. GitHub Pages must be set to **GitHub Actions**. After enabling it, run **Publish Psycho for browsers** in the repository’s Actions tab if needed.

`web/full-parts.json` contains SHA-256 values for the exact Full release in `model-info.js`. Update it if the Full release changes. Keep the two wllama versions in sync. Read the [training license](../training/LICENSE) and [notice](../training/NOTICE) before redistributing.
