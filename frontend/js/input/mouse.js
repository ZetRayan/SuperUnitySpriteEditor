// ============================================================================
// --- frontend/js/input/mouse.js ---
//
// ROLE: Workspace Mouse & Pointer Interaction Controller
//
// DESCRIPTION:
// Handles complex pointer interactions on the canvas: camera panning, multi-selection, 
// slice dragging and resizing, nine-slice border dragging, and pivot positioning with 
// delta preservation and grid snapping.
//
// FUNCTIONS & EXPORTS:
// 1. updateCursor(localCoords)
//    Dynamically updates mouse cursor icon based on hover collisions.
//
// 2. endCurrentAction()
//    Terminates active drag operations, commits undo history, and resets interaction flags.
//
// 3. setupMouseEvents()
//    Binds canvas mousedown, mousemove, mouseup, mouseleave, and wheel event listeners.
// ============================================================================

import { state } from '../core/state.js';
import { saveSettings } from '../io/storage.js';
import { commitHistory } from '../core/history.js';
import { panCamera, screenToLocal, zoomCamera } from '../core/camera.js';
import { getSliceUnderMouse, getResizeZone, getPivotUnderMouse, getBorderUnderMouse } from '../core/geometry.js';
import { startSliceCreation, updateCreation, updateBorderDrag, updatePivotDrag, updateSliceDrag } from '../core/actions.js';
import { emit } from '../core/events.js';

let canvas = null;

function updateCursor(localCoords) {
    if (!canvas) return;
    
    let cursor = state.isSpacePressed ? 'grab' : (state.allowSliceCreation ? 'crosshair' : 'default');
    let foundHover = null;
    let foundPivot = null;
    let foundHandle = null;

    if (!state.isSpacePressed && state.selectedSlices.length > 0) {
        let isPivot = false;
        let borderZone = null;
        let resizeZone = null;

        if (!state.isCtrlPressed && state.lockPivots == false) {
            for (let s of state.selectedSlices) {
                if (getPivotUnderMouse(s, localCoords.x, localCoords.y, state.scale, state.imgH)) {
                    isPivot = true;
                    foundPivot = s;
                    foundHandle = 'pivot';
                    cursor = 'pointer'; 
                    break;
                }
            }
        }

        if (!isPivot && !state.lockBorders) {
            for (let s of state.selectedSlices) {
                borderZone = getBorderUnderMouse(s, localCoords.x, localCoords.y, state.scale, state.imgH, state.isCtrlPressed);
                if (borderZone) break;
            }
            if (borderZone === 'l' || borderZone === 'r') {
                cursor = 'ew-resize';
                foundHandle = 'border';
            } else if (borderZone === 't' || borderZone === 'b') {
                cursor = 'ns-resize';
                foundHandle = 'border';
            }
        }

        if (!isPivot && !borderZone && !state.lockRects) {
            for (let s of state.selectedSlices) {
                let rz = getResizeZone(s, localCoords.x, localCoords.y, state.scale, state.imgH);
                if (rz) {
                    const isEdge = ['n-resize', 's-resize', 'w-resize', 'e-resize'].includes(rz);
                    if (state.isCtrlPressed && isEdge) rz = null; 
                }
                if (rz) {
                    resizeZone = rz;
                    foundHandle = 'resize';
                    break;
                }
            }
            if (resizeZone) cursor = resizeZone;
        }
    }

    if (cursor === 'crosshair' || cursor === 'default') {
        foundHover = getSliceUnderMouse(localCoords.x, localCoords.y);
        if (foundHover && !state.isCtrlPressed && !state.isSpacePressed) cursor = 'pointer';
    }

    let needsUpdate = false;
    
    if (foundHover !== state.hoveredSlice) {
        state.hoveredSlice = foundHover;
        needsUpdate = true;
    }
    if (foundPivot !== state.hoveredPivot) {
        state.hoveredPivot = foundPivot;
        needsUpdate = true;
    }
    if (foundHandle !== state.hoveredHandle) {
        state.hoveredHandle = foundHandle;
        needsUpdate = true;
    }

    if (canvas.style.cursor !== cursor) {
        canvas.style.cursor = cursor;
    }

    if (needsUpdate) {
        emit('workspace:update');
    }
}

