// ============================================================================
// --- frontend/js/ui/ui.js ---
//
// ROLE: Main View Orchestrator & Window Controller
//
// DESCRIPTION:
// Manages workspace tabs, the home screen, background file modification polling, 
// external editor launching, meta forging modals, web showcase mode adaptations, 
// and file drag-and-drop bridging.
//
// FUNCTIONS & EXPORTS:
// 1. toggleHome(show)
//    Toggles between the start screen and active editor workspace.
//
// 2. renderTabs()
//    Renders document tabs with dirty state indicators and close triggers.
//
// 3. startFileWatcher()
//    Polls file modification timestamps to trigger auto-reload on external edits.
//
// 4. setupUIListeners()
//    Subscribes to workspace update and zoom events.
//
// 5. setupFileActions()
//    Binds Open, Save, Refresh, Revert, and Demo load button interactions.
//
// 6. setupExternalEditor()
//    Binds external image editor execution and path picker actions.
//
// 7. setupDropdowns()
//    Initializes context dropdown menus and click-outside dismissal.
//
// 8. setupActionButtons()
//    Invokes file action, external editor, and dropdown binding routines.
//
// 9. setupHomeEvents()
//    Binds home screen open and session recovery triggers.
//
// 10. setupForgeEvents()
//     Binds Meta Forge modal controls to create new Unity metadata files.
//
// 11. applyWebModeUI()
//     Configures UI for web browser showcase mode.
//
// 12. setupDragAndDrop()
//     Handles Drag & Drop events for local file and image drops.
// ============================================================================

import { state } from '../core/state.js';
import { syncActiveTabToState, removeTab, loadTabIntoState } from '../core/tabs.js';
import { commitHistory } from '../core/history.js';
import { parseSpriteSheet, generateMetaYaml } from '../core/parser.js';
import { draw } from '../render/renderer.js';
import { updateInspectorUI } from './inspector.js';
import { checkSessionRecovery, renderHomeRecents, recoverSession } from '../io/session.js';
import { on, emit } from '../core/events.js';
import { saveGlobalSettings } from './settings.js';
import { t } from '../core/i18n.js';

let pendingForgeImgPath = "";
let currentWatchedFile = "";
let lastMtime = 0;
let watchTimer = null;

export function toggleHome(show) {
    const homeScreen = document.getElementById('home-screen');
    if (!homeScreen) return;
    
    homeScreen.style.display = show ? 'flex' : 'none';
    
    if (show) {
        document.body.classList.add('is-home');
        checkSessionRecovery();
        renderHomeRecents();
    } else {
        document.body.classList.remove('is-home');
    }
}

let lastTabsState = { count: 0, activeIndex: -1, lastUpdate: "" };

export function renderTabs() {
    const container = document.getElementById('tabs-bar');
    if (!container) return;

    const currentTabsNames = state.tabs.map(tab => tab.fileName + (tab.initialMetaText !== tab.currentMetaText ? '*' : '')).join('|');
    
    if (state.tabs.length === lastTabsState.count && 
        state.activeTabIndex === lastTabsState.activeIndex &&
        currentTabsNames === lastTabsState.lastUpdate) {
        return; 
    }
    
    lastTabsState = {
        count: state.tabs.length,
        activeIndex: state.activeTabIndex,
        lastUpdate: currentTabsNames
    };

    if (state.tabs.length > 0) container.classList.remove('hidden');
    else container.classList.add('hidden');

    container.innerHTML = '';
    state.tabs.forEach((tab, index) => {
        const tabEl = document.createElement('div');
        tabEl.className = 'tab' + (index === state.activeTabIndex ? ' active' : '');
        
        const label = document.createElement('span');
        label.textContent = tab.fileName + (tab.initialMetaText !== tab.currentMetaText ? '*' : '');
        tabEl.appendChild(label);

        tabEl.onclick = () => {
            if (state.activeTabIndex !== index) {
                emit('home:toggle', false);
                syncActiveTabToState();
                loadTabIntoState(index);
                emit('workspace:update');
            } else {
                emit('home:toggle', false);
            }
        };

        const closeBtn = document.createElement('span');
        closeBtn.className = 'tab-close';
        closeBtn.innerHTML = '&times;';
        closeBtn.onclick = (e) => {
            e.stopPropagation();
            removeTab(index);
            emit('workspace:update'); 
            if (state.tabs.length === 0) {
                emit('home:toggle', true);
            }
        };

        tabEl.appendChild(closeBtn);
        container.appendChild(tabEl);
    });
}

