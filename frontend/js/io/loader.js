// ============================================================================
// --- frontend/js/io/loader.js ---
//
// ROLE: Sprite & Metadata File Ingestion Engine
//
// DESCRIPTION:
// Loads image assets and Unity .meta files from the backend API or local browser files.
// Handles animated GIF extraction with dimension calculation, auto-fit camera bounds, 
// and workspace tab generation.
//
// FUNCTIONS & EXPORTS:
// 1. setupLoaderListeners()
//    Binds file load and multi-load event bus topics and window drop hooks.
//
// 2. handleGifImport(path, basePath, errorBox)
//    Coordinates GIF frame analysis, unpack requests, and auto-slice generation.
//
// 3. loadFilesFromBrowser(fileList)
//    Imports drag-and-dropped local file objects in Web Mode.
//
// 4. loadFileFromBackend(path, isRefresh, autoSlices)
//    Fetches sprite base64 payload and .meta YAML from the backend server.
//
// 5. loadMultipleFiles(paths)
//    Sequentially imports an array of file paths into distinct tabs.
// ============================================================================

import { state } from '../core/state.js';
import { saveSettings } from '../io/storage.js';
import { syncActiveTabToState, removeTab, createTab, loadTabIntoState } from '../core/tabs.js';
import { commitHistory, undoState, redoState } from '../core/history.js';
import { parseSpriteSheet } from '../core/parser.js';
import { emit, on } from '../core/events.js';
import { t } from '../core/i18n.js';
import { calculateAutoFit } from '../core/camera.js';

export function setupLoaderListeners() {
    on('file:request_load', (data) => {
        loadFileFromBackend(data.path, data.isRefresh || false);
    });

    on('file:request_multiple_load', (paths) => {
        loadMultipleFiles(paths);
    });

    on('file:request_web_load', (files) => {
        loadFilesFromBrowser(files);
    });

    window.loadMultipleFiles = (paths) => {
        emit('file:request_multiple_load', paths);
    };
}