function endCurrentAction() {
    if (!canvas) return;

    let needsUpdate = false;

    if (state.isPendingSliceCreation) {
        state.isPendingSliceCreation = false;
    }

    if (state.isCreatingSlice) {
        state.isCreatingSlice = false;
        if (state.selectedSlices.length > 0) {
            const s = state.selectedSlices[0];
            if (Math.abs(s.w) < 3 || Math.abs(s.h) < 3) {
                state.slices = state.slices.filter(slice => slice !== s);
                state.selectedSlices = [];
                state.isActionMutated = false; 
                needsUpdate = true;
            }
        }
    }

    if (state.isActionMutated) {
        commitHistory();
        state.isActionMutated = false;
        needsUpdate = true;
    }

    if (state.isDraggingPivot || state.isDraggingSlice || state.isDraggingBorder || state.isDragging) {
        needsUpdate = true;
    }

    state.isDraggingPivot = false;
    state.isDraggingSlice = false;
    state.isDraggingBorder = false;
    state.dragCache = [];

    if (state.isDragging) {
        state.isDragging = false;
        saveSettings();
        needsUpdate = true;
    }
    
    let defaultCursor = state.hoveredSlice && !state.isCtrlPressed ? 'pointer' : (state.isCtrlPressed ? 'default' : (state.allowSliceCreation ? 'crosshair' : 'default'));
    if (canvas.style.cursor !== defaultCursor) {
        canvas.style.cursor = defaultCursor;
    }

    if (needsUpdate) {
        emit('workspace:update');
    }
}

