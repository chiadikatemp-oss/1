# ClipCheck — offline-first video screening app

A Windows desktop app for reviewing local videos against a practical map of TikTok Community Guidelines topics. It can optionally inspect sampled frames with a **local Ollama vision model**, and optionally transcribe audio with a **locally stored faster-whisper model**. A link-import button uses `yt-dlp` while online; analysis still runs locally. The app does not send frames/audio to a cloud service.

## Important limits

This is a **screening aid, not an official TikTok moderation tool**. It cannot determine that a clip definitely violates policy, predict enforcement, or guarantee compliance. It samples at most eight frames, may miss short or subtle events, and its transcript keyword checks are intentionally low-confidence. The optional vision model may hallucinate or miss content. Context such as news reporting, education, fiction, counterspeech, consent, age, local law, account history, commercial relationships, licensing, and the truth of a claim can be decisive. TikTok may remove content, age-restrict it, or make it ineligible for recommendation under different standards.

The built-in categories cover: violence/threats/criminal behavior; hate; harassment/bullying/privacy; youth safety and exploitation; adult sexual exploitation; sexual content/body exposure; suicide/self-harm/eating disorders; dangerous activities; graphic content; animal abuse; trafficking/smuggling; regulated goods/scams/deception; harmful misinformation and civic integrity; realistic AI/edited media labeling/context; copyright/unoriginal content; and commercial disclosure. The app explains any detected cue in its report. Copyright, sponsorship disclosure, election misinformation, and platform/account conduct generally cannot be reliably judged from sampled pixels alone.

## Run from source (Windows)

1. Install Python 3.11 or later.
2. Open PowerShell in this folder.
3. Run:
   ```powershell
   py -m venv .venv
   .\.venv\Scripts\Activate.ps1
   python -m pip install -r requirements.txt
   python app.py
   ```
4. Optional visual AI: install Ollama and download a vision-capable model (for example `ollama pull llava:7b`). Start Ollama, then enter its model tag in the app. Model availability and commands may change; use a compatible vision model supported by your Ollama version. Keep the model on-device for offline review.
5. Optional speech checks: install `faster-whisper`, download a compatible model while online, and select the model directory in the app. The app uses `local_files_only=True`; it will not download model files during a scan.

Without local models, the app still opens, extracts frames, reports that visual/speech checks were skipped, and can run the basic media workflow. It does not perform sophisticated visual moderation without a local vision model.

## Build the Windows `.exe`

Build on Windows (PyInstaller does not reliably cross-compile Windows executables from Linux/macOS):

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\build_windows.ps1
```

The executable will be `dist\ClipCheck.exe`. Windows SmartScreen may warn because the app is unsigned. Keep the `dist` folder and test the executable on the target Windows machine. The `.exe` bundles the app and OpenCV, but **does not bundle Ollama, the AI weights, or faster-whisper models**; those are optional and large. For a genuinely offline setup, install/download the chosen model(s) and dependencies ahead of time. Video import needs an internet connection and may not work for every service, region, privacy setting, or stream.

## Link import and rights

Only import clips that you own or are authorized to download, and follow the source platform's terms, copyright rules, and applicable law. Import is online-only; a URL cannot be fetched while offline. Some Twitch live streams, private/restricted videos, or YouTube links may not be downloadable. This app does not bypass logins, DRM, or access controls. Link downloading is provided as a convenience, not a claim that downloading is permitted.

## Privacy and safe use

Frame inspection and optional transcription are local. Ollama is contacted only at the URL shown in the app (default `http://localhost:11434`); set it to a local endpoint you control. Link import contacts the source site and may save a local copy in `Videos/ClipCheckImports`. Reports are saved only when you choose a destination. Do not use this tool to collect or redistribute sensitive footage. If you encounter suspected child sexual abuse material, do not download, record, share, or process it; report it through appropriate official channels.

## Policy references

The category map is based on TikTok's public Community Guidelines, including the 2026 H2 update shown on the official guidelines page (released August 25, 2026; effective September 24, 2026), as surfaced on December 7, 2026. Guidelines can change and may be applied differently by region. Check the current official text before publishing:

- [TikTok Community Guidelines](https://www.tiktok.com/community-guidelines/en/)
- [TikTok — Safety and Civility](https://www.tiktok.com/community-guidelines/en/safety-civility)
- [TikTok — Integrity and Authenticity](https://www.tiktok.com/community-guidelines/en/integrity-authenticity)

Not affiliated with or endorsed by TikTok.
