# ============================================================================
# --- backend/web.py ---
#
# ROLE: Standalone Web Server Entry Point
#
# DESCRIPTION:
# Launches the FastAPI backend and automatically opens the user's default 
# web browser to the allocated localhost port.
#
# CLASSES & FUNCTIONS:
# 1. open_browser()
#    Spawns the system browser navigation in a background daemon thread.
# ============================================================================

import time
import uvicorn
import threading
import webbrowser

from app import mod_app
from core import APP_PORT

def open_browser():
    time.sleep(1.5)
    url = f"http://127.0.0.1:{APP_PORT}"
    print(f"\n[WEB] Opening browser at {url}...")
    webbrowser.open(url)

if __name__ == "__main__":
    threading.Thread(target=open_browser, daemon=True).start()
    print(f"[WEB] Starting server on port {APP_PORT}...")
    uvicorn.run(mod_app, host="127.0.0.1", port=APP_PORT, log_level="info")