# ============================================================================
# --- backend/core.py ---
#
# ROLE: Core Backend Router & System Services
#
# DESCRIPTION:
# Provides foundational services and REST API endpoints for loading sprite images
# and Unity .meta files, generating/forging default metadata, saving updated YAML,
# persistent JSON session storage, inter-thread dialog communication, crash logging,
# and GIF sprite sheet frame unpacking via Pillow.
#
# CLASSES & FUNCTIONS:
# 1. get_base_path()
#    Resolves the root directory for both normal execution and PyInstaller bundles.
#
# 2. global_excepthook(exc_type, exc_value, exc_tb)
#    Global exception handler that writes crash logs and displays a native alert.
#
# 3. DummyStream
#    Null output stream preventing crashes when running in Windows GUI mode.
#
# 4. get_free_port()
#    Finds an available random TCP port on localhost for the server.
#
# 5. get_base_meta_content()
#    Generates default Unity YAML metadata with a unique GUID.
#
# 6. load_sprite_data(file)
#    Loads image bytes (base64) and accompanying .meta YAML text.
#
# 7. forge_meta(request)
#    Creates a new .meta YAML file for an unassociated sprite image.
#
# 8. save_meta(request)
#    Overwrites the physical .meta file on disk with updated YAML content.
#
# 9. open_file_dialog()
#    Pushes a file dialog request to the native desktop GUI queue.
#
# 10. save_session_to_disk(request) / load_session_from_disk(key)
#     Persists and retrieves workspace session states to/from JSON files.
#
# 11. analyze_gif(request) / unpack_gif(request)
#     Inspects GIF frame dimensions and stitches frames into a combined PNG sheet.
# ============================================================================

import sys
import traceback
import socket
import base64
import uuid
import json
import queue
from pathlib import Path

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

def get_base_path():
    if getattr(sys, 'frozen', False):
        return Path(sys._MEIPASS)
    return Path(__file__).resolve().parent.parent

BASE_DIR = get_base_path()
FRONTEND_DIR = BASE_DIR / "frontend"
DATA_DIR = BASE_DIR / "data"

DATA_DIR.mkdir(parents=True, exist_ok=True)

dialog_request_queue = queue.Queue()
dialog_result_queue = queue.Queue()

def global_excepthook(exc_type, exc_value, exc_tb):
    err_text = "".join(traceback.format_exception(exc_type, exc_value, exc_tb))
    try:
        log_path = DATA_DIR / "CRASH_LOG.txt"
        log_path.write_text("CRASH LOG:\n\n" + err_text, encoding="utf-8")
    except: pass
    
    try:
        from PyQt6.QtWidgets import QApplication, QMessageBox
        app = QApplication.instance() or QApplication(sys.argv)
        msg = QMessageBox()
        msg.setIcon(QMessageBox.Icon.Critical)
        msg.setWindowTitle("Fatal Error")
        msg.setText(f"Launcher encountered a fatal error. Log saved to {log_path}.")
        msg.setDetailedText(err_text)
        msg.exec()
    except: pass
    sys.exit(1)

sys.excepthook = global_excepthook

class DummyStream:
    def write(self, text): pass
    def flush(self): pass
    def isatty(self): return False

if sys.stdout is None: sys.stdout = DummyStream()
if sys.stderr is None: sys.stderr = DummyStream()

def get_free_port():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("", 0))
        return s.getsockname()[1]

APP_PORT = get_free_port()

def get_base_meta_content() -> str:
    new_guid = uuid.uuid4().hex
    template_file = DATA_DIR / "template.meta"
    if template_file.exists():
        return template_file.read_text(encoding="utf-8").replace("{guid}", new_guid)
    return f"fileFormatVersion: 2\nguid: {new_guid}\nTextureImporter:\n  spriteMode: 2\n  spritePixelsToUnits: 100\n  spriteSheet:\n    sprites: []\n"

core_router = APIRouter()

@core_router.get("/api/load")
async def load_sprite_data(file: str = ""):
    if not file:
        return JSONResponse({"error": "File path is required"}, status_code=400)

    clean_file = file.strip('"\' ')
    target_path = Path(clean_file)

    if not target_path.is_absolute() or not target_path.exists():
        return JSONResponse({"error": f"File not found: {target_path}"}, status_code=404)

    if target_path.suffix.lower() == '.meta':
        meta_path = target_path
        sprite_path = target_path.with_suffix('')
    else:
        sprite_path = target_path
        meta_path = target_path.with_name(target_path.name + ".meta")

    if not sprite_path.exists():
        return JSONResponse({"error": f"Image file not found: {sprite_path.name}"}, status_code=400)

    try:
        with open(sprite_path, "rb") as img_file:
            encoded_string = base64.b64encode(img_file.read()).decode('utf-8')
            mime_type = f"image/{sprite_path.suffix.lower()[1:]}"
            img_src = f"data:{mime_type};base64,{encoded_string}"
        
        meta_mtime = 0
        if meta_path.exists():
            meta_content = meta_path.read_text(encoding="utf-8")
            meta_mtime = meta_path.stat().st_mtime * 1000 
        else:
            meta_content = get_base_meta_content()
        
        return JSONResponse({
            "sprite_name": sprite_path.name,
            "file_path": str(sprite_path.absolute()), 
            "img_src": img_src,
            "meta_content": meta_content,
            "meta_mtime": meta_mtime
        })
    except Exception as e:
        return JSONResponse({"error": f"Failed to read data: {str(e)}"}, status_code=500)
    
