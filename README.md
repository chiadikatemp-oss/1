# PolicyGuard Desktop

PolicyGuard is an Electron desktop shell around a small set of local text/link heuristics and basic video measurements. It is independent of TikTok and is not an official moderation decision. The bundled guideline material consists of concise topic summaries, not a complete or verbatim copy of TikTok's Community Guidelines; consult the linked official text before making decisions.

## Build the Windows app

Use Node.js 22.12 or newer (or Node.js 20.19+) and npm. From the repository root:

```sh
npm ci
npm run build:windows
```

The command type-checks the TypeScript, builds the single-file React interface, and packages a 64-bit portable Windows executable in `release/` (normally `release/PolicyGuard-Offline-1.0.0-x64.exe`). `npm run desktop` builds the interface and opens it with Electron on the development machine. For browser development, use `npm run dev`.

Electron's install step downloads its platform runtime. Building the Windows target therefore requires access to the Electron release download as well as npm. The executable is unsigned; Windows SmartScreen may display a warning. Only run binaries you built yourself or trust.

## Development checks

```sh
npm ci
npm run test
npm run typecheck
npm run build
```

The Vite build produces a self-contained `dist/index.html` plus a service worker, manifest, and app icon. On a secure web origin (HTTPS, or localhost), open it once online and install it from the browser to cache the app shell for offline use. The Electron main process is `main.cjs`; its window uses a local file URL and works offline without service workers.

## What the app does—and does not do

- Text checks use a small set of phrase patterns. Link checks parse the supplied address and flag a few suspicious patterns; they do not visit or reputation-check the destination.
- Local-video checks decode a few frames to measure dimensions and average brightness. They do **not** recognize objects, people, nudity, violence, or audio.
- YouTube, Twitch and TikTok URL shapes are parsed locally. Offline scans use the URL and supplied text only. If you explicitly choose online metadata, the public video URL is sent to its platform; browser CORS or provider rules may block the request. The app never downloads the video itself.
- The installable web app caches its interface, bundled policy summaries, and icon on first online visit. After installation, local text, URL, and video-file checks plus saved history work offline. Official source links and explicitly requested provider metadata need internet access.
- Scan history and settings are stored in the app's local browser storage. Local text and video content are not uploaded.
- There is no trained classifier or on-device language model bundled. Automated results can be wrong or incomplete and must not be treated as TikTok's moderation outcome.
