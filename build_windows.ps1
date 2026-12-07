$ErrorActionPreference = 'Stop'
python --version
python -c "import tkinter; print('Tkinter/Tcl-Tk', tkinter.TkVersion)"
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m pip install pyinstaller
python -m PyInstaller --clean --noconfirm --onefile --windowed --name CreatorCheckOffline --collect-all cv2 app.py
Write-Host "Built: dist\CreatorCheckOffline.exe"