async function handleGifImport(path, basePath, errorBox) {
    try {
        const analyzeResp = await fetch(`${basePath}/api/gif/analyze`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({path})
        });
        const analyzeRes = await analyzeResp.json();
        if (analyzeRes.error) throw new Error(analyzeRes.error);
        
        if (analyzeRes.frames === 1) {
            const unpackResp = await fetch(`${basePath}/api/gif/unpack`, {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({path, limit: 1, direction: 'horizontal'})
            });
            const unpackRes = await unpackResp.json();
            if (unpackRes.error) throw new Error(unpackRes.error);
            
            const baseName = path.split(/[\\/]/).pop().replace(/\.[^/.]+$/, "");
            const singleSlice = [{
                name: `${baseName}_0`,
                x: 0, y: 0, w: analyzeRes.width, h: analyzeRes.height,
                border: { l: 0, b: 0, r: 0, t: 0 }, pivot: { x: 0.5, y: 0.5 }
            }];
            
            return loadFileFromBackend(unpackRes.new_path, false, singleSlice);
        } else {
            return new Promise((resolve) => {
                const modal = document.getElementById('gif-modal');
                const sub = document.getElementById('gif-modal-sub');
                const dirSelect = document.getElementById('gif-dir');
                const limitLabel = document.getElementById('gif-limit-label');
                const limitInput = document.getElementById('gif-limit');
                const btnCancel = document.getElementById('btn-gif-cancel');
                const btnUnpack = document.getElementById('btn-gif-unpack');
                
                sub.textContent = `Found ${analyzeRes.frames} frames. Size: ${analyzeRes.width}x${analyzeRes.height}`;
                limitInput.value = Math.ceil(Math.sqrt(analyzeRes.frames)); 
                
                const updateLabel = () => {
                    limitLabel.textContent = dirSelect.value === 'horizontal' ? 'Columns:' : 'Rows:';
                };
                dirSelect.onchange = updateLabel;
                updateLabel();
                
                modal.classList.remove('hidden');
                
                const cleanup = () => {
                    modal.classList.add('hidden');
                    btnCancel.onclick = null;
                    btnUnpack.onclick = null;
                };
                
                btnCancel.onclick = () => {
                    cleanup();
                    resolve(); 
                };
                
                btnUnpack.onclick = async () => {
                    btnUnpack.disabled = true;
                    try {
                        const limit = parseInt(limitInput.value) || 1;
                        const direction = dirSelect.value;
                        
                        const frames = analyzeRes.frames;
                        const frameW = analyzeRes.width;
                        const frameH = analyzeRes.height;
                        let cols, rows;
                        
                        if (direction === 'horizontal') {
                            cols = limit;
                            rows = Math.ceil(frames / cols);
                        } else {
                            rows = limit;
                            cols = Math.ceil(frames / rows);
                        }
                        
                        const totalH = rows * frameH;
                        const generatedSlices = [];
                        const baseName = path.split(/[\\/]/).pop().replace(/\.[^/.]+$/, "");
                        
                        for (let i = 0; i < frames; i++) {
                            let col = direction === 'horizontal' ? i % cols : Math.floor(i / rows);
                            let row = direction === 'horizontal' ? Math.floor(i / cols) : i % rows;
                            
                            generatedSlices.push({
                                name: `${baseName}_${i}`,
                                x: col * frameW,
                                y: totalH - (row * frameH) - frameH,
                                w: frameW,
                                h: frameH,
                                border: { l: 0, b: 0, r: 0, t: 0 },
                                pivot: { x: 0.5, y: 0.5 }
                            });
                        }

                        const unpackResp = await fetch(`${basePath}/api/gif/unpack`, {
                            method: 'POST',
                            headers: {'Content-Type': 'application/json'},
                            body: JSON.stringify({ path, limit, direction })
                        });
                        const unpackRes = await unpackResp.json();
                        if (unpackRes.error) throw new Error(unpackRes.error);
                        
                        cleanup();
                        resolve(loadFileFromBackend(unpackRes.new_path, false, generatedSlices));
                    } catch(e) {
                        if (errorBox) {
                            errorBox.textContent = `Build error: ${e.message}`;
                            errorBox.style.display = 'block';
                            setTimeout(() => { errorBox.style.display = 'none'; }, 4000);
                        }
                    } finally {
                        btnUnpack.disabled = false;
                    }
                };
            });
        }
    } catch(e) {
        if (errorBox) {
            errorBox.textContent = `GIF error: ${e.message}`;
            errorBox.style.display = 'block';
            setTimeout(() => { errorBox.style.display = 'none'; }, 4000);
        }
    }
}

export async function loadFilesFromBrowser(fileList) {
    const errorBox = document.getElementById('error-msg');
    const loader = document.getElementById('second-loader-overlay');
    
    if (errorBox) errorBox.style.display = 'none';

    try {
        const groups = {};
        for (const file of fileList) {
            const ext = file.name.split('.').pop().toLowerCase();
            const baseName = file.name.substring(0, file.name.lastIndexOf('.'));
            
            if (!groups[baseName]) groups[baseName] = {};
            
            if (ext === 'meta') {
                groups[baseName].meta = file;
            } else if (['png', 'jpg', 'jpeg', 'tga', 'bmp'].includes(ext)) {
                groups[baseName].img = file;
            }
        }

        for (const [baseName, group] of Object.entries(groups)) {
            if (!group.img) continue;

            let metaContent = "";
            if (group.meta) {
                metaContent = await group.meta.text();
            } else {
                const uuid = 'xxxxxxxxxxxx4xxxyxxxxxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
                    var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
                    return v.toString(16);
                });
                metaContent = `fileFormatVersion: 2\nguid: ${uuid}\nTextureImporter:\n  spriteMode: 2\n  spritePixelsToUnits: 100\n  spriteSheet:\n    sprites: []\n`;
            }

            const imgUrl = URL.createObjectURL(group.img);
            
            await new Promise((resolve) => {
                const img = new Image();
                img.onload = () => {
                    emit('home:toggle', false);

                    const initialSlices = parseSpriteSheet(metaContent);
                    const viewport = document.getElementById('viewport');
                    
                    let defaultX = 0, defaultY = 0, defaultScale = 1;
                    if (viewport && img) {
                        const fit = calculateAutoFit(viewport, img.width, img.height);
                        defaultX = fit.x;
                        defaultY = fit.y;
                        defaultScale = fit.scale;
                    }
                    
                    const fakePath = `web_fs:///${group.img.name}`;
                    
                    createTab(group.img.name, fakePath, img, metaContent, initialSlices, defaultX, defaultY, defaultScale);
                    
                    emit('file:opened', fakePath);
                    emit('workspace:update');
                    resolve();
                };
                
                img.onerror = () => {
                    emit('notification:show', { message: `Image load error: ${group.img.name}`, type: 'error' });
                    resolve();
                };
                
                img.src = imgUrl;
            });
        }
        
    } catch (e) {
        if (errorBox) {
            errorBox.textContent = `Error: ${e.message}`;
            errorBox.style.display = 'block';
            setTimeout(() => { errorBox.style.display = 'none'; }, 4000);
        }
    } finally {
        if (loader) loader.classList.add('hidden');
    }
}

export async function loadFileFromBackend(path, isRefresh = false, autoSlices = null) {
    const errorBox = document.getElementById('error-msg');
    const viewport = document.getElementById('viewport');
    const basePath = window.location.pathname.replace(/\/$/, "");
    const loader = document.getElementById('second-loader-overlay'); 
    
    if (path.toLowerCase().endsWith('.gif') && !isRefresh) {
        return handleGifImport(path, basePath, errorBox);
    }

    const existingTabIndex = state.tabs.findIndex(t => t.filePath === path);
    if (existingTabIndex !== -1 && !isRefresh) {
        if (state.activeTabIndex !== existingTabIndex) {
            syncActiveTabToState();
            loadTabIntoState(existingTabIndex);
            emit('workspace:update');
        }
        emit('home:toggle', false);
        return;
    }

    if (errorBox) {
        errorBox.textContent = "Loading...";
        errorBox.style.display = 'none';
    }

    if (loader && state.isWebMode) loader.classList.remove('hidden'); 

    try {
        const resp = await fetch(`${basePath}/api/load?file=${encodeURIComponent(path)}`);
        const res = await resp.json();
        
        if (res.error) {
            emit('notification:show', { message: t.notify.fileNotFound, type: 'error' });
            if (isRefresh && state.activeTabIndex !== -1) {
                removeTab(state.activeTabIndex);
            }
            throw new Error(res.error);
        }

        const img = new Image();
        
        img.onload = async () => {
            if (errorBox) errorBox.style.display = 'none';
            
            try {
                emit('home:toggle', false); 

                if (isRefresh) {
                    state.currentMetaText = res.meta_content;
                    state.imgObj = img;
                    state.imgW = img.width;
                    state.imgH = img.height;
                    state.slices = autoSlices || parseSpriteSheet(res.meta_content);
                    state.selectedSlices = [];
                    
                    commitHistory();
                } else {
                    const initialSlices = autoSlices || parseSpriteSheet(res.meta_content);
                    
                    let defaultX = 0, defaultY = 0, defaultScale = 1;
                    if (viewport && img) {
                        const fit = calculateAutoFit(viewport, img.width, img.height);
                        defaultX = fit.x;
                        defaultY = fit.y;
                        defaultScale = fit.scale;
                    }
                    
                    createTab(res.sprite_name, res.file_path, img, res.meta_content, initialSlices, defaultX, defaultY, defaultScale);
                    
                    emit('file:opened', res.file_path);
                }
                
                emit('workspace:update');
            } finally {
                if (loader) loader.classList.add('hidden');
            }
        };

        img.onerror = () => {
            if (loader) loader.classList.add('hidden'); 
            emit('notification:show', { message: t.notify.fileNotFound, type: 'error' });
            if (isRefresh && state.activeTabIndex !== -1) {
                removeTab(state.activeTabIndex);
            }
        };

        img.src = res.img_src;
    } catch (e) {
        if (loader) loader.classList.add('hidden'); 
        if (errorBox) {
            errorBox.textContent = `Error: ${e.message}`;
            errorBox.style.display = 'block';
            setTimeout(() => { errorBox.style.display = 'none'; }, 4000);
        }
    }
}

export async function loadMultipleFiles(paths) {
    for (const p of paths) {
        await loadFileFromBackend(p);
    }
}