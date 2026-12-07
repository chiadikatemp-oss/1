from __future__ import annotations
import base64, json, os, re, subprocess, tempfile, threading, urllib.request, urllib.error
from datetime import datetime
from pathlib import Path
import tkinter as tk
from tkinter import filedialog, messagebox, ttk

APP_NAME = "CreatorCheck Offline"
POLICY_VERSION = "Cross-platform screening map (reviewed 2026-12-07)"
PLATFORMS = ["TikTok", "YouTube", "Instagram", "X", "LinkedIn", "Reddit"]

# Broad cross-platform screening topics, not a full or official reproduction of any platform policy.
CATEGORIES = [
    "Violence, threats, and criminal activity", "Hate speech and hateful behavior",
    "Harassment, bullying, and privacy/doxxing", "Youth safety and exploitation",
    "Adult sexual exploitation or non-consensual intimate imagery", "Sexual content / nudity / body exposure",
    "Suicide, self-harm, and disordered eating", "Dangerous acts and challenges",
    "Graphic or shocking content", "Animal abuse or cruelty", "Human trafficking or smuggling",
    "Regulated goods, scams, and deceptive activity", "Harmful misinformation / civic integrity",
    "AI-generated or significantly edited realistic media (label/context check)",
    "Copyright / unoriginal content (rights cannot be determined from video alone)",
    "Commercial content disclosure (promotion cannot always be inferred reliably)",
    "Potentially misleading health or financial claims", "Spam, impersonation, or inauthentic engagement",
]

RULES = [
 ("Violence, threats, and criminal activity", r"\b(kill you|shoot you|bomb threat|how to make a bomb|how to build a weapon)\b", "A transcript phrase may indicate a threat or instructions for harmful crime; inspect speaker, target, context, and whether it is fictional, quoted, or news reporting."),
 ("Hate speech and hateful behavior", r"\b(exterminate|go back to your country|racial slur|ethnic slur)\b", "Potential attack or demeaning language. Slurs are not exhaustively enumerated; context, target, quotation, and counterspeech matter."),
 ("Harassment, bullying, and privacy/doxxing", r"\b(doxx|doxing|home address|phone number is|let's harass|go after them)\b", "Possible targeted abuse or disclosure of private information. Verify whether identifying details are visible/audible and whether a person is targeted."),
 ("Youth safety and exploitation", r"\b(groom|send nudes|meet me and don't tell your parents|child porn)\b", "Potential youth exploitation or solicitation cue. This is not a determination of a person's age or illegal material."),
 ("Adult sexual exploitation or non-consensual intimate imagery", r"\b(leaked nudes|revenge porn|without her consent|sextortion)\b", "Possible non-consensual intimate imagery or sexual coercion. Verify context and consent; do not download or share suspected child sexual abuse material."),
 ("Suicide, self-harm, and disordered eating", r"\b(kill myself|suicide method|cutting myself|starve yourself|purging|thinspo)\b", "Potential self-harm, suicide, or disordered-eating content. Supportive discussion and recovery content are contextually different."),
 ("Dangerous acts and challenges", r"\b(choking challenge|train surfing|swallow a battery|dangerous challenge)\b", "Possible dangerous stunt or instruction that could cause physical harm; check whether it is shown as a warning, staged safely, or encouraged."),
 ("Regulated goods, scams, and deceptive activity", r"\b(buy cocaine|sell fake ids|send crypto to double|counterfeit passport)\b", "Possible promotion of regulated/prohibited goods or a scam; assess jurisdiction, intent, and whether the clip is warning/reporting about it."),
 ("Potentially misleading health or financial claims", r"\b(cure(s|d)? (cancer|diabetes|depression)|clinically proven|guaranteed (returns|income|results)|risk.free investment|double your money)\b", "A strong health or financial claim may need reliable substantiation and context. This tool cannot fact-check it or provide legal advice."),
]