function startFileWatcher() {
    if (state.isWebMode) return;
    
    if (watchTimer) clearTimeout(watchTimer);
    
    const watchLoop = async () => {
        if (!currentWatchedFile) {
            watchTimer = setTimeout(watchLoop, 1000);
            return;
        }
        
        try {
            const basePath = window.location.pathname.replace(/\/$/, "");
            const resp = await fetch(`${basePath}/api/mtime?file=${encodeURIComponent(currentWatchedFile)}`);
            const res = await resp.json();

            if (res.mtime === 0) {
                emit('notification:show', { message: t.notify.fileNotFound, type: 'error' });
                
                const deadIndex = state.tabs.findIndex(tab => tab.filePath === currentWatchedFile);
                if (deadIndex !== -1) removeTab(deadIndex);
                
                currentWatchedFile = ""; 
                watchTimer = setTimeout(watchLoop, 1000);
                return;
            }
            
            if (res.mtime && lastMtime > 0 && res.mtime > lastMtime) {
                lastMtime = res.mtime;
                emit('file:request_load', { path: currentWatchedFile, isRefresh: true });
                emit('notification:show', { message: t.notify.imageUpdated, type: 'info' });
            } else if (res.mtime) {
                lastMtime = res.mtime; 
            }
        } catch(e) {}
        
        watchTimer = setTimeout(watchLoop, 1000);
    };
    
    watchTimer = setTimeout(watchLoop, 1000);
}

export function setupUIListeners() {
    on('workspace:update', () => {
        renderTabs();
        const uiCount = document.getElementById('ui-count');
        if (uiCount) uiCount.textContent = state.slices.length; 
        updateInspectorUI();
        draw();
        
        if (state.filePath !== currentWatchedFile) {
            currentWatchedFile = state.filePath;
            lastMtime = 0; 
        }
    });

    on('home:toggle', (show) => toggleHome(show));

    on('render:zoom_updated', (scale) => {
        const zoomLabel = document.getElementById('ui-zoom');
        if (zoomLabel) {
            zoomLabel.textContent = `${Math.round(scale * 100)}%`;
        }
    });

    startFileWatcher();
}

