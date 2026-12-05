# PolicyGuard Desktop

PolicyGuard checks local videos, captions, and links against an embedded copy of TikTok's Community Guidelines. The desktop version wraps the same interface in Electron and does not need a server.

## Windows download

The built 64-bit Windows app is `release/PolicyGuard-Offline-1.0.0-x64.exe`. It is a single portable file: copy it to a Windows 10 or 11 machine and double-click it. There is no installer and it does not ask for administrator rights. It unpacks to a temporary folder on first launch, so the window takes a few seconds to appear.

The file is not code-signed, so Windows SmartScreen may show "Windows protected your PC". Choose **More info → Run anyway**. This is expected for an unsigned build and is not a sign of a damaged file.

## Build it yourself

```sh
npm install
npm run build:windows
```

The command compiles the React app and packages the portable `.exe` into `release/`. To run the desktop app on your development machine use `npm run desktop`; for browser development use `npm run dev`.

`build/afterPack.mjs` runs during packaging. It gives the executable the app icon and version details and hardens Electron's fuses (ASAR integrity validation on, Node escape hatches off) without needing Wine, so the build works on Linux, macOS and Windows.

## What was verified

- The packaged Windows layout: 64-bit GUI executable, the app's icon and version details, the embedded ASAR integrity hash matching the bundle, the hardened fuse wire, every Electron runtime file, and a valid NSIS payload in the portable launcher.
- The same packaged app, built for Linux from the same sources and hook, was started under Electron with ASAR integrity validation enabled and driven through the real interface: caption scan, link scan, YouTube link recognition, Guidelines, History and About all passed, and scan results were saved to local storage.
- The Windows `.exe` itself could not be executed: this project is built on Linux, and the official Electron binary crashes under the available Wine version before any app code runs, which is a Wine limitation.

## Offline and online modes

- Local-video, caption, link and offline YouTube/Twitch link analysis run on your device without uploading the file or text.
- **Fetch video info online** is an optional request for public title, author and thumbnail metadata. It needs a connection and does not download or analyse the full video.
- Spoken content is only checked if you paste a transcript. A clear result is not proof that a video complies with TikTok's rules.

This application is independent of TikTok and is not an official moderation decision.