PLATFORM_NOTES = {
    "TikTok": "Community Guidelines topics; commercial-content disclosure and recommendation eligibility may also matter.",
    "YouTube": "Community Guidelines topics; check the applicable video, Shorts, live, and monetization policies.",
    "Instagram": "Community Guidelines/Community Standards topics; branded-content and recommendation rules may differ by format.",
    "X": "X Rules topics; paid-partnership, authenticity, and format-specific policies may also matter.",
    "LinkedIn": "Professional Community Policies; professional context, spam, and branded-content tools may also matter.",
    "Reddit": "Reddit Content Policy plus each community's own rules; spam/self-promotion norms vary by subreddit.",
}

VISION_PROMPT_TEMPLATE = """You are a cautious, local-first creator-content screening assistant. Review this sampled frame for the selected platforms: {platforms}. Apply only broad public policy topics: violence/criminal harm, hate, harassment/privacy, youth safety, sexual exploitation/content, self-harm/eating disorders, dangerous acts, graphic material, animal abuse, trafficking, regulated goods/scams, harmful misinformation/civic integrity, deceptive behavior, realistic AI/edited media context, copyright/originality, and commercial disclosure. Report only visible evidence. Do not identify people, infer age, diagnose, fact-check, or make legal findings. Distinguish a possible removal issue from age restriction/recommendation eligibility or a context/disclosure check. News, education, fiction, satire, counterspeech, and prevention may change interpretation. Return compact JSON with keys observations (objects with category, concern, evidence, confidence low/medium/high, possible_policy_status, safer_edit) and limitations. Never claim the clip definitely violates policy."""


def ts(seconds: float) -> str:
    m, s = divmod(max(0, int(seconds)), 60)
    return f"{m:02d}:{s:02d}"


def extract_frames(path: str, count: int = 8):
    try:
        import cv2
    except ImportError:
        raise RuntimeError("OpenCV is missing. Install dependencies with: pip install -r requirements.txt")
    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        raise RuntimeError("Could not open this video. Check its format or install a codec-supported build of OpenCV.")
    fps = cap.get(cv2.CAP_PROP_FPS) or 0
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    duration = total / fps if fps > 0 else 0
    if total <= 0:
        cap.release(); raise RuntimeError("Could not read video duration/frame count.")
    n = min(count, total)
    picks = sorted(set(int(i * (total - 1) / max(1, n - 1)) for i in range(n)))
    frames=[]
    for idx in picks:
        cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
        ok, frame = cap.read()
        if not ok: continue
        # Downscale for speed and local vision model payload size.
        h,w=frame.shape[:2]
        scale=min(1.0, 768/max(h,w))
        if scale < 1:
            frame=cv2.resize(frame,(int(w*scale),int(h*scale)))
        ok, buf=cv2.imencode('.jpg',frame,[int(cv2.IMWRITE_JPEG_QUALITY),72])
        if ok: frames.append((idx/fps if fps else 0, base64.b64encode(buf.tobytes()).decode('ascii')))
    cap.release()
    return duration, frames


def ollama_analyze(image_b64: str, base_url: str, model: str, platforms: list[str]):
    url=base_url.rstrip('/') + '/api/generate'
    prompt=VISION_PROMPT_TEMPLATE.format(platforms=', '.join(platforms))
    payload=json.dumps({"model":model,"prompt":prompt,"images":[image_b64],"stream":False,"format":"json"}).encode()
    req=urllib.request.Request(url,data=payload,headers={"Content-Type":"application/json"})
    try:
        with urllib.request.urlopen(req,timeout=180) as r: raw=json.loads(r.read().decode())
        text=raw.get('response','{}')
        try: return json.loads(text)
        except json.JSONDecodeError:
            match=re.search(r'\{.*\}',text,re.S)
            return json.loads(match.group(0)) if match else {"observations":[],"limitations":["Local model returned non-JSON output."]}
    except urllib.error.URLError as e:
        raise RuntimeError(f"Can't reach local Ollama at {url}. Start Ollama and pull a vision model first. Details: {e}")


