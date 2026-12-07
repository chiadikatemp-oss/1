# CreatorCheck Offline

A local-first desktop screening tool built from the **public feature description** on [trypostcheck.com](https://trypostcheck.com/): text/caption checks, video checks, multi-platform selection, evidence flags, and safer-edit ideas. The linked `/app` page leads to sign-in; this project does not access a signed-in account, copy private screens, use PostCheck APIs, or reproduce its underlying service. It is an independent, smaller offline implementation—not affiliated with PostCheck or any social platform.

## What it checks

Select TikTok, YouTube, Instagram, X, LinkedIn, and/or Reddit, then paste a caption, script, post, or ad copy. The offline text checker uses a small, transparent set of phrase-pattern rules for potential violence/threats, hate, harassment/privacy, youth/sexual exploitation, self-harm/eating-disorder content, dangerous activities, regulated goods/scams, strong health/financial claims, and possible undisclosed promotion. Reports provide the phrase evidence, why it might need review, low-confidence status, and a safer-edit idea. They are screening leads, not policy findings.

For local video, the app can optionally use a local Ollama vision model to inspect up to eight sampled frames. If you configure a local faster-whisper model folder, it can also transcribe video audio and run the text checks on that transcript. Audio-only files (MP3, WAV, M4A, AAC, FLAC, OGG) require a local faster-whisper model. Model weights must already be installed locally. Text checks work without AI models.

## What it does not do

- It does not copy PostCheck's proprietary implementation, account history, internal models, per-platform scoring, or guaranteed pinpoint rule citations. The `/app` page is sign-in gated; only the public marketing description was used as a feature reference.
- The same broad local rule set is applied to each selected platform. The platform notes are reminders, not six separate exhaustive/current policy engines. Each platform and subreddit can have distinct rules and enforcement.
- It does not provide a reliable compliance score, fact-checking, copyright/ownership determinations, age or consent detection, sponsorship verification, legal advice, or final moderation predictions.
- It does not fetch links while offline. Link import is optional and online-only; it may fail for restricted/private streams or sites and does not bypass access controls.
- It does not currently OCR every frame or inspect all frames: video vision checks sample at most eight frames. Transcribed speech/timestamps are approximate and this initial version does not align transcript phrases to exact times.
- Local advertising law cannot be evaluated without choosing a jurisdiction and maintaining current legal rules. The app only surfaces general disclosure/claim cues; it is not a substitute for local counsel or official regulator guidance.

## Tkinter GUI and run on Windows

The desktop interface is already implemented with Python's built-in `tkinter`/`ttk` GUI toolkit. **Do not `pip install tkinter`**: it is part of CPython, not a PyPI package. Install Python 3.11 or later from python.org and ensure the Tcl/Tk component is selected (normally included). Verify it with `py -m tkinter`; a small Tk test window should open.

Then, in PowerShell from this directory:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python app.py
```

On Debian/Ubuntu Linux, if running from source and Tkinter is missing, install the OS package with `sudo apt install python3-tk`. For a Windows `.exe`, build on Windows with a Python installation that includes Tcl/Tk.

### Optional visual AI

Install Ollama and a compatible vision model, for example `ollama pull llava:7b`. Start Ollama, then enter its model tag in the app. This feature connects only to the local URL shown in the UI (default `http://localhost:11434`). Keep the model on-device for offline operation. Use a vision-capable model; model names and support can change.

### Optional local transcription

Install `faster-whisper`, download a compatible model while online, and select the model directory in the app. The app uses `local_files_only=True` and will not fetch model weights during a scan.

## Build a Windows `.exe`

Build on Windows (PyInstaller does not reliably cross-compile Windows binaries from Linux/macOS):

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\build_windows.ps1
```

The executable will be `dist\CreatorCheckOffline.exe`. It bundles the app and OpenCV, but not Ollama or large model weights. Windows SmartScreen may show an unsigned-app warning. Test the build on the target Windows computer. For a fully offline deployment, prepare dependencies and model weights ahead of time. A link import uses the internet and may be restricted by source-site terms, account state, copyright, or regional access. Only import content you own or are authorized to download.

## Privacy and safe use

Text, video frames, and optional transcription are processed locally. No cloud model/API is called. Link import contacts the source service and saves a local copy under `Videos/CreatorCheckImports`. Reports are saved only where you choose. Do not use this tool to store, share, or investigate suspected child sexual abuse material. Do not download or redistribute clips without authorization.

## Public policy references

Offline rules are a dated, simplified topic map—not a substitute for checking the current policies. These official pages are included as starting points; refresh them manually when online:

- [TikTok Community Guidelines](https://www.tiktok.com/community-guidelines/en/)
- [YouTube Community Guidelines](https://support.google.com/youtube/answer/9288567?hl=en)
- [Instagram Community Guidelines](https://help.instagram.com/477434105621119)
- [X Rules and policies](https://help.x.com/en/rules-and-policies)
- [LinkedIn Professional Community Policies](https://www.linkedin.com/legal/professional-community-policies)
- [Reddit Content Policy](https://redditinc.com/policies/content-policy)
- [U.S. FTC Endorsement Guides — disclosure information](https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking)

Not affiliated with or endorsed by PostCheck, TikTok, YouTube, Instagram/Meta, X, LinkedIn, Reddit, or the FTC.
