// ============================================================================
// --- frontend/js/core/actions.js ---
//
// ROLE: Workspace Slicing & Mutation Engine
//
// DESCRIPTION:
// Implements core slice manipulation algorithms: transparent pixel trimming, 
// automatic island detection and snapping (BFS), slice creation, nine-slice 
// border dragging, pivot movement with delta preservation and grid snapping, 
// bounding-box resizing, and batch deletion.
//
// FUNCTIONS & EXPORTS:
// 1. isIntersecting(a, b)
//    AABB bounding-box intersection check.
//
// 2. findIslands(imgObj)
//    Extracts opaque pixel islands using BFS with image-level caching.
//
// 3. executeFit()
//    Snaps selected slice rectangles to the boundaries of intersecting islands.
//
// 4. executeTrim()
//    Shrinks selected slice bounds to strip transparent perimeter pixels.
//
// 5. startSliceCreation(localCoords) / updateCreation(localCoords)
//    Initializes and resizes new slice bounding boxes during interactive drawing.
//
// 6. updateBorderDrag(localCoords)
//    Updates nine-slice internal border offsets while clamping against opposite edges.
//
// 7. updatePivotDrag(localCoords)
//    Calculates pivot coordinates with delta offset and optional grid snapping.
//
// 8. updateSliceDrag(localCoords)
//    Moves or resizes slices with optional pivot locking and border constraints.
//
// 9. deleteSelectedSlices()
//    Removes selected slices from the active document and commits history.
// ============================================================================

import { state } from './state.js';
import { snapX, snapY } from './geometry.js';
import { emit } from './events.js';
import { commitHistory } from './history.js';

const offCanvas = document.createElement('canvas');
const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });

let cachedIslandsImg = null;
let cachedIslands = null;

export function isIntersecting(a, b) {
    return (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y);
}

export function findIslands(imgObj) {
    if (cachedIslandsImg === imgObj && cachedIslands) {
        return cachedIslands;
    }

    const canvas = document.createElement('canvas');
    canvas.width = imgObj.width;
    canvas.height = imgObj.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(imgObj, 0, 0);
    
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const w = canvas.width;
    const h = canvas.height;
    
    const visited = new Uint8Array(w * h);
    const islands = [];
    const queue = new Int32Array(w * h); 

    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const idx = y * w + x;
            
            if (!visited[idx] && imgData[idx * 4 + 3] > 0) {
                let minX = x, maxX = x, minY = y, maxY = y;
                
                let qHead = 0, qTail = 0;
                queue[qTail++] = idx;
                visited[idx] = 1;

                while (qHead < qTail) {
                    const curr = queue[qHead++];
                    const cx = curr % w;
                    const cy = Math.floor(curr / w);

                    if (cx < minX) minX = cx;
                    if (cx > maxX) maxX = cx;
                    if (cy < minY) minY = cy;
                    if (cy > maxY) maxY = cy;

                    const neighbors = [
                        curr - w, curr + w, curr - 1, curr + 1,
                        curr - w - 1, curr - w + 1, curr + w - 1, curr + w + 1
                    ];

                    for (let i = 0; i < 8; i++) {
                        const n = neighbors[i];
                        if (n >= 0 && n < w * h && !visited[n]) {
                            const nx = n % w;
                            if (Math.abs(nx - cx) > 1) continue; 
                            
                            if (imgData[n * 4 + 3] > 0) {
                                visited[n] = 1;
                                queue[qTail++] = n;
                            }
                        }
                    }
                }
                
                islands.push({
                    x: minX,
                    y: h - 1 - maxY,
                    w: maxX - minX + 1,
                    h: maxY - minY + 1
                });
            }
        }
    }
    
    cachedIslandsImg = imgObj;
    cachedIslands = islands;
    
    return islands;
}