def transcribe_if_configured(path: str, model_dir: str):
    if not model_dir.strip(): return "", "No speech-to-text model folder selected; spoken words were not analysed."
    folder=Path(model_dir.strip())
    if not folder.exists(): return "", f"Speech model folder not found: {folder}"
    try:
        from faster_whisper import WhisperModel
        model=WhisperModel(str(folder),device="cpu",compute_type="int8",local_files_only=True)
        segments,_=model.transcribe(path,beam_size=1,vad_filter=True)
        return " ".join(s.text.strip() for s in segments), "Local speech transcription completed."
    except Exception as e:
        return "", f"Speech transcription unavailable: {e}"


def heuristic_findings(transcript: str):
    found=[]
    for category, pattern, explanation in RULES:
        for m in re.finditer(pattern,transcript,re.I):
            start=max(0,m.start()-65); end=min(len(transcript),m.end()+65)
            found.append({"category":category,"concern":"Possible keyword/context cue","evidence":transcript[start:end].strip(),"confidence":"low","possible_policy_status":explanation,"timestamp":"Transcript (time not aligned)"})
            if sum(1 for f in found if f['category']==category)>=3: break
    return found


def screen_text(text: str, platforms: list[str]):
    findings=heuristic_findings(text)
    for f in findings:
        f['platforms']=platforms
        cat=f['category']
        if 'health or financial' in cat:
            f['safer_edit']='Use a precise, evidence-backed statement, qualify limitations, and remove guarantees unless they are demonstrably accurate.'
        elif 'Violence' in cat or 'Hate' in cat or 'Harassment' in cat:
            f['safer_edit']='Remove threats or targeted abuse; focus criticism on ideas/actions and add clear reporting, fictional, or prevention context where applicable.'
        elif 'Youth safety' in cat or 'sexual exploitation' in cat:
            f['safer_edit']='Do not publish exploitative or non-consensual material. If a young person may be involved, do not download or share it; use appropriate reporting channels.'
        elif 'self-harm' in cat:
            f['safer_edit']='Avoid instructions or encouragement; use supportive, recovery-oriented language and appropriate help resources.'
        elif 'Dangerous' in cat:
            f['safer_edit']='Remove step-by-step instructions or encouragement; frame as a safety warning and avoid demonstrating an unsafe act.'
        else:
            f['safer_edit']='Review the full context and current platform rules; clarify educational/reporting intent and remove any promotional or actionable harmful element.'
    promo = re.search(r'\b(buy now|use my code|discount code|affiliate link|shop now|link in bio|limited time offer|brand ambassador|sponsored by|gifted by)\b', text, re.I)
    disclosure = re.search(r'(^|\s)(#ad|#sponsored|advertisement|paid partnership|sponsored content|this is an ad)(\b|$)', text, re.I)
    if promo and not disclosure:
        findings.append({"category":"Commercial content disclosure","concern":"Possible promotion without a clear disclosure in the supplied text","evidence":text[max(0,promo.start()-45):min(len(text),promo.end()+60)],"confidence":"low","possible_policy_status":"Only a person can confirm whether payment, gifts, commissions, or another material relationship exists. Platform tools and local advertising laws may also apply.","timestamp":"Text","platforms":platforms,"safer_edit":"If there is a material relationship, add an unmistakable disclosure such as ‘Ad’ or ‘Sponsored’ near the start, use the platform’s native disclosure tool, and disclose in the video itself where relevant."})
    limits=["This offline screening uses a small set of phrase patterns, not a complete policy classifier. It may miss violations or flag quotations, satire, news, education, or counterspeech.","The same broad topic scan is applied to each selected platform. Their exact rules, enforcement, community-specific rules, formats, and regional requirements differ; check the linked official policies.","Advertising-law review is general only. The app does not select a jurisdiction, verify claims, establish sponsorship, or provide legal advice."]
    return findings, limits


