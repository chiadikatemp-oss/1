$ErrorActionPreference = 'Stop'
python --version
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m pip install pyinstaller
python -m PyInstaller --clean --noconfirm --onefile --windowed --name ClipCheck --collect-all cv2 app.py
Write-Host "Built: dist\ClipCheck.exe"
Set-ExecutionPolicy -Scope Process Bypass
.\build_windows.ps1