export function executeFit() {
    if (state.selectedSlices.length === 0 || !state.imgObj) return false;

    const islands = findIslands(state.imgObj);
    if (islands.length === 0) return false;

    let fittedAny = false;

    state.selectedSlices.forEach(s => {
        const intersecting = islands.filter(island => isIntersecting(s, island));

        if (intersecting.length > 0) {
            let minX = Infinity, minY = Infinity;
            let maxR = -Infinity, maxT = -Infinity;

            intersecting.forEach(island => {
                if (island.x < minX) minX = island.x;
                if (island.y < minY) minY = island.y;
                if (island.x + island.w > maxR) maxR = island.x + island.w;
                if (island.y + island.h > maxT) maxT = island.y + island.h;
            });

            const newW = maxR - minX;
            const newH = maxT - minY;

            if (newW !== s.w || newH !== s.h || minX !== s.x || minY !== s.y) {
                const oldAbsPx = s.x + s.w * s.pivot.x;
                const oldAbsPy = s.y + s.h * s.pivot.y;

                s.x = minX;
                s.y = minY;
                s.w = newW;
                s.h = newH;

                if (state.pivotLocked) {
                    s.pivot.x = newW !== 0 ? (oldAbsPx - s.x) / newW : 0.5;
                    s.pivot.y = newH !== 0 ? (oldAbsPy - s.y) / newH : 0.5;
                }

                fittedAny = true;
            }
        }
    });

    return fittedAny;
}

export function executeTrim() {
    if (state.selectedSlices.length === 0 || !state.imgObj) return false;
    let trimmedAny = false;

    state.selectedSlices.forEach(s => {
        if (s.w <= 0 || s.h <= 0) return;

        const intX = Math.floor(s.x);
        const intW = Math.ceil(s.x + s.w) - intX; 
        
        const cY = state.imgH - s.y - s.h;
        const intY = Math.floor(cY);
        const intH = Math.ceil(cY + s.h) - intY;

        if (intW <= 0 || intH <= 0) return;

        offCanvas.width = intW;
        offCanvas.height = intH;

        offCtx.clearRect(0, 0, intW, intH);
        offCtx.drawImage(state.imgObj, intX, intY, intW, intH, 0, 0, intW, intH);

        const imgData = offCtx.getImageData(0, 0, intW, intH).data;
        let minX = intW, maxX = -1, minY = intH, maxY = -1;

        for (let y = 0; y < intH; y++) {
            for (let x = 0; x < intW; x++) {
                if (imgData[(y * intW + x) * 4 + 3] > 0) { 
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                }
            }
        }

        if (maxX === -1) return;

        if (Math.abs((maxX - minX + 1) - s.w) < 0.1 && Math.abs((maxY - minY + 1) - s.h) < 0.1) return;

        const newX = intX + minX;
        const newY = state.imgH - (intY + maxY + 1);
        const newW = maxX - minX + 1;
        const newH = maxY - minY + 1;

        const oldAbsPx = s.x + s.w * s.pivot.x;
        const oldAbsPy = s.y + s.h * s.pivot.y;

        s.x = newX;
        s.y = newY;
        s.w = newW;
        s.h = newH;

        if (state.pivotLocked) {
            s.pivot.x = newW !== 0 ? (oldAbsPx - newX) / newW : 0.5;
            s.pivot.y = newH !== 0 ? (oldAbsPy - newY) / newH : 0.5;
        }

        trimmedAny = true;  
    });

    return trimmedAny;
}

export function startSliceCreation(localCoords) {
    if (!state.imgObj) return; 
    
    state.selectedSlices = [];
        
    const baseName = state.currentFileName.replace(/\.[^/.]+$/, "");
    let newIndex = 0;
    while (state.slices.some(s => s.name === `${baseName}_${newIndex}`)) {
        newIndex++;
    }
    
    state.isCreatingSlice = true;
    state.createStartX = Math.max(0, Math.min(state.imgW, localCoords.x));
    state.createStartY = Math.max(0, Math.min(state.imgH, localCoords.y));

    const newSlice = {
        name: `${baseName}_${newIndex}`,
        x: snapX(state.createStartX),
        y: snapY(state.imgH - state.createStartY),
        w: 0, h: 0, border: { l: 0, b: 0, r: 0, t: 0 }, pivot: { x: 0.5, y: 0.5 }
    };
    
    state.slices.push(newSlice);
    state.selectedSlices = [newSlice];
    
    emit('workspace:update');
}

export function updateCreation(localCoords) {
    state.isActionMutated = true;
    const s = state.selectedSlices[0];
    
    const curX = Math.max(0, Math.min(state.imgW, localCoords.x));
    const curY = Math.max(0, Math.min(state.imgH, localCoords.y));

    const sux1 = snapX(state.createStartX);
    const suy1 = snapY(state.imgH - state.createStartY);
    const sux2 = snapX(curX);
    const suy2 = snapY(state.imgH - curY);

    s.x = Math.min(sux1, sux2);
    s.y = Math.min(suy1, suy2); 
    s.w = Math.abs(sux2 - sux1);
    s.h = Math.abs(suy2 - suy1);

    emit('workspace:update');
}