def scan_audio(path: str, whisper_dir: str, platforms: list[str], progress):
    if not whisper_dir.strip():
        raise RuntimeError("Audio checks need a pre-downloaded faster-whisper model folder. Add one in the optional local-model field.")
    progress("Transcribing audio with the local Whisper model…")
    transcript,note=transcribe_if_configured(path,whisper_dir)
    if not transcript:
        raise RuntimeError(note)
    findings,limits=screen_text(transcript,platforms)
    for item in findings:
        item['timestamp']='Transcript (time not aligned)'
    limits += [note,"Audio-only transcript checks cannot assess visible imagery, on-screen text, tone, speaker identity, or full context."]
    return findings,limits,None,0


def scan_video(path: str, base_url: str, model: str, whisper_dir: str, platforms: list[str], progress):
    duration, frames=extract_frames(path)
    findings=[]; limitations=[]
    if not frames: raise RuntimeError("No readable frames were extracted.")
    if model.strip():
        for i,(sec,image) in enumerate(frames,1):
            progress(f"Reviewing sampled frame {i}/{len(frames)} with local model…")
            result=ollama_analyze(image,base_url,model,platforms)
            for item in result.get('observations',[]):
                item['timestamp']=ts(sec)
                item['platforms']=platforms
                item.setdefault('safer_edit','Review context against the current official policies for the selected platforms.')
                findings.append(item)
            limitations.extend(result.get('limitations',[]))
    else:
        limitations.append("Visual AI review not enabled. Add a local Ollama vision model to inspect sampled frames.")
    progress("Checking speech (if a local Whisper model is configured)…")
    transcript, note=transcribe_if_configured(path,whisper_dir)
    limitations.append(note)
    if transcript:
        audio_findings,audio_limits=screen_text(transcript,platforms)
        for item in audio_findings:
            item['timestamp']='Transcript (time not aligned)'
        findings.extend(audio_findings)
        limitations.extend(audio_limits)
        limitations.append("Speech-to-text keyword matches are weak clues, not policy decisions; irony, quotations, language and context can cause false positives or misses.")
    limitations += [f"Only {len(frames)} frames were sampled from a {ts(duration)} video; brief events, captions, audio and context may be missed.","No automated check can reliably determine consent, age, truthfulness, copyright ownership, commercial disclosure, intent, platform enforcement, or account history."]
    return findings, list(dict.fromkeys(limitations)), duration, len(frames)