function setupFileActions() {
    const btnOpen = document.getElementById('btn-open');
    const btnSave = document.getElementById('btn-save');
    const btnRefresh = document.getElementById('btn-refresh');
    const btnRevert = document.getElementById('btn-revert');
    const webFileInput = document.getElementById('web-file-input');

    const btnDemoSpriteLoad = document.getElementById('btn-load-demo');
    btnDemoSpriteLoad?.addEventListener('click', async (e) => {
        e.preventDefault();

        try {
            emit('notification:show', { message: 'Loading demo...', type: 'info' });
            const imgRes = await fetch('./demoSprite/demoSprite.png');
            const metaRes = await fetch('./demoSprite/demoSprite.png.meta');

            if (!imgRes.ok) {
                throw new Error(`Картинка не найдена. Статус: ${imgRes.status}`);
            }

            const imgBlob = await imgRes.blob();
            const imgFile = new File([imgBlob], 'demoSprite.png', { type: 'image/png' });
            
            const filesToLoad = [imgFile];

            if (metaRes.ok) {
                const metaBlob = await metaRes.blob();
                const metaFile = new File([metaBlob], 'demoSprite.meta', { type: 'text/plain' });
                filesToLoad.push(metaFile);
            }
            emit('file:request_web_load', filesToLoad); 

        } catch (error) {
            console.error("Ошибка загрузки демо:", error);
            emit('notification:show', { message: 'Failed to load demo', type: 'error' });
        }
    });

    webFileInput?.addEventListener('change', (e) => {
        const files = Array.from(e.target.files);
        if (files.length) emit('file:request_web_load', files);
        e.target.value = ''; 
    });

    btnOpen?.addEventListener('click', async () => {
        if (state.isWebMode) {
            webFileInput?.click();
        } else {
            const resp = await fetch(window.location.pathname.replace(/\/$/, "") + "/api/dialog/open");
            const res = await resp.json();
            if (res.paths?.length) emit('file:request_multiple_load', res.paths);
        }
    });

    btnSave?.addEventListener('click', async () => {
        if (state.activeTabIndex < 0) return;
        
        try {
            const newMeta = generateMetaYaml(state.currentMetaText, state.slices);
            
            if (state.isWebMode) {
                const blob = new Blob([newMeta], { type: 'text/plain' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${state.currentFileName}.meta`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
                
                emit('notification:show', { message: t.notify.metaSaved, type: 'success' });
            } else {
                const resp = await fetch(window.location.pathname.replace(/\/$/, "") + "/api/save", {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ file_path: state.filePath, meta_content: newMeta })
                });
                const res = await resp.json();
                if (res.error) throw new Error(res.error);
                emit('notification:show', { message: t.notify.metaSaved, type: 'success' });
            }

            state.currentMetaText = newMeta;
            state.tabs[state.activeTabIndex].currentMetaText = newMeta;
            renderTabs();
        } catch (e) {
            emit('notification:show', { message: `${t.notify.saveError}${e.message}`, type: 'error' });
        }
    });

    btnRefresh?.addEventListener('click', () => {
        if (state.filePath) emit('file:request_load', { path: state.filePath, isRefresh: true });
    });

    btnRevert?.addEventListener('click', () => {
        if (state.activeTabIndex < 0 || !state.initialMetaText) return;
        state.slices = parseSpriteSheet(state.initialMetaText);
        state.currentMetaText = state.initialMetaText;
        state.selectedSlices = [];
        state.animFrames = [];
        state.animIsPlaying = false;        
        commitHistory(); 
        emit('workspace:update');
        emit('notification:show', { message: t.notify.reverted, type: 'info' });
    });
}

function setupExternalEditor() {
    const btnEditMain = document.getElementById('btn-edit-main');
    const editDropdown = document.getElementById('edit-dropdown');
    const btnBrowseEditor = document.getElementById('btn-browse-editor');
    const btnClearEditor = document.getElementById('btn-clear-editor');
    const btnOpenWith = document.getElementById('btn-open-with');
    const editorPathLabel = document.getElementById('editor-path-label');

    const updateEditorLabel = () => {
        if (editorPathLabel) {
            editorPathLabel.textContent = state.editorPath ? state.editorPath.split(/[\\/]/).pop() : t.ui.lblOsDefault;
            editorPathLabel.title = state.editorPath || t.ui.lblSysDefault;
        }
    };
    updateEditorLabel();

    const requestEdit = async (openWith = false) => {
        if (!state.filePath) return;
        try {
            const basePath = window.location.pathname.replace(/\/$/, "");
            let url = `${basePath}/api/edit?file=${encodeURIComponent(state.filePath)}&open_with=${openWith}`;
            if (state.editorPath && !openWith) url += `&editor=${encodeURIComponent(state.editorPath)}`;
            
            const resp = await fetch(url);
            const res = await resp.json();
            if (res.error) throw new Error(res.error);
            emit('notification:show', { message: openWith ? t.notify.sysDialog : t.notify.editorOpened, type: 'info' });
        } catch (e) {
            emit('notification:show', { message: `${t.notify.editorError}${e.message}`, type: 'error' });
        }
    };

    btnEditMain?.addEventListener('click', () => requestEdit(false));
    btnOpenWith?.addEventListener('click', () => {
        requestEdit(true);
        editDropdown?.classList.add('hidden');
    });

    btnBrowseEditor?.addEventListener('click', async () => {
        const resp = await fetch(window.location.pathname.replace(/\/$/, "") + "/api/dialog/select_editor");
        const res = await resp.json();
        if (res.path) {
            state.editorPath = res.path;
            saveGlobalSettings();
            updateEditorLabel();
            emit('notification:show', { message: t.notify.editorSaved, type: 'success' });
        }
    });

    btnClearEditor?.addEventListener('click', () => {
        state.editorPath = '';
        saveGlobalSettings();
        updateEditorLabel();
        emit('notification:show', { message: t.notify.editorReset, type: 'info' });
    });
}

function setupDropdowns() {
    const btnEditMain = document.getElementById('btn-edit-main');
    const editDropdown = document.getElementById('edit-dropdown');

    btnEditMain?.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        editDropdown?.classList.toggle('hidden');
    });

    document.addEventListener('mousedown', (e) => {
        if (editDropdown && !editDropdown.contains(e.target) && !btnEditMain.contains(e.target)) {
            editDropdown.classList.add('hidden');
        }
    });
}

export function setupActionButtons() {
    setupFileActions();
    setupExternalEditor();
    setupDropdowns();
}

export function setupHomeEvents() {
    const webFileInput = document.getElementById('web-file-input');

    document.getElementById('btn-home')?.addEventListener('click', () => emit('home:toggle', true));
    document.getElementById('btn-home-recover')?.addEventListener('click', recoverSession);
    
    document.getElementById('btn-home-open')?.addEventListener('click', async () => {
        if (state.isWebMode) {
            webFileInput?.click();
        } else {
            const resp = await fetch(window.location.pathname.replace(/\/$/, "") + "/api/dialog/open");
            const res = await resp.json();
            if (res.paths?.length) emit('file:request_multiple_load', res.paths);
        }
    });
}

export function setupForgeEvents() {
    const btnForge = document.getElementById('btn-home-forge');
    const modal = document.getElementById('forge-modal');
    const btnForgeDo = document.getElementById('btn-forge-do');
    const btnForgeCancel = document.getElementById('btn-forge-cancel');
    const inputPath = document.getElementById('forge-img-path');
    const forgeError = document.getElementById('forge-error');

    btnForge?.addEventListener('click', async () => {
        const resp = await fetch(window.location.pathname.replace(/\/$/, "") + "/api/dialog/open");
        const res = await resp.json();
        if (res.paths?.length) {
            pendingForgeImgPath = res.paths[0];
            inputPath.value = pendingForgeImgPath;
            forgeError.textContent = "";
            modal.style.display = 'flex';
        }
    });

    btnForgeCancel?.addEventListener('click', () => {
        modal.style.display = 'none';
        pendingForgeImgPath = "";
    });

    btnForgeDo?.addEventListener('click', async () => {
        if (!pendingForgeImgPath) return;
        btnForgeDo.disabled = true;
        forgeError.textContent = t.notify.forging;
        
        try {
            const resp = await fetch(window.location.pathname.replace(/\/$/, "") + "/api/forge_meta", {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({ img_path: pendingForgeImgPath })
            });
            const res = await resp.json();
            if (res.error) throw new Error(res.error);
            
            modal.style.display = 'none';
            emit('notification:show', { message: t.notify.forgeSuccess, type: 'success' });
            emit('file:request_load', { path: pendingForgeImgPath });
        } catch (e) {
            forgeError.textContent = e.message;
        } finally {
            btnForgeDo.disabled = false;
        }
    });
}

export function applyWebModeUI() {
    if (!state.isWebMode) return;

    document.querySelectorAll('.os-only').forEach(el => {
        if (el.tagName === 'BUTTON' || el.tagName === 'INPUT') {
            el.disabled = true;
            el.setAttribute('data-t-title', 'ui.tips.webDisabled');
        } else {
            el.style.opacity = '0.5';
            el.style.pointerEvents = 'none';
            el.setAttribute('data-t-title', 'ui.tips.webDisabled');
        }
    });
    document.querySelectorAll('.os-only-h').forEach(el => {
        el.style.display = 'none';
    });
    document.querySelectorAll('.web-only').forEach(el => {
        el.classList.remove('web-only');
    });
    
    const promoBlock = document.getElementById('web-promo-block');
    if (promoBlock) promoBlock.classList.remove('hidden');

    const btnOpen = document.getElementById('btn-open');
    if (btnOpen) {
        btnOpen.setAttribute('data-t', 'ui.btnLoad');
        btnOpen.setAttribute('data-t-title', 'ui.tips.load');
    }

    const btnHomeOpen = document.getElementById('btn-home-open');
    if (btnHomeOpen) {
        btnHomeOpen.setAttribute('data-t', 'ui.homeLoadSprites');
        btnHomeOpen.setAttribute('data-t-title', 'ui.tips.load');
    }

    const webFileInput = document.getElementById('web-file-input');
    if (webFileInput) {
        let acceptAttr = webFileInput.getAttribute('accept');
        if (acceptAttr) {
            acceptAttr = acceptAttr.replace(/,\s*\.gif/i, '').replace(/\.gif\s*,?/i, '');
            webFileInput.setAttribute('accept', acceptAttr);
        }
    }
}

export function setupDragAndDrop() {
    const dropZone = document.getElementById('drop-zone');

    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        window.addEventListener(eventName, (e) => {
            e.preventDefault();
            e.stopPropagation();
        }, false);
    });

    ['dragenter', 'dragover'].forEach(eventName => {
        window.addEventListener(eventName, () => {
            dropZone?.classList.remove('hidden');
        }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        window.addEventListener(eventName, (e) => {
            if (eventName === 'dragleave' && e.relatedTarget) return; 
            dropZone?.classList.add('hidden');
        }, false);
    });

    window.addEventListener('drop', async (e) => {
        const files = Array.from(e.dataTransfer.files);
        if (files.length === 0) return;

        if (!state.isWebMode) {
            emit('notification:show', { message: 'Transferring dropped files...', type: 'info' });
            
            const formData = new FormData();
            files.forEach(f => formData.append('files', f));

            try {
                const response = await fetch('/api/drop_upload', {
                    method: 'POST',
                    body: formData
                });
                const result = await response.json();

                if (result.paths && result.paths.length > 0) {
                    emit('file:request_multiple_load', result.paths);
                }
            } catch (err) {
                console.error("Drop bridge error:", err);
                emit('notification:show', { message: 'Failed to process dropped files', type: 'error' });
            }
            return;
        }

        const validFiles = files.filter(f => !f.name.toLowerCase().endsWith('.gif'));
        if (validFiles.length > 0) {
            emit('file:request_web_load', validFiles);
        } else {
            emit('notification:show', { message: 'GIF format is disabled in Web Mode', type: 'error' });
        }
    }, false);
}