export function updateBorderDrag(localCoords) {
    state.isActionMutated = true;
    const cache = state.dragCache[0];
    const s = cache.slice;
    const zone = state.dragAction;

    const deltaX = localCoords.x - state.dragStartX;
    const deltaY = localCoords.y - state.dragStartY;

    if (!s.border) s.border = { l: 0, r: 0, t: 0, b: 0 };

    if (zone === 'l') {
        let val = Math.round(cache.startL + deltaX);
        s.border.l = Math.max(0, Math.min(val, s.w - s.border.r - 1));
    } else if (zone === 'r') {
        let val = Math.round(cache.startR - deltaX);
        s.border.r = Math.max(0, Math.min(val, s.w - s.border.l - 1));
    } else if (zone === 't') {
        let val = Math.round(cache.startT + deltaY);
        s.border.t = Math.max(0, Math.min(val, s.h - s.border.b - 1));
    } else if (zone === 'b') {
        let val = Math.round(cache.startB - deltaY);
        s.border.b = Math.max(0, Math.min(val, s.h - s.border.t - 1));
    }

    emit('workspace:update');
}

export function updatePivotDrag(localCoords) {
    state.isActionMutated = true; 
    
    const dx = localCoords.x - state.dragStartX;
    const dy = state.dragStartY - localCoords.y;

    state.dragCache.forEach(cache => {
        const s = cache.slice;
        
        const targetAbsX = cache.startAbsX + dx;
        const targetAbsY = cache.startAbsY + dy;

        const finalAbsX = snapX(targetAbsX);
        const finalAbsY = snapY(targetAbsY);

        s.pivot.x = s.w !== 0 ? (finalAbsX - s.x) / s.w : 0.5;
        s.pivot.y = s.h !== 0 ? (finalAbsY - s.y) / s.h : 0.5;
    });
    
    emit('workspace:update');
}

export function updateSliceDrag(localCoords) {
    state.isActionMutated = true; 
    const dx = localCoords.x - state.dragStartX;
    const dy = localCoords.y - state.dragStartY;

    state.dragCache.forEach(cache => {
        const s = cache.slice;
        if (state.dragAction === 'move') {
            s.x = snapX(cache.startX + dx);
            s.y = snapY(cache.startY - dy); 
        } else {
            const dir = state.dragAction.split('-')[0]; 
            
            let targetL = cache.startX;
            let targetR = cache.startX + cache.startW;
            let targetB = cache.startY;
            let targetT = cache.startY + cache.startH;

            if (dir.includes('w')) targetL = snapX(cache.startX + dx);
            if (dir.includes('e')) targetR = snapX(cache.startX + cache.startW + dx);
            if (dir.includes('s')) targetB = snapY(cache.startY - dy);
            if (dir.includes('n')) targetT = snapY(cache.startY + cache.startH - dy);

            if (targetR < targetL) {
                if (dir.includes('w')) targetL = targetR; else targetR = targetL;
            }
            if (targetT < targetB) {
                if (dir.includes('s')) targetB = targetT; else targetT = targetB;
            }

            s.x = targetL;
            s.y = targetB;
            s.w = targetR - targetL;
            s.h = targetT - targetB;

            if (s.border.l > s.w) s.border.l = s.w;
            if (s.border.r > s.w - s.border.l) s.border.r = Math.max(0, s.w - s.border.l);
            if (s.border.t > s.h) s.border.t = s.h;
            if (s.border.b > s.h - s.border.t) s.border.b = Math.max(0, s.h - s.border.t);
        }

        if (state.pivotLocked) {
            s.pivot.x = s.w !== 0 ? (cache.startPx - s.x) / s.w : 0.5;
            s.pivot.y = s.h !== 0 ? (cache.startPy - s.y) / s.h : 0.5;
        }
    });

    emit('workspace:update');
}

export function deleteSelectedSlices() {
    if (state.selectedSlices.length === 0) return;

    state.slices = state.slices.filter(s => !state.selectedSlices.includes(s));
    state.selectedSlices = [];
    
    state.isDraggingSlice = false;
    state.isDraggingBorder = false;
    state.isDraggingPivot = false;
    state.isCreatingSlice = false;
    state.isActionMutated = false;
    
    commitHistory();
    emit('workspace:update');
}