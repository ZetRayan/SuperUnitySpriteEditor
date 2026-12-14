# Super Unity Sprite Editor

**Standalone desktop tool for editing Unity sprite `.meta` files without opening the Unity Editor.**

[![Download](https://img.shields.io/badge/Download-.7z-0d1117?style=for-the-badge&logo=windows&logoColor=white)](https://zetrayan.online/SuperUnitySpriteEditor/SuperUnitySpriteEditor.7z)
[![Web Version](https://img.shields.io/badge/Web%20Version-online-0d1117?style=for-the-badge&logo=googlechrome&logoColor=white)](https://zetrayan.online/SuperUnitySpriteEditor/)

Version: 1.1.0.0 · Platform: Windows · Python 3.11

---

<details open>
<summary><b>Overview</b></summary>
<br>

Unity stores sprite slice data in `.meta` files alongside each texture. Editing slices, pivots, or borders requires reopening Unity and navigating the built-in Sprite Editor.

Super Unity Sprite Editor reads and writes `.meta` files directly via a visual editor with canvas, inspector, animator, and auto-slicer. No Unity process required.

Distributed as a standalone Windows executable with no runtime dependencies.

</details>

---

<details>
<summary><b>Features</b></summary>
<br>

### Canvas Editor
- Pan and zoom with mouse wheel and middle-drag
- Draw new slices by dragging on the sprite
- Resize and move slices via handle points
- Drag pivot markers on the canvas
- Grid overlay with configurable color, size, and thickness
- Alpha channel preview
- Slice labels and z-order display

### Auto-Slicer
- **Island detection** — locates non-transparent regions via pixel BFS
- **Grid by size** — fixed cell dimensions with configurable offset and padding
- **Grid by count** — divides into N×M equal cells
- Live preview before committing
- Custom pivot alignment for generated slices

### Properties Inspector
- Edit X, Y, W, H, border (L/B/R/T), and pivot per slice
- Pivot unit toggle: Normalized / Pixels
- Pivot lock — preserves pivot world position during resize
- Preset alignment (Center, TopLeft, BottomRight, etc.)
- Trim (shrink to opaque pixel bounds) and Fit (expand to image bounds)
- Multi-selection batch editing

### Animator Preview
- Assemble animation sequences by dragging slices
- Play / Pause / Step forward / Step backward
- Configurable FPS
- Zoom and rotation test
- Real-time sync with workspace edits

### Multi-Tab Workflow
- Multiple sprites open simultaneously in tabs
- Drag-and-drop file loading
- Native file picker dialog
- Session restore on next launch
- Single-instance enforcement — second launch forwards file args to the running process

### GIF Import
- Converts animated GIF to PNG sprite sheet
- Configurable frame layout (horizontal / vertical)
- Frame limit control

### Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+S` | Save `.meta` file |
| `Ctrl+Z` | Undo |
| `Ctrl+Y` | Redo |
| `Ctrl+A` | Select all slices |
| `Del` | Delete selected slices |
| `Space+Drag` | Pan canvas |
| `F` | Fit view to image |

### Runtime Modes
- **Desktop** — PyQt6/Chromium shell with native dialogs and drag-and-drop
- **Web** — browser-based via Uvicorn, file picker via browser API

</details>

---

<details>
<summary><b>Architecture</b></summary>
<br>

The application is a Python host process serving a web-based frontend. The UI runs as HTML5 Canvas + Vanilla JS ES6 modules inside a Chromium `QWebEngineView`.

```
SuperUnitySpriteEditor/
├── backend/
│   ├── dev.py          # Desktop launcher: PyQt6 window, splash, socket lock, drag-and-drop bridge
│   ├── app.py          # FastAPI app: static files, file editing API, drop upload
│   ├── core.py         # Core API: sprite/meta loading, YAML save, session storage, GIF processing
│   └── web.py          # Web mode entry: Uvicorn launcher without Qt
│
├── frontend/
│   ├── index.html
│   ├── css/
│   └── js/
│       ├── main.js             # Bootstrap: env detection, module init sequence
│       ├── core/
│       │   ├── state.js        # Global state store (single source of truth)
│       │   ├── events.js       # Pub/sub event bus
│       │   ├── actions.js      # Island detection, trim, fit, geometry
│       │   ├── camera.js       # Pan/zoom transform
│       │   ├── geometry.js     # Hit testing, handle positions
│       │   ├── history.js      # Undo/redo stack
│       │   ├── i18n.js         # Localization
│       │   ├── logger.js       # Frontend error relay
│       │   ├── parser.js       # Unity YAML parser and serializer
│       │   └── tabs.js         # Tab lifecycle
│       ├── input/
│       │   ├── manager.js      # Input subsystem bootstrap
│       │   ├── mouse.js        # Canvas interactions
│       │   ├── keyboard.js     # Hotkey bindings
│       │   └── slicer.js       # Auto-slicer algorithms
│       ├── render/
│       │   ├── renderer.js     # Main canvas render loop
│       │   └── animator.js     # Animator panel
│       └── ui/
│           ├── manager.js      # UI subsystem bootstrap
│           ├── inspector.js    # Properties panel
│           ├── settings.js     # Settings panel
│           ├── toast.js        # Notifications
│           └── ui.js           # DOM utilities
│
├── data/
│   ├── icon.ico
│   ├── splash.png
│   ├── template.meta   # Default .meta template with {guid} placeholder
│   └── version.txt
│
├── SuperUnitySpriteEditor.spec
└── requirements.txt
```

### Dependency Flow

JS modules follow a unidirectional dependency graph with no circular imports:

```
state <- events <- core/* <- input/* <- render/* <- ui/* <- main
```

`state` and `events` have no dependencies. All other modules consume them without writing back.

### Desktop Bridge

`ChromeEngine` (PyQt6 subclass of `QWebEngineView`) intercepts OS drag-and-drop events and injects file paths into the JS runtime via `page().runJavaScript()`. A TCP socket on `127.0.0.1:47321` enforces single-instance behavior.

</details>

---

<details>
<summary><b>Quick Start</b></summary>
<br>

### Desktop App

Download `SuperUnitySpriteEditor.exe` from [Releases](https://github.com/ZetRayan/SuperUnitySpriteEditor/releases/latest) and run it.

Drag a `.png` or `.meta` file onto the window to open it. Changes are written back to the `.meta` file on disk.

---

### Run from Source

Requirements: Python 3.11, Windows

```bash
git clone https://github.com/ZetRayan/SuperUnitySpriteEditor.git
cd SuperUnitySpriteEditor

python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt

# Desktop mode
python backend/dev.py

# Web mode
python backend/web.py
```

---

### Build

```bash
venv\Scripts\pyinstaller.exe --noconfirm SuperUnitySpriteEditor.spec
```

Output: `dist/SuperUnitySpriteEditor/SuperUnitySpriteEditor.exe`

> `build/` contains intermediate PyInstaller artifacts and is not the runnable app.

</details>

---

<details>
<summary><b>Tech Stack</b></summary>
<br>

| Layer | Technology |
|---|---|
| Desktop shell | PyQt6 + QWebEngineView |
| Backend server | FastAPI + Uvicorn |
| Image processing | Pillow |
| Frontend | Vanilla JS ES6 Modules + HTML5 Canvas |
| YAML I/O | Custom parser |
| Build | PyInstaller |

</details>