@core_router.post("/api/forge_meta")
async def forge_meta(request: Request):
    try:
        data = await request.json()
        img_path_str = data.get("img_path", "")
        if not img_path_str:
            return JSONResponse({"error": "Image path is required"}, status_code=400)
            
        img_path = Path(img_path_str)
        if not img_path.exists():
            return JSONResponse({"error": "Image not found"}, status_code=404)
            
        meta_path = img_path.with_name(img_path.name + ".meta")
        if meta_path.exists():
            return JSONResponse({"error": "Meta file already exists"}, status_code=400)
            
        meta_path.write_text(get_base_meta_content(), encoding="utf-8")
        return JSONResponse({"status": "success", "meta_path": str(meta_path.absolute())})
        
    except Exception as e:
        return JSONResponse({"error": str(e)}, status_code=500)

@core_router.post("/api/save")
async def save_meta(request: Request):
    try:
        data = await request.json()
        file_path_str = data.get("file_path", "")
        meta_content = data.get("meta_content", "")
        
        if not file_path_str or not meta_content:
            return JSONResponse({"error": "Empty save payload"}, status_code=400)
            
        img_path = Path(file_path_str)
        meta_path = img_path.with_name(img_path.name + ".meta")

        meta_path.write_text(meta_content, encoding="utf-8")
        
        return JSONResponse({"status": "success"})
    except Exception as e:
        return JSONResponse({"error": str(e)}, status_code=500)

@core_router.get("/api/dialog/open")
def open_file_dialog():
    dialog_request_queue.put("open")
    paths = dialog_result_queue.get() 
    if paths:
        return JSONResponse({"paths": paths})
    return JSONResponse({"paths": []})

@core_router.post("/api/session/save")
async def save_session_to_disk(request: Request):
    try:
        req_data = await request.json()
        key = req_data.get("key", "session")
        data = req_data.get("data")
        
        session_file = DATA_DIR / f"{key}.json"
        
        if data is None:
            if session_file.exists():
                session_file.unlink()
        else:
            session_file.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
            
        return JSONResponse({"status": "success"})
    except Exception as e:
        return JSONResponse({"error": str(e)}, status_code=500)

@core_router.get("/api/session/load")
async def load_session_from_disk(key: str = "session"):
    session_file = DATA_DIR / f"{key}.json"
    if session_file.exists():
        try:
            data = json.loads(session_file.read_text(encoding="utf-8"))
            return JSONResponse({"session": data})
        except Exception:
            pass
    return JSONResponse({"session": None})

@core_router.post("/api/gif/analyze")
async def analyze_gif(request: Request):
    try:
        from PIL import Image
    except ImportError:
        return JSONResponse({"error": "Pillow is not installed"}, status_code=500)
        
    try:
        data = await request.json()
        path = data.get("path")
        with Image.open(path) as img:
            frames = getattr(img, "n_frames", 1)
            return JSONResponse({"frames": frames, "width": img.width, "height": img.height})
    except Exception as e:
        return JSONResponse({"error": f"Failed to read GIF: {str(e)}"}, status_code=500)

@core_router.post("/api/gif/unpack")
async def unpack_gif(request: Request):
    try:
        from PIL import Image
    except ImportError:
        return JSONResponse({"error": "Pillow is not installed"}, status_code=500)
        
    try:
        data = await request.json()
        path = Path(data.get("path"))
        limit = int(data.get("limit", 1))
        direction = data.get("direction", "horizontal")
        
        img = Image.open(path)
        frames = getattr(img, "n_frames", 1)
        
        if frames == 1:
            cols, rows = 1, 1
        else:
            if limit <= 0: limit = frames
            if direction == "horizontal":
                cols = limit
                rows = (frames + cols - 1) // cols
            else:
                rows = limit
                cols = (frames + rows - 1) // rows
                
        frame_w, frame_h = img.width, img.height
        sheet_w = cols * frame_w
        sheet_h = rows * frame_h
        
        sheet = Image.new("RGBA", (sheet_w, sheet_h), (0, 0, 0, 0))
        
        for i in range(frames):
            img.seek(i)
            frame_rgba = img.convert("RGBA")
            
            if direction == "horizontal":
                col = i % cols
                row = i // cols
            else:
                row = i % rows
                col = i // rows
                
            x = col * frame_w
            y = row * frame_h
            
            sheet.paste(frame_rgba, (x, y))
        
        out_png = path.with_suffix(".png")
        sheet.save(out_png, "PNG")
        
        return JSONResponse({"status": "success", "new_path": str(out_png.absolute())})
        
    except Exception as e:
        return JSONResponse({"error": str(e)}, status_code=500)