# ============================================================================
# --- backend/dev.py ---
#
# ROLE: Desktop Orchestrator & Native OS Bridge
#
# DESCRIPTION:
# Acts as the standalone desktop launcher for the Sprite Editor. Provides a 
# single-instance mechanism via TCP socket lock, displays an immediate splash 
# screen during boot, embeds a Chromium QWebEngineView to host the frontend, 
# bridges native Drag & Drop and file dialogs with the JS runtime, and manages 
# the background FastAPI/Uvicorn server.
#
# CLASSES & FUNCTIONS:
# 1. check_single_instance()
#    Validates single instance execution via TCP port lock and delegates args.
#
# 2. update_progress(percent)
#    Updates the splash screen progress bar during bootstrap.
#
# 3. SocketListener(QObject)
#    Background listener accepting external file load requests from clone processes.
#
# 4. ChromeEngine(QWebEngineView)
#    Custom web view handling native Drag & Drop events and file injections.
#
# 5. MyWebEnginePage(QWebEnginePage)
#    Monitors console messages to synchronize window display with JS readiness.
#
# 6. EditorWindow(QMainWindow)
#    Primary container managing window state, focus acquisition, and dialog polling.
#
# 7. run_fastapi()
#    Background daemon worker hosting the FastAPI app via Uvicorn.
# ============================================================================

import sys
import os
import multiprocessing
import threading
import traceback
import json
import time
import socket
from pathlib import Path
import mimetypes

mimetypes.add_type('application/javascript', '.js')
mimetypes.add_type('text/css', '.css')
mimetypes.add_type('image/svg+xml', '.svg')

lock_port = 47321
lock_socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)

def check_single_instance():
    try:
        lock_socket.bind(('127.0.0.1', lock_port))
        lock_socket.listen(10)
    except socket.error:
        for _ in range(20):
            try:
                client = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
                client.connect(('127.0.0.1', lock_port))
                msg = json.dumps(sys.argv[1:]) if len(sys.argv) > 1 else "[]"
                client.sendall(msg.encode('utf-8'))
                client.close()
                break
            except socket.error:
                time.sleep(0.1)
        sys.exit(0)

os.environ["QTWEBENGINE_REMOTE_DEBUGGING"] = "9222"
sys.argv.append("--disable-web-security")
sys.argv.append("--allow-file-access-from-files")

if __name__ == "__main__":
    multiprocessing.freeze_support() 
    os.environ["QTWEBENGINE_CHROMIUM_FLAGS"] = "--force-dark-mode --enable-features=WebUIDarkMode"
    
    check_single_instance()

    from PyQt6.QtWidgets import QApplication, QSplashScreen, QProgressBar
    from PyQt6.QtGui import QPixmap, QColor, QPainter, QFont, QIcon
    from PyQt6.QtCore import Qt, QObject, pyqtSignal, QCoreApplication, QTimer

    QCoreApplication.setAttribute(Qt.ApplicationAttribute.AA_ShareOpenGLContexts)
    app = QApplication(sys.argv)

    if getattr(sys, 'frozen', False):
        base_dir = Path(sys._MEIPASS)
    else:
        base_dir = Path(__file__).resolve().parent.parent
    data_dir = base_dir / "data"

    splash_path = data_dir / "splash.png"
    if splash_path.exists():
        pixmap = QPixmap(str(splash_path))
    else:
        pixmap = QPixmap(500, 300)
        pixmap.fill(QColor(30, 30, 30))
        painter = QPainter(pixmap)
        painter.setPen(QColor(255, 255, 255))
        painter.setFont(QFont("Arial", 16, QFont.Weight.Bold))
        painter.drawText(pixmap.rect(), Qt.AlignmentFlag.AlignCenter, "Super Unity Sprite Editor")
        painter.end()

    splash = QSplashScreen(pixmap, Qt.WindowType.WindowStaysOnTopHint)
    
    bar_width = 100
    bar_height = 4 
    progress_bar = QProgressBar(splash)
    progress_bar.setFixedSize(bar_width, bar_height)
    progress_bar.setTextVisible(False)
    progress_bar.setStyleSheet("""
        QProgressBar { background-color: #444; border: none; border-radius: 2px; }
        QProgressBar::chunk { background-color: #fff; border-radius: 2px; }
    """)
    progress_bar.move((pixmap.width() - bar_width) // 2, pixmap.height() - 10 - bar_height)

    splash.show()
    splash.raise_()
    splash.activateWindow()
    app.processEvents()

    def update_progress(percent):
        progress_bar.setValue(percent)
        app.processEvents()

    update_progress(10)
    import queue
    
    update_progress(30)
    from PyQt6.QtWebEngineCore import QWebEnginePage
    from PyQt6.QtWidgets import QMainWindow, QFileDialog
    from PyQt6.QtWebEngineWidgets import QWebEngineView 
    
    update_progress(60)
    import uvicorn
    from PyQt6.QtCore import QUrl, QStandardPaths

    update_progress(80)
    from app import mod_app
    from core import APP_PORT, DATA_DIR, dialog_request_queue, dialog_result_queue

    update_progress(95)

    class SocketListener(QObject):
        messageReceived = pyqtSignal(str)
        
        def __init__(self):
            super().__init__()
            self.thread = threading.Thread(target=self.listen, daemon=True)
            self.thread.start()
            
        def listen(self):
            while True:
                try:
                    conn, _ = lock_socket.accept()
                    data = conn.recv(16384).decode('utf-8')
                    if data:
                        self.messageReceived.emit(data)
                    conn.close()
                except Exception: pass

    class ChromeEngine(QWebEngineView):
        def __init__(self, parent=None):
            super().__init__(parent)
            self.setAcceptDrops(True)

        def dropEvent(self, event):
            self.page().runJavaScript("document.getElementById('drop-zone')?.classList.add('hidden');")
            paths = []
            mime = event.mimeData()
            
            if mime.hasUrls():
                for u in mime.urls():
                    if u.isLocalFile():
                        paths.append(u.toLocalFile())
                    else:
                        paths.append(u.path() or u.toString())
            
            valid_exts = ['.png', '.jpg', '.jpeg', '.tga', '.bmp', '.gif']
            valid_paths = [p.replace('\\', '/') for p in paths if Path(p.replace('\\', '/')).suffix.lower() in valid_exts]
            
            if valid_paths:
                event.accept()
                js_code = f"""
                (function checkAndLoad() {{
                    if (window.loadMultipleFiles) {{
                        window.loadMultipleFiles({json.dumps(valid_paths)});
                    }} else {{
                        setTimeout(checkAndLoad, 100);
                    }}
                }})();
                """
                self.page().runJavaScript(js_code)

        def dragEnterEvent(self, event):
            if event.mimeData().hasUrls() or event.mimeData().hasText():
                event.accept()
                self.page().runJavaScript("document.getElementById('drop-zone')?.classList.remove('hidden');")

        def dragLeaveEvent(self, event):
            self.page().runJavaScript("document.getElementById('drop-zone')?.classList.add('hidden');")

    class MyWebEnginePage(QWebEnginePage):
        jsReady = pyqtSignal()
        
        def javaScriptConsoleMessage(self, level, message, lineNumber, sourceID):
            if "APP_READY_SIGNAL" in message:
                self.jsReady.emit()

    class EditorWindow(QMainWindow):
        engineReady = pyqtSignal()
        
        def __init__(self):
            super().__init__()
            self.setWindowTitle("Super Unity Sprite Editor")
            self.resize(1280, 800)
            
            self.is_engine_ready = False
            self.remote_file_buffer = []
            self.remote_file_timer = QTimer()
            self.remote_file_timer.setSingleShot(True)
            self.remote_file_timer.timeout.connect(self.flush_remote_files)

            icon_path = DATA_DIR / "icon.ico"
            if icon_path.exists():
                self.setWindowIcon(QIcon(str(icon_path)))

            self.browser = ChromeEngine()
            self.custom_page = MyWebEnginePage(self.browser)
            self.browser.setPage(self.custom_page)
            self.browser.page().setBackgroundColor(QColor(30, 30, 30))
            self.browser.setUrl(QUrl(f"http://127.0.0.1:{APP_PORT}/?desktop=1"))
            self.setCentralWidget(self.browser)

            valid_exts = ['.png', '.jpg', '.jpeg', '.tga', '.bmp', '.gif']
            self.startup_files = [a.replace('\\', '/') for a in sys.argv[1:] if Path(a).suffix.lower() in valid_exts]

            self.browser.loadFinished.connect(self.on_load_finished)
            self.custom_page.jsReady.connect(self.on_js_ready)
            
            self.fallback_timer = QTimer()
            self.fallback_timer.setSingleShot(True)
            self.fallback_timer.timeout.connect(self.on_js_ready)
            self.fallback_timer.start(8000)

            self.dialog_timer = QTimer()
            self.dialog_timer.timeout.connect(self.check_dialog_queue)
            self.dialog_timer.start(100)

        def check_dialog_queue(self):
            try:
                if dialog_request_queue.get_nowait() == "open":
                    start_dir = QStandardPaths.writableLocation(QStandardPaths.StandardLocation.PicturesLocation)
                    paths, _ = QFileDialog.getOpenFileNames(self, "Open Sprites", start_dir, "Images (*.png *.jpg *.jpeg *.tga *.bmp *.gif)")
                    dialog_result_queue.put(paths)
            except queue.Empty: pass

        def bring_to_front(self):
            self.show()
            self.showNormal()
            
            if sys.platform == 'win32':
                import ctypes
                hwnd = int(self.winId())
                user32 = ctypes.windll.user32
                kernel32 = ctypes.windll.kernel32

                foreground_hwnd = user32.GetForegroundWindow()
                
                if foreground_hwnd and foreground_hwnd != hwnd:
                    foreground_thread = user32.GetWindowThreadProcessId(foreground_hwnd, None)
                    current_thread = kernel32.GetCurrentThreadId()

                    if foreground_thread != current_thread:
                        user32.AttachThreadInput(foreground_thread, current_thread, True)
                        user32.BringWindowToTop(hwnd)
                        user32.SetForegroundWindow(hwnd)
                        user32.AttachThreadInput(foreground_thread, current_thread, False)
                    else:
                        user32.BringWindowToTop(hwnd)
                        user32.SetForegroundWindow(hwnd)
                else:
                    user32.BringWindowToTop(hwnd)
                    user32.SetForegroundWindow(hwnd)
            
            self.raise_()
            self.activateWindow()
            self.browser.setFocus()

        def remove_top_hint(self):
            self.setWindowFlags(self.windowFlags() & ~Qt.WindowType.WindowStaysOnTopHint)
            self.showNormal()
            self.activateWindow()
            self.browser.setFocus() 

        def release_top_hint(self):
            self.setWindowFlag(Qt.WindowType.WindowStaysOnTopHint, False)
            self.show()
            self.activateWindow()
            self.browser.setFocus()

        def on_load_finished(self, ok):
            pass

        def on_js_ready(self):
            if self.is_engine_ready: 
                return 
                
            self.is_engine_ready = True
            if self.fallback_timer.isActive():
                self.fallback_timer.stop()

            self.engineReady.emit()

            if self.startup_files:
                unique_files = list(dict.fromkeys(self.startup_files))
                js_code = f"""
                (function checkAndLoad() {{
                    if (window.loadMultipleFiles) {{
                        window.loadMultipleFiles({json.dumps(unique_files)});
                    }} else {{
                        setTimeout(checkAndLoad, 100);
                    }}
                }})();
                """
                self.browser.page().runJavaScript(js_code)
                self.startup_files = []

        def load_remote_files(self, data_str):
            try:
                files = json.loads(data_str)
                if files:
                    valid_exts = ['.png', '.jpg', '.jpeg', '.tga', '.bmp', '.gif']
                    valid_paths = [a.replace('\\', '/') for a in files if Path(a).suffix.lower() in valid_exts]
                    
                    if valid_paths:
                        self.remote_file_buffer.extend(valid_paths)
                        self.remote_file_timer.start(100) 
            except Exception: pass

        def flush_remote_files(self):
            if not self.remote_file_buffer:
                return
                
            unique_files = list(dict.fromkeys(self.remote_file_buffer))
            self.remote_file_buffer.clear()
            
            if not self.is_engine_ready:
                self.startup_files.extend(unique_files)
            else:
                if not self.isActiveWindow():
                    self.bring_to_front()
                
                js_code = f"""
                (function checkAndLoad() {{
                    if (window.loadMultipleFiles) {{
                        window.loadMultipleFiles({json.dumps(unique_files)});
                    }} else {{
                        setTimeout(checkAndLoad, 100);
                    }}
                }})();
                """
                self.browser.page().runJavaScript(js_code)

    def run_fastapi():
        try:
            uvicorn.run(mod_app, host="127.0.0.1", port=APP_PORT, log_level="critical")
        except Exception: pass

    try:
        update_progress(100)

        t = threading.Thread(target=run_fastapi, daemon=True)
        t.start()

        window = EditorWindow()
        listener = SocketListener()
        listener.messageReceived.connect(window.load_remote_files)

        def on_ready():
            splash.finish(window) 
            window.bring_to_front() 

        window.engineReady.connect(on_ready)

        sys.exit(app.exec())
        
    except Exception:
        log_path = DATA_DIR / "crash_log_ui.txt"
        with open(log_path, "w") as f:
            traceback.print_exc(file=f)
    sys.exit(app.exec())