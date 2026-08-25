// ============================================================================
// --- frontend/js/input/keyboard.js ---
//
// ROLE: Global Keyboard Input Manager
//
// DESCRIPTION:
// Handles application hotkeys and global keyboard events: file saving, select all, 
// undo/redo, slice deletion, pan tool modifier, and grid/border snapping modifiers.
//
// FUNCTIONS & EXPORTS:
// 1. setupKeyboardEvents()
//    Binds global window keydown/keyup listeners with input field safeguards.
// ============================================================================

import { state } from '../core/state.js';
import { syncActiveTabToState } from '../core/tabs.js';
import { commitHistory, undoState, redoState } from '../core/history.js';
import { deleteSelectedSlices } from '../core/actions.js';
import { emit } from '../core/events.js';

export function setupKeyboardEvents() {
    window.addEventListener('keydown', (e) => {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable) {
            return;
        }

        const isMod = e.ctrlKey || e.metaKey;

        if (isMod && e.code === 'KeyS') {
            e.preventDefault();
            const btnSave = document.getElementById('btn-save');
            if (btnSave) {
                btnSave.click();
            } else {
                console.warn('Save button not found in DOM.');
            }
            return;
        }

        if (isMod && e.code === 'F5') {
            e.preventDefault();
            syncActiveTabToState(); 
            
            const backup = {
                tabs: state.tabs.map(t => ({
                    fileName: t.fileName,
                    filePath: t.filePath,
                    initialMetaText: t.initialMetaText,
                    currentMetaText: t.currentMetaText,
                    slices: t.slices,
                    translateX: t.translateX,
                    translateY: t.translateY,
                    scale: t.scale
                })),
                activeTabIndex: state.activeTabIndex
            };
            sessionStorage.setItem('dev_reload_backup', JSON.stringify(backup));
            window.location.href = window.location.pathname + '?bust=' + Date.now();
            return;
        }

        if (isMod && (e.code === 'KeyA' || e.key === 'a' || e.key === 'A')) {
            e.preventDefault();
            if (state.slices.length > 0) {
                const sortedByTop = [...state.slices].sort((a, b) => (b.y + b.h) - (a.y + a.h));
                
                const rows = [];
                let currentRow = [];
                let rowBottom = -Infinity;

                for (const s of sortedByTop) {
                    const sTop = s.y + s.h;
                    const sBottom = s.y;

                    if (currentRow.length === 0) {
                        currentRow.push(s);
                        rowBottom = sBottom;
                    } else {
                        if (sTop > rowBottom) {
                            currentRow.push(s);
                            rowBottom = Math.min(rowBottom, sBottom);
                        } else {
                            rows.push(currentRow);
                            currentRow = [s];
                            rowBottom = sBottom;
                        }
                    }
                }
                if (currentRow.length > 0) rows.push(currentRow);

                state.selectedSlices = rows.map(row => row.sort((a, b) => a.x - b.x)).flat();
                
                emit('workspace:update');
            }
            return;
        }

        if (e.code === 'Space') {
            e.preventDefault();
            if (!state.isSpacePressed) {
                state.isSpacePressed = true;
                const canvas = document.getElementById('main-canvas');
                if (canvas) canvas.style.cursor = 'grab';
            }
            return;
        }

        if (e.key === 'Control' || e.key === 'Meta') {
            if (!state.isCtrlPressed) {
                state.isCtrlPressed = true;
                emit('workspace:update');
            }
            return;
        }

        if (isMod && (e.code === 'KeyZ' || e.key === 'z' || e.key === 'Z')) {
            e.preventDefault();
            let changed = e.shiftKey ? redoState() : undoState();
            if (changed) {
                emit('workspace:update');
            }
            return;
        }

        const isDelete = e.key === 'Delete' || e.key === 'Backspace' || e.code === 'Delete' || e.code === 'Backspace';
        if (isDelete) {
            e.preventDefault();
            deleteSelectedSlices();
            return;
        }
    });

    window.addEventListener('keyup', (e) => {
        if (e.code === 'Space') {
            state.isSpacePressed = false;
            const canvas = document.getElementById('main-canvas');
            if (canvas) canvas.style.cursor = state.isCtrlPressed ? 'default' : (state.allowSliceCreation ? 'crosshair' : 'default');
            return;
        }

        if (e.key === 'Control' || e.key === 'Meta') {
            state.isCtrlPressed = false;
            if (state.isDraggingBorder) {
                state.isDraggingBorder = false;
                if (state.isActionMutated) {
                    commitHistory();
                    state.isActionMutated = false;
                }
            }
            emit('workspace:update');
        }
    });
}