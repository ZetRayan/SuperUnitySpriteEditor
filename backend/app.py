# ============================================================================
# --- backend/app.py ---
#
# ROLE: Web Server Application & Static Asset Host
#
# DESCRIPTION:
# Configures and runs the primary FastAPI application. Mounts static asset 
# directories (CSS, JS, demo sprites), serves the frontend index, and exposes 
# endpoints for external editor launching, drag-and-drop file ingestion, 
# file modification checks, and frontend console error logging.
#
# CLASSES & FUNCTIONS:
# 1. serve_frontend()
#    Serves the primary single-page index.html file.
#
# 2. edit_file(file, open_with, editor)
#    Launches the target file in the configured external editor or OS viewer.
#
# 3. get_mtime(file)
#    Returns the last modification timestamp of a file on disk.
#
# 4. select_editor()
#    Opens a native file picker dialog to choose an external editor executable.
#
# 5. ClientLog(BaseModel)
#    Pydantic schema for structured frontend error reports.
#
# 6. receive_frontend_log(log)
#    Receives captured frontend errors and prints them safely to stdout.
#
# 7. drop_upload(files)
#    Saves dropped browser files to the system temporary directory.
# ============================================================================

import os
import sys
import shutil
import tempfile
import platform
import subprocess
from typing import List
from pathlib import Path

from fastapi import FastAPI, File, UploadFile
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from core import FRONTEND_DIR, core_router

mod_app = FastAPI()

js_dir = FRONTEND_DIR / "js"
if js_dir.exists():
    mod_app.mount("/js", StaticFiles(directory=js_dir), name="js")

css_dir = FRONTEND_DIR / "css"
if css_dir.exists():
    mod_app.mount("/css", StaticFiles(directory=css_dir), name="css")

demo_dir = FRONTEND_DIR / "demoSprite"
if demo_dir.exists():
    mod_app.mount("/demoSprite", StaticFiles(directory=demo_dir), name="demoSprite")

@mod_app.get("/")
@mod_app.get("")
async def serve_frontend():
    index_path = FRONTEND_DIR / "index.html"
    if not index_path.exists():
        return HTMLResponse("<h1>index.html not found</h1>", status_code=404)
    return FileResponse(index_path)

@mod_app.get("/api/edit")
async def edit_file(file: str, open_with: bool = False, editor: str = None):
    if not os.path.exists(file):
        return {"error": "File not found"}
    
    try:
        if editor and os.path.exists(editor) and not open_with:
            subprocess.Popen([editor, file])
        elif open_with:
            if platform.system() == 'Windows':
                subprocess.Popen(['rundll32.exe', 'shell32.dll,OpenAs_RunDLL', file])
            else:
                subprocess.call(('open' if platform.system() == 'Darwin' else 'xdg-open', file))
        else:
            if platform.system() == 'Windows':    
                os.startfile(file)
            elif platform.system() == 'Darwin':       
                subprocess.call(('open', file))
            else:                                   
                subprocess.call(('xdg-open', file))
        return {"status": "ok"}
    except Exception as e:
        return {"error": str(e)}

@mod_app.get("/api/mtime")
async def get_mtime(file: str):
    if not os.path.exists(file):
        return {"mtime": 0}
    return {"mtime": os.path.getmtime(file)}

@mod_app.get("/api/dialog/select_editor")
async def select_editor():
    import tkinter as tk
    from tkinter import filedialog
    
    root = tk.Tk()
    root.withdraw()
    root.attributes('-topmost', True)
    
    if platform.system() == 'Windows':
        filetypes = [("Executables", "*.exe"), ("All files", "*.*")]
    elif platform.system() == 'Darwin':
        filetypes = [("Applications", "*.app"), ("All files", "*.*")]
    else:
        filetypes = [("All files", "*.*")]
        
    file_path = filedialog.askopenfilename(title="Select External Editor", filetypes=filetypes)
    root.destroy()
    return {"path": file_path}

class ClientLog(BaseModel):
    level: str
    message: str

@mod_app.post("/api/log")
async def receive_frontend_log(log: ClientLog):
    try:
        prefix = "[FRONTEND ERROR]" if log.level == "error" else f"[FRONTEND {log.level.upper()}]"
        print(f"\n{prefix} {log.message}\n", flush=True)
    except Exception:
        pass
    return {"status": "logged"}

@mod_app.post("/api/drop_upload")
async def drop_upload(files: List[UploadFile] = File(...)):
    paths = []
    try:
        temp_dir = tempfile.gettempdir()
        
        for file in files:
            temp_path = os.path.join(temp_dir, file.filename)
            with open(temp_path, "wb") as buffer:
                shutil.copyfileobj(file.file, buffer)
            
            paths.append(temp_path.replace('\\', '/'))
            
        return {"paths": paths}
    except Exception as e:
        return JSONResponse(status_code=500, content={"error": str(e)})

mod_app.include_router(core_router)