export function setupMouseEvents() {
    canvas = document.getElementById('main-canvas');
    if (!canvas) return;

    window.addEventListener('resize', () => emit('workspace:update'));
    canvas.addEventListener('contextmenu', e => e.preventDefault());

    canvas.addEventListener('mousedown', (e) => {
        if (document.activeElement && document.activeElement.tagName === 'INPUT') {
            document.activeElement.blur();
        }

        if (e.button === 1 || e.button === 2 || (e.button === 0 && (state.isSpacePressed || e.altKey))) {
            e.preventDefault();
            state.isDragging = true;
            state.startX = e.clientX - state.translateX;
            state.startY = e.clientY - state.translateY;
            canvas.style.cursor = 'grabbing';
            return;
        }

        if (e.button !== 0) return; 
        
        const rect = canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        const localCoords = screenToLocal(mouseX, mouseY);

        const clickedSlice = getSliceUnderMouse(localCoords.x, localCoords.y);

        if (e.shiftKey) {
            if (clickedSlice) {
                if (state.selectedSlices.includes(clickedSlice)) {
                    state.selectedSlices = state.selectedSlices.filter(s => s !== clickedSlice);
                } else {
                    state.selectedSlices.push(clickedSlice);
                }
                commitHistory();
                emit('workspace:update');
            }
            return;
        }

        let clickedPivotSlice = null;
        let clickedBorderZone = null;
        let clickedResizeZone = null;

        if (!state.isCtrlPressed && state.lockPivots == false) {
            for (let s of state.selectedSlices) {
                if (getPivotUnderMouse(s, localCoords.x, localCoords.y, state.scale, state.imgH)) {
                    clickedPivotSlice = s;
                    break;
                }
            }
        }

        if (!clickedPivotSlice) {
            for (let s of state.selectedSlices) {
                clickedBorderZone = getBorderUnderMouse(s, localCoords.x, localCoords.y, state.scale, state.imgH, state.isCtrlPressed);
                if (clickedBorderZone) {
                    state.dragTargetSlice = s; 
                    break;
                }
            }
        }

        if (!clickedPivotSlice && !clickedBorderZone) {
            for (let s of state.selectedSlices) {
                let rz = getResizeZone(s, localCoords.x, localCoords.y, state.scale, state.imgH);
                if (rz) {
                    const isEdge = ['n-resize', 's-resize', 'w-resize', 'e-resize'].includes(rz);
                    if (state.isCtrlPressed && isEdge) rz = null; 
                }
                if (rz) {
                    clickedResizeZone = rz;
                    break;
                }
            }
        }

        if (clickedPivotSlice && state.lockPivots == false) {
            commitHistory();
            state.isDraggingPivot = true;
            state.dragTargetSlice = clickedPivotSlice; 
            state.dragStartX = localCoords.x;
            state.dragStartY = localCoords.y;
            state.dragCache = state.selectedSlices.map(s => ({
                slice: s,
                startPx: s.pivot.x,
                startPy: s.pivot.y,
                startAbsX: s.x + s.w * s.pivot.x,
                startAbsY: s.y + s.h * s.pivot.y
            }));
            return;
        }

        if (clickedBorderZone) {
            commitHistory(); 
            state.isDraggingBorder = true;
            state.dragAction = clickedBorderZone;
            
            const b = state.dragTargetSlice.border || { l: 0, r: 0, t: 0, b: 0 };
            
            state.dragStartX = localCoords.x;
            state.dragStartY = localCoords.y;
            state.dragCache = [{ 
                slice: state.dragTargetSlice,
                startL: b.l,
                startR: b.r,
                startT: b.t,
                startB: b.b
            }]; 
            return;
        }

        if (clickedResizeZone) {
            commitHistory(); 
            state.isDraggingSlice = true;
            state.dragAction = clickedResizeZone;
            
            state.dragStartX = localCoords.x;
            state.dragStartY = localCoords.y;
            state.dragCache = state.selectedSlices.map(sl => ({
                slice: sl, startX: sl.x, startY: sl.y, startW: sl.w, startH: sl.h,
                startPx: sl.x + sl.w * sl.pivot.x, startPy: sl.y + sl.h * sl.pivot.y
            }));
            return;
        }

        if (clickedSlice && !state.isCtrlPressed) {
            if (!state.selectedSlices.includes(clickedSlice)) {
                state.selectedSlices = [clickedSlice];
            }
            if (!state.lockRects){
                state.isDraggingSlice = true;
                state.dragAction = 'move';
                
                state.dragStartX = localCoords.x;
                state.dragStartY = localCoords.y;
                state.dragCache = state.selectedSlices.map(s => ({
                    slice: s, startX: s.x, startY: s.y, startW: s.w, startH: s.h,
                    startPx: s.x + s.w * s.pivot.x, startPy: s.y + s.h * s.pivot.y
                }));
            }
            commitHistory();
            emit('workspace:update');
            return; 
        }
        
        if (state.allowSliceCreation) {
            if (state.selectedSlices.length > 0) {
                state.selectedSlices = [];
                commitHistory();
                emit('workspace:update');
            }

            state.isPendingSliceCreation = true;
            state.createStartClientX = e.clientX;
            state.createStartClientY = e.clientY;
            state.createStartLocalX = localCoords.x;
            state.createStartLocalY = localCoords.y;
        } else if (e.button === 0 && !clickedSlice) {
            if (state.selectedSlices.length > 0) {
                state.selectedSlices = [];
                commitHistory();
                emit('workspace:update');
            }
        }
    });

    window.addEventListener('mousemove', (e) => {
        const rect = canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        const localCoords = screenToLocal(mouseX, mouseY);

        if (state.isPendingSliceCreation) {
            const dx = e.clientX - state.createStartClientX;
            const dy = e.clientY - state.createStartClientY;
            
            if (Math.hypot(dx, dy) >= 50) {
                state.isPendingSliceCreation = false;
                startSliceCreation({ x: state.createStartLocalX, y: state.createStartLocalY });
            } else {
                return;
            }
        }

        if (state.isCreatingSlice && state.selectedSlices.length === 1) return updateCreation(localCoords);
        if (state.isDraggingBorder && state.dragCache.length === 1) return updateBorderDrag(localCoords);
        if (state.isDraggingPivot && state.dragCache.length > 0) return updatePivotDrag(localCoords);
        if (state.isDraggingSlice && state.dragCache.length > 0) return updateSliceDrag(localCoords);

        if (state.isDragging) {
            const dx = e.clientX - state.startX - state.translateX;
            const dy = e.clientY - state.startY - state.translateY;
            panCamera(dx, dy);
            emit('workspace:update');
            return;
        }
        
        if (e.target !== canvas) {
            let needsCleanupUpdate = false;

            if (state.hoveredSlice !== null) {
                state.hoveredSlice = null;
                needsCleanupUpdate = true;
            }
            if (state.hoveredPivot !== null) {
                state.hoveredPivot = null;
                needsCleanupUpdate = true;
            }
            if (state.hoveredHandle !== null) {
                state.hoveredHandle = null;
                needsCleanupUpdate = true;
            }

            if (canvas.style.cursor !== 'default') {
                canvas.style.cursor = 'default';
            }

            if (needsCleanupUpdate) {
                emit('workspace:update');
            }
            return;
        }

        updateCursor(localCoords);
    });

    window.addEventListener('mouseup', endCurrentAction);
    canvas.addEventListener('mouseleave', endCurrentAction);

    canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        zoomCamera(e.deltaY, mouseX, mouseY);
        saveSettings();
        emit('workspace:update');
    }, { passive: false });
}