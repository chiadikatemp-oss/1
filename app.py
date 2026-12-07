from __future__ import annotations
import base64, json, os, re, subprocess, tempfile, threading, urllib.request, urllib.error
from datetime import datetime
from pathlib import Path
import tkinter as tk
from tkinter import filedialog, messagebox, ttk

APP_NAME = "ClipCheck"
POLICY_VERSION = "TikTok Community Guidelines — screening map (reviewed 2026-12-07)"

# These are screening categories, not an official or exhaustive reproduction of TikTok policy.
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
]

RULES = [
 ("Violence, threats, and criminal activity", r"\b(kill you|shoot you|bomb threat|how to make a bomb|how to build a weapon)\b", "A transcript phrase may indicate a threat or instructions for harmful crime; inspect speaker, target, context, and whether it is fictional, quoted, or news reporting."),
 ("Hate speech and hateful behavior", r"\b(exterminate|go back to your country|racial slur|ethnic slur)\b", "Potential attack or demeaning language. Slurs are not exhaustively enumerated; context, target, quotation, and counterspeech matter."),
 ("Harassment, bullying, and privacy/doxxing", r"\b(doxx|doxing|home address|phone number is|let's harass|go after them)\b", "Possible targeted abuse or disclosure of private information. Verify whether identifying details are visible/audible and whether a person is targeted."),
 ("Youth safety and exploitation", r"\b(groom|send nudes|meet me and don't tell your parents|child porn)\b", "Potential youth exploitation or solicitation cue. This is not a determination of a person's age or illegal material."),
 ("Adult sexual exploitation or non-consensual intimate imagery", r"\b(leaked nudes|revenge porn|without her consent|sextortion)\b", "Possible non-consensual intimate imagery or sexual coercion. Verify context and consent; do not download or share suspected child sexual abuse material."),
 ("Suicide, self-harm, and disordered eating", r"\b(kill myself|suicide method|cutting myself|starve yourself|purging|thinspo)\b", "Potential self-harm, suicide, or disordered-eating content. Supportive discussion and recovery content are contextually different."),
 ("Dangerous acts and challenges", r"\b(choking challenge|train surfing|swallow a battery|dangerous challenge)\b", "Possible dangerous stunt or instruction that could cause physical harm; check whether it is shown as a warning, staged safely, or encouraged."),
 ("Regulated goods, scams, and deceptive activity", r"\b(buy cocaine|sell fake ids|guaranteed returns|send crypto to double|counterfeit passport)\b", "Possible promotion of regulated/prohibited goods or a scam; assess jurisdiction, intent, and whether the clip is warning/reporting about it."),
]

VISION_PROMPT = """You are a cautious video-policy screening assistant. Review this sampled frame from a creator's clip against these TikTok Community Guidelines topic areas: violence/criminal behavior; hate; harassment/privacy; youth safety; adult sexual exploitation; sexual content/body exposure; self-harm/disordered eating; dangerous acts; shocking/graphic material; animal abuse; trafficking; regulated goods/scams; harmful misinformation/civic integrity; realistic AI/edited media context; copyright/unoriginality; commercial disclosure. Only report what is visibly supported by this single frame. Do not identify people, infer age, diagnose, or make legal findings. Distinguish a potential prohibited violation from age-restricted/For You-feed ineligibility or a context/label check. News, education, fiction, counterspeech, and prevention may change interpretation. Return compact JSON with keys: observations (array of objects with category, concern, evidence, confidence as low/medium/high, possible_policy_status), and limitations (array). If no issue is visible, use an empty observations array. Never claim the clip definitely violates policy."""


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


def ollama_analyze(image_b64: str, base_url: str, model: str):
    url=base_url.rstrip('/') + '/api/generate'
    payload=json.dumps({"model":model,"prompt":VISION_PROMPT,"images":[image_b64],"stream":False,"format":"json"}).encode()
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


def scan_video(path: str, base_url: str, model: str, whisper_dir: str, progress):
    duration, frames=extract_frames(path)
    findings=[]; limitations=[]
    if not frames: raise RuntimeError("No readable frames were extracted.")
    if model.strip():
        for i,(sec,image) in enumerate(frames,1):
            progress(f"Reviewing sampled frame {i}/{len(frames)} with local model…")
            result=ollama_analyze(image,base_url,model)
            for item in result.get('observations',[]):
                item['timestamp']=ts(sec)
                findings.append(item)
            limitations.extend(result.get('limitations',[]))
    else:
        limitations.append("Visual AI review not enabled. Add a local Ollama vision model to inspect sampled frames.")
    progress("Checking speech (if a local Whisper model is configured)…")
    transcript, note=transcribe_if_configured(path,whisper_dir)
    limitations.append(note)
    if transcript:
        findings.extend(heuristic_findings(transcript))
        limitations.append("Transcript keyword matches are weak clues, not policy decisions; irony, quotations, language and context can cause false positives or misses.")
    limitations += [f"Only {len(frames)} frames were sampled from a {ts(duration)} video; brief events, captions, audio and context may be missed.","No automated check can reliably determine consent, age, truthfulness, copyright ownership, commercial disclosure, intent, account behavior, or final TikTok enforcement."]
    return findings, list(dict.fromkeys(limitations)), duration, len(frames)


class ClipCheck(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title("ClipCheck — offline video policy screener")
        self.geometry("980x760"); self.minsize(780,600)
        self.configure(bg="#10151d")
        self.video=tk.StringVar(); self.link=tk.StringVar(); self.model=tk.StringVar(value="")
        self.ollama=tk.StringVar(value="http://localhost:11434"); self.whisper=tk.StringVar()
        self.status=tk.StringVar(value="Choose a local video to begin.")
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
        root=ttk.Frame(self,padding=22); root.pack(fill='both',expand=True)
        ttk.Label(root,text='ClipCheck',style='Title.TLabel').pack(anchor='w')
        ttk.Label(root,text='Local-first video screening • evidence, timestamps & uncertainty',style='Sub.TLabel').pack(anchor='w',pady=(2,14))
        filebox=ttk.LabelFrame(root,text='1  Video input',padding=12); filebox.pack(fill='x',pady=5)
        row=ttk.Frame(filebox); row.pack(fill='x')
        ttk.Entry(row,textvariable=self.video).pack(side='left',fill='x',expand=True,padx=(0,8))
        ttk.Button(row,text='Choose video…',command=self.choose).pack(side='left')
        ttk.Label(filebox,text='Optional: import an accessible YouTube/Twitch/other clip when online. Use only content you own or are permitted to download; platform access/terms may restrict import.',style='Sub.TLabel',wraplength=890).pack(anchor='w',pady=(10,5))
        linkrow=ttk.Frame(filebox); linkrow.pack(fill='x')
        ttk.Entry(linkrow,textvariable=self.link).pack(side='left',fill='x',expand=True,padx=(0,8))
        ttk.Button(linkrow,text='Import link (online)',command=self.import_link).pack(side='left')
        modelbox=ttk.LabelFrame(root,text='2  Optional local models (no cloud calls)',padding=12); modelbox.pack(fill='x',pady=5)
        r=ttk.Frame(modelbox); r.pack(fill='x',pady=3)
        ttk.Label(r,text='Ollama URL').pack(side='left'); ttk.Entry(r,textvariable=self.ollama,width=30).pack(side='left',padx=7)
        ttk.Label(r,text='Vision model').pack(side='left',padx=(12,0)); ttk.Entry(r,textvariable=self.model,width=20).pack(side='left',padx=7)
        ttk.Label(modelbox,text='Leave model blank to skip visual AI. Example model name: llava:7b (must already be installed in Ollama).',style='Sub.TLabel').pack(anchor='w',pady=2)
        rr=ttk.Frame(modelbox); rr.pack(fill='x',pady=(7,0))
        ttk.Label(rr,text='Whisper model folder (optional)').pack(side='left'); ttk.Entry(rr,textvariable=self.whisper).pack(side='left',fill='x',expand=True,padx=8)
        ttk.Button(rr,text='Browse…',command=self.choose_whisper).pack(side='left')
        ttk.Label(modelbox,text='A pre-downloaded faster-whisper model folder is required for speech checks. Base app works without either model.',style='Sub.TLabel').pack(anchor='w',pady=(3,0))
        action=ttk.Frame(root); action.pack(fill='x',pady=10)
        self.scan_btn=ttk.Button(action,text='Scan video',style='Accent.TButton',command=self.scan); self.scan_btn.pack(side='left')
        ttk.Button(action,text='Save report…',command=self.save_report).pack(side='left',padx=8)
        ttk.Label(action,textvariable=self.status,style='Sub.TLabel').pack(side='left',padx=10)
        reportbox=ttk.LabelFrame(root,text='Screening report',padding=8); reportbox.pack(fill='both',expand=True,pady=5)
        self.output=tk.Text(reportbox,wrap='word',bg='#0b1017',fg='#e8edf5',insertbackground='white',relief='flat',font=('Segoe UI',10),padx=12,pady=10)
        sb=ttk.Scrollbar(reportbox,command=self.output.yview); self.output.configure(yscrollcommand=sb.set)
        self.output.pack(side='left',fill='both',expand=True); sb.pack(side='right',fill='y')
        self.output.insert('end',"What this app checks\n"+"\n".join('• '+c for c in CATEGORIES)+"\n\nIt produces screening leads, not a verdict. See README for the category distinctions, limitations, and policy reference.\n")
        ttk.Label(root,text=POLICY_VERSION+" • Not affiliated with TikTok. Follow current regional rules and check the official guidelines.",style='Sub.TLabel',wraplength=900).pack(anchor='w',pady=(7,0))

    def choose(self):
        p=filedialog.askopenfilename(filetypes=[('Video files','*.mp4 *.mov *.mkv *.webm *.avi *.m4v'),('All files','*.*')])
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
            dest=Path.home()/"Videos"/"ClipCheckImports"; dest.mkdir(parents=True,exist_ok=True)
            opts={'format':'best[ext=mp4]/best','outtmpl':str(dest/'%(title).120s-%(id)s.%(ext)s'),'noplaylist':True,'quiet':True,'no_warnings':True}
            with yt_dlp.YoutubeDL(opts) as ydl: info=ydl.extract_info(url,download=True); path=ydl.prepare_filename(info)
            self.after(0,lambda:self.video.set(path)); self.set_status('Clip imported. Ready to scan.')
        except Exception as e: self.set_status('Import failed. See message.'); self.after(0,lambda:messagebox.showerror('Import failed',str(e)))
        finally: self.after(0,lambda:self.scan_btn.configure(state='normal'))
    def scan(self):
        path=self.video.get().strip()
        if not path or not Path(path).is_file(): messagebox.showinfo('Video needed','Choose a readable local video first.'); return
        self.scan_btn.configure(state='disabled'); self.status.set('Starting scan…')
        self.output.delete('1.0','end'); self.output.insert('end','Scanning locally. This may take a few minutes…\n')
        threading.Thread(target=self._scan_worker,args=(path,),daemon=True).start()
    def _scan_worker(self,path):
        try:
            findings,limits,duration,n=scan_video(path,self.ollama.get().strip(),self.model.get().strip(),self.whisper.get().strip(),self.set_status)
            report=self.format_report(path,findings,limits,duration,n)
            self.last_report=report
            self.after(0,lambda:(self.output.delete('1.0','end'),self.output.insert('end',report),self.status.set(f'Finished • {len(findings)} screening lead(s)')))
        except Exception as e:
            self.after(0,lambda:(self.output.insert('end','\nERROR: '+str(e)),self.status.set('Scan could not complete.')))
        finally: self.after(0,lambda:self.scan_btn.configure(state='normal'))
    def format_report(self,path,findings,limits,duration,n):
        lines=[f"CLIPCHECK SCREENING REPORT",f"Created: {datetime.now().astimezone().isoformat(timespec='seconds')}",f"File: {Path(path).name}",f"Duration: {ts(duration)} • sampled frames: {n}",f"Guideline map: TikTok Community Guidelines screening topics (2026-12-07)","", "IMPORTANT: This is an automated, incomplete screening aid—not a TikTok decision, legal opinion, or guarantee of compliance. Review the full clip and context yourself.",""]
        if not findings: lines += ["No issues were detected by the enabled checks.","This does not mean the video complies; the checks can miss content."]
        for i,f in enumerate(findings,1):
            lines += [f"{i}. {f.get('category','Uncategorized')}  [{f.get('confidence','unknown')} confidence]",f"   At: {f.get('timestamp','unknown')}",f"   Concern: {f.get('concern','Potential concern')}",f"   Evidence: {f.get('evidence','No evidence supplied')}",f"   Why it may matter: {f.get('possible_policy_status','Review against current guidelines and context.')}",""]
        lines += ["LIMITATIONS / REVIEW CHECKLIST"]+[f"• {x}" for x in limits]
        lines += ["", "Policy status distinctions: a potential removal violation is not the same as age-restricted content or content that may be ineligible for recommendation. This tool may flag all three as review topics; it cannot reliably classify final status.", "", "Never use the app to store, share, or investigate suspected child sexual abuse material. Do not import content without authorization."]
        return '\n'.join(lines)
    def save_report(self):
        if not self.last_report: messagebox.showinfo('No report','Scan a video first.'); return
        p=filedialog.asksaveasfilename(defaultextension='.txt',filetypes=[('Text report','*.txt')],initialfile='clipcheck-report.txt')
        if p:
            Path(p).write_text(self.last_report,encoding='utf-8'); self.status.set('Report saved.')

if __name__=='__main__':
    ClipCheck().mainloop()