class ClipCheck(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title("CreatorCheck Offline — cross-platform content screener")
        self.geometry("1020x920"); self.minsize(860,720)
        self.configure(bg="#10151d")
        self.video=tk.StringVar(); self.link=tk.StringVar(); self.model=tk.StringVar(value="")
        self.ollama=tk.StringVar(value="http://localhost:11434"); self.whisper=tk.StringVar()
        self.status=tk.StringVar(value="Choose platforms, paste text, or select a local video.")
        self.last_report=""
        self._style(); self._build()

    def _style(self):
        s=ttk.Style(self); s.theme_use('clam')
        s.configure('TFrame',background='#10151d'); s.configure('TLabel',background='#10151d',foreground='#e8edf5',font=('Segoe UI',10))
        s.configure('Title.TLabel',font=('Segoe UI',22,'bold'),foreground='#f5f8ff')
        s.configure('Sub.TLabel',foreground='#a9b4c5')
        s.configure('TButton',font=('Segoe UI',10),padding=8)
        s.configure('Accent.TButton',background='#6c8cff',foreground='white',font=('Segoe UI',10,'bold'))
        s.configure('TEntry',fieldbackground='#1a2230',foreground='#e8edf5')

    def _build(self):
        root=ttk.Frame(self,padding=18); root.pack(fill='both',expand=True)
        ttk.Label(root,text='CreatorCheck Offline',style='Title.TLabel').pack(anchor='w')
        ttk.Label(root,text='Check captions, scripts, audio and video locally before posting • six platform selector • evidence & safer-edit guidance',style='Sub.TLabel').pack(anchor='w',pady=(2,10))
        platformbox=ttk.LabelFrame(root,text='1  Platforms to screen',padding=9); platformbox.pack(fill='x',pady=4)
        self.platform_vars={p:tk.BooleanVar(value=True) for p in PLATFORMS}
        for p in PLATFORMS:
            ttk.Checkbutton(platformbox,text=p,variable=self.platform_vars[p]).pack(side='left',padx=(0,14))
        textbox=ttk.LabelFrame(root,text='2  Caption, script, post text or ad copy',padding=9); textbox.pack(fill='x',pady=4)
        self.caption=tk.Text(textbox,height=5,wrap='word',bg='#0b1017',fg='#e8edf5',insertbackground='white',relief='flat',font=('Segoe UI',10),padx=9,pady=8)
        self.caption.pack(fill='x')
        filebox=ttk.LabelFrame(root,text='3  Optional video or audio input',padding=9); filebox.pack(fill='x',pady=4)
        row=ttk.Frame(filebox); row.pack(fill='x')
        ttk.Entry(row,textvariable=self.video).pack(side='left',fill='x',expand=True,padx=(0,8))
        ttk.Button(row,text='Choose video…',command=self.choose).pack(side='left')
        ttk.Label(filebox,text='Online-only import. Use only clips you own or may download; access and platform terms apply.',style='Sub.TLabel').pack(anchor='w',pady=(5,3))
        linkrow=ttk.Frame(filebox); linkrow.pack(fill='x')
        ttk.Entry(linkrow,textvariable=self.link).pack(side='left',fill='x',expand=True,padx=(0,8))
        ttk.Button(linkrow,text='Import link (online)',command=self.import_link).pack(side='left')
        modelbox=ttk.LabelFrame(root,text='Optional local AI for video (never a cloud API)',padding=9); modelbox.pack(fill='x',pady=4)
        r=ttk.Frame(modelbox); r.pack(fill='x',pady=2)
        ttk.Label(r,text='Ollama URL').pack(side='left'); ttk.Entry(r,textvariable=self.ollama,width=27).pack(side='left',padx=6)
        ttk.Label(r,text='Vision model').pack(side='left',padx=(8,0)); ttk.Entry(r,textvariable=self.model,width=18).pack(side='left',padx=6)
        ttk.Label(modelbox,text='Use a pre-installed vision model (e.g. llava:7b) or leave blank to skip visual AI.',style='Sub.TLabel').pack(anchor='w')
        rr=ttk.Frame(modelbox); rr.pack(fill='x',pady=(4,0))
        ttk.Label(rr,text='Whisper model folder').pack(side='left'); ttk.Entry(rr,textvariable=self.whisper).pack(side='left',fill='x',expand=True,padx=7)
        ttk.Button(rr,text='Browse…',command=self.choose_whisper).pack(side='left')
        action=ttk.Frame(root); action.pack(fill='x',pady=7)
        ttk.Button(action,text='Check text',style='Accent.TButton',command=self.check_text).pack(side='left')
        self.scan_btn=ttk.Button(action,text='Scan video',command=self.scan); self.scan_btn.pack(side='left',padx=7)
        ttk.Button(action,text='Save report…',command=self.save_report).pack(side='left',padx=3)
        ttk.Label(action,textvariable=self.status,style='Sub.TLabel').pack(side='left',padx=9)
        reportbox=ttk.LabelFrame(root,text='Screening report',padding=7); reportbox.pack(fill='both',expand=True,pady=4)
        self.output=tk.Text(reportbox,wrap='word',bg='#0b1017',fg='#e8edf5',insertbackground='white',relief='flat',font=('Segoe UI',10),padx=10,pady=8)
        sb=ttk.Scrollbar(reportbox,command=self.output.yview); self.output.configure(yscrollcommand=sb.set)
        self.output.pack(side='left',fill='both',expand=True); sb.pack(side='right',fill='y')
        self.output.insert('end',"Choose one or more platforms, paste a caption or script, and select Check text. For video, choose a local file and Scan video.\n\nOffline text checks use transparent phrase rules. Visual/audio AI is optional and requires models installed locally. See README for limits and policy references.\n")
        ttk.Label(root,text=POLICY_VERSION+" • Independent tool, not affiliated with any platform. Verify against current official rules.",style='Sub.TLabel',wraplength=950).pack(anchor='w',pady=(5,0))

    def selected_platforms(self):
        return [p for p,v in self.platform_vars.items() if v.get()]

    def check_text(self):
        text=self.caption.get('1.0','end').strip()
        platforms=self.selected_platforms()
        if not platforms:
            messagebox.showinfo('Choose a platform','Select at least one platform.'); return
        if not text:
            messagebox.showinfo('Text needed','Paste a caption, script, or post first.'); return
        findings,limits=screen_text(text,platforms)
        self.last_report=self.format_text_report(text,findings,limits,platforms)
        self.output.delete('1.0','end'); self.output.insert('end',self.last_report)
        self.status.set(f'Finished • {len(findings)} review flag(s)')

    def format_text_report(self,text,findings,limits,platforms):
        lines=["POSTCHECK OFFLINE — TEXT SCREENING",f"Created: {datetime.now().astimezone().isoformat(timespec='seconds')}",f"Platforms: {', '.join(platforms)}","", "This is a preliminary offline screen, not a platform decision or legal opinion. The same broad pattern rules are used across selected platforms.",""]
        if not findings: lines += ["No phrase-based flags found.","That is not proof of compliance; this tool has limited rules and may miss issues.",""]
        for i,f in enumerate(findings,1):
            lines += [f"{i}. {f['category']} — {f.get('confidence','low')} confidence",f"   Text evidence: {f.get('evidence','')}",f"   Why review: {f.get('possible_policy_status','Context may matter.')}",f"   Safer-edit idea: {f.get('safer_edit','Review the full context and official policy.')}",""]
        lines += ["PLATFORM NOTES"]+[f"• {p}: {PLATFORM_NOTES[p]}" for p in platforms]
        lines += ["", "LIMITATIONS"]+[f"• {x}" for x in limits]
        return '\n'.join(lines)

    def choose(self):
        p=filedialog.askopenfilename(filetypes=[('Media files','*.mp4 *.mov *.mkv *.webm *.avi *.m4v *.mp3 *.wav *.m4a *.aac *.flac *.ogg'),('Video files','*.mp4 *.mov *.mkv *.webm *.avi *.m4v'),('Audio files','*.mp3 *.wav *.m4a *.aac *.flac *.ogg'),('All files','*.*')])
        if p: self.video.set(p)
    def choose_whisper(self):
        p=filedialog.askdirectory(title='Select local faster-whisper model directory')
        if p: self.whisper.set(p)
    def set_status(self,text): self.after(0,lambda:self.status.set(text))
    def import_link(self):
        url=self.link.get().strip()
        if not url:
            messagebox.showinfo('Link needed','Paste a public clip URL first.'); return
        if not messagebox.askyesno('Import clip','This may use the internet and save a copy. Confirm you have permission and that importing is allowed by the platform and applicable law. Continue?'): return
        self.scan_btn.configure(state='disabled'); self.status.set('Importing…')
        threading.Thread(target=self._import_worker,args=(url,),daemon=True).start()
    def _import_worker(self,url):
        try:
            import yt_dlp
            dest=Path.home()/"Videos"/"CreatorCheckImports"; dest.mkdir(parents=True,exist_ok=True)
            opts={'format':'best[ext=mp4]/best','outtmpl':str(dest/'%(title).120s-%(id)s.%(ext)s'),'noplaylist':True,'quiet':True,'no_warnings':True}
            with yt_dlp.YoutubeDL(opts) as ydl: info=ydl.extract_info(url,download=True); path=ydl.prepare_filename(info)
            self.after(0,lambda:self.video.set(path)); self.set_status('Clip imported. Ready to scan.')
        except Exception as e: self.set_status('Import failed. See message.'); self.after(0,lambda:messagebox.showerror('Import failed',str(e)))
        finally: self.after(0,lambda:self.scan_btn.configure(state='normal'))
    def scan(self):
        path=self.video.get().strip(); platforms=self.selected_platforms()
        if not platforms: messagebox.showinfo('Choose a platform','Select at least one platform.'); return
        if not path or not Path(path).is_file(): messagebox.showinfo('Media needed','Choose a readable local video or audio file first.'); return
        audio_ext={'.mp3','.wav','.m4a','.aac','.flac','.ogg'}
        if Path(path).suffix.lower() in audio_ext and not self.whisper.get().strip():
            messagebox.showinfo('Local audio model needed','Audio checks require a pre-downloaded faster-whisper model folder.'); return
        if Path(path).suffix.lower() not in audio_ext and not self.model.get().strip() and not self.whisper.get().strip():
            messagebox.showinfo('Local model needed','Video scanning requires at least a local Ollama vision model or a local Whisper model. Text checks work without models.'); return
        self.scan_btn.configure(state='disabled'); self.status.set('Starting local scan…')
        self.output.delete('1.0','end'); self.output.insert('end','Scanning locally. This may take a few minutes…\n')
        settings=(self.ollama.get().strip(),self.model.get().strip(),self.whisper.get().strip())
        threading.Thread(target=self._scan_worker,args=(path,platforms,settings),daemon=True).start()
    def _scan_worker(self,path,platforms,settings):
        base_url,model,whisper_dir=settings
        try:
            if Path(path).suffix.lower() in {'.mp3','.wav','.m4a','.aac','.flac','.ogg'}:
                findings,limits,duration,n=scan_audio(path,whisper_dir,platforms,self.set_status)
            else:
                findings,limits,duration,n=scan_video(path,base_url,model,whisper_dir,platforms,self.set_status)
            report=self.format_report(path,findings,limits,duration,n,platforms)
            self.last_report=report
            self.after(0,lambda:(self.output.delete('1.0','end'),self.output.insert('end',report),self.status.set(f'Finished • {len(findings)} review flag(s)')))
        except Exception as e:
            self.after(0,lambda:(self.output.insert('end','\nERROR: '+str(e)),self.status.set('Scan could not complete.')))
        finally: self.after(0,lambda:self.scan_btn.configure(state='normal'))
    def format_report(self,path,findings,limits,duration,n,platforms):
        duration_line=f"Duration: {ts(duration)} • sampled frames: {n}" if duration is not None else "Audio duration: not measured • frames: none"
        lines=["CREATORCHECK OFFLINE — MEDIA SCREENING",f"Created: {datetime.now().astimezone().isoformat(timespec='seconds')}",f"File: {Path(path).name}",f"Platforms: {', '.join(platforms)}",duration_line,"", "IMPORTANT: This is an automated, incomplete screen—not a platform decision, legal opinion, or guarantee of compliance. Review the full clip and context.",""]
        if not findings: lines += ["No issues were detected by the enabled checks.","This does not mean the video complies; checks can miss content.",""]
        for i,f in enumerate(findings,1):
            lines += [f"{i}. {f.get('category','Uncategorized')}  [{f.get('confidence','unknown')} confidence]",f"   At: {f.get('timestamp','unknown')}",f"   Concern: {f.get('concern','Potential concern')}",f"   Evidence: {f.get('evidence','No evidence supplied')}",f"   Why review: {f.get('possible_policy_status','Review current platform rules and context.')}",f"   Safer-edit idea: {f.get('safer_edit','Review the complete content and relevant policy.')}",""]
        lines += ["PLATFORM NOTES"]+[f"• {p}: {PLATFORM_NOTES[p]}" for p in platforms]
        lines += ["", "LIMITATIONS / REVIEW CHECKLIST"]+[f"• {x}" for x in limits]
        lines += ["", "Never use the app to store, share, or investigate suspected child sexual abuse material. Do not import content without authorization."]
        return '\n'.join(lines)
    def save_report(self):
        if not self.last_report: messagebox.showinfo('No report','Scan a video first.'); return
        p=filedialog.asksaveasfilename(defaultextension='.txt',filetypes=[('Text report','*.txt')],initialfile='creatorcheck-report.txt')
        if p:
            Path(p).write_text(self.last_report,encoding='utf-8'); self.status.set('Report saved.')

if __name__=='__main__':
    ClipCheck().mainloop()
