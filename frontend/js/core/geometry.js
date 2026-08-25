// ============================================================================
// --- frontend/js/core/geometry.js ---
//
// ROLE: Spatial Calculations & Collision Math
//
// DESCRIPTION:
// Provides pure mathematical utilities for grid snapping and hit-testing 
// (detecting hover over slice bodies, 8-directional resize handles, pivot 
// points, and nine-slice borders).
//
// FUNCTIONS & EXPORTS:
// 1. snapX(unityX) / snapY(unityY)
//    Snaps pixel coordinate to active grid division if snapping is enabled.
//
// 2. getSliceUnderMouse(localX, localY)
//    Z-indexed hit-test identifying the top-most slice under the pointer.
//
// 3. getResizeZone(s, localX, localY, scale, imgH)
//    Identifies which of the 8 bounding box resize handles is under cursor.
//
// 4. getPivotUnderMouse(s, localX, localY, scale, imgH)
//    Circular hit-test for slice pivot point using squared distance.
//
// 5. getBorderUnderMouse(s, localX, localY, scale, imgH, isCtrlPressed)
//    Hit-test for internal nine-slice border handles.
// ============================================================================

import { state } from './state.js';

export function snapX(unityX) {
    if (!state.snapToGrid || state.gridX <= 0) return unityX;
    return Math.round(unityX / state.gridX) * state.gridX;
}

export function snapY(unityY) {
    if (!state.snapToGrid || state.gridY <= 0) return unityY;
    return Math.round(unityY / state.gridY) * state.gridY;
}

export function getSliceUnderMouse(localX, localY) {
    for (let i = state.slices.length - 1; i >= 0; i--) {
        const s = state.slices[i];
        const localTop = state.imgH - s.y - s.h;
        
        if (localX >= s.x && localX <= s.x + s.w && localY >= localTop && localY <= localTop + s.h) {
            return s;
        }
    }
    return null;
}

export function getResizeZone(s, localX, localY, scale, imgH) {
    if (!s) return null;
    
    const radius = 9 / scale; 
    const margin = 9 / scale; 
    const maxSq = radius * radius;
    const sqDist = (x1, y1, x2, y2) => (x1 - x2) ** 2 + (y1 - y2) ** 2;

    const L = s.x;
    const R = s.x + s.w;
    const B = imgH - s.y;
    const T = imgH - s.y - s.h;

    if (sqDist(localX, localY, L, T) <= maxSq) return 'nw-resize';
    if (sqDist(localX, localY, R, T) <= maxSq) return 'ne-resize';
    if (sqDist(localX, localY, L, B) <= maxSq) return 'sw-resize';
    if (sqDist(localX, localY, R, B) <= maxSq) return 'se-resize';

    if (localX >= L && localX <= R && Math.abs(localY - T) <= margin) return 'n-resize';
    if (localX >= L && localX <= R && Math.abs(localY - B) <= margin) return 's-resize';
    if (localY >= T && localY <= B && Math.abs(localX - L) <= margin) return 'w-resize';
    if (localY >= T && localY <= B && Math.abs(localX - R) <= margin) return 'e-resize';

    return null;
}

export function getPivotUnderMouse(s, localX, localY, scale, imgH) {
    if (!s) return false;
    
    const radius = 19 / scale;
    const maxSq = radius * radius;
    
    const pivotLocalX = s.x + (s.pivot.x * s.w);
    const pivotLocalY = imgH - s.y - (s.pivot.y * s.h); 
    
    const sqDist = (localX - pivotLocalX)**2 + (localY - pivotLocalY)**2;
    
    return sqDist <= maxSq;
}

export function getBorderUnderMouse(s, localX, localY, scale, imgH, isCtrlPressed) {
    if (!s) return null;
    
    const radius = 9 / scale;
    const maxSq = radius * radius;
    const sqDist = (x1, y1, x2, y2) => (x1 - x2) ** 2 + (y1 - y2) ** 2;

    const cX = s.x + s.w / 2;
    const cY = imgH - s.y - s.h / 2; 

    const bL = s.x + s.border.l;
    const bR = s.x + s.w - s.border.r;
    const bT = imgH - s.y - s.h + s.border.t;
    const bB = imgH - s.y - s.border.b;

    if (sqDist(localX, localY, bL, cY) <= maxSq) return 'l';
    if (sqDist(localX, localY, bR, cY) <= maxSq) return 'r';
    if (sqDist(localX, localY, cX, bT) <= maxSq) return 't';
    if (sqDist(localX, localY, cX, bB) <= maxSq) return 'b';

    if (isCtrlPressed) {
        const margin = 9 / scale;
        const L = s.x;
        const R = s.x + s.w;
        const T = imgH - s.y - s.h;
        const B = imgH - s.y;

        if (localY >= T && localY <= B && Math.abs(localX - bL) <= margin) return 'l';
        if (localY >= T && localY <= B && Math.abs(localX - bR) <= margin) return 'r';
        if (localX >= L && localX <= R && Math.abs(localY - bT) <= margin) return 't';
        if (localX >= L && localX <= R && Math.abs(localY - bB) <= margin) return 'b';
    }

    return null;
}