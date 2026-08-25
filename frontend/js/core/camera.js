// ============================================================================
// --- frontend/js/core/camera.js ---
//
// ROLE: Viewport Camera & Coordinate Transformer
//
// DESCRIPTION:
// Handles mathematical transformations for the workspace camera viewport. 
// Manages zooming towards the mouse pointer, panning, converting screen 
// pixels to local texture coordinates, and calculating optimal auto-fit scales.
//
// FUNCTIONS & EXPORTS:
// 1. zoomCamera(deltaY, mouseX, mouseY)
//    Scales viewport zoom towards the mouse focal point.
//
// 2. panCamera(dx, dy)
//    Translates viewport camera position.
//
// 3. screenToLocal(mouseX, mouseY)
//    Transforms screen pixel coordinates to local image space.
//
// 4. calculateAutoFit(viewport, imgWidth, imgHeight)
//    Calculates centered translation and scale to fit image within viewport.
// ============================================================================

import { state } from './state.js';

export function zoomCamera(deltaY, mouseX, mouseY) {
    const oldScale = state.scale;
    
    if (deltaY < 0) {
        state.scale *= 1.15; 
    } else {
        state.scale /= 1.15;
    }
    
    state.scale = Math.max(0.05, Math.min(state.scale, 50));

    state.translateX = mouseX - (mouseX - state.translateX) * (state.scale / oldScale);
    state.translateY = mouseY - (mouseY - state.translateY) * (state.scale / oldScale);
}

export function panCamera(dx, dy) {
    state.translateX += dx;
    state.translateY += dy;
}

export function screenToLocal(mouseX, mouseY) {
    return {
        x: (mouseX - state.translateX) / state.scale,
        y: (mouseY - state.translateY) / state.scale
    };
}

export function calculateAutoFit(viewport, imgWidth, imgHeight) {
    let vw = viewport.clientWidth;
    let vh = viewport.clientHeight;
    
    if (!vw || vw === 0) vw = window.innerWidth - 300; 
    if (!vh || vh === 0) vh = window.innerHeight - 60;

    const padding = 40; 
    const availW = Math.max(100, vw - padding * 2);
    const availH = Math.max(100, vh - padding * 2);

    const scaleX = availW / imgWidth;
    const scaleY = availH / imgHeight;
    
    let scale = Math.min(scaleX, scaleY);
    scale = Math.max(0.1, Math.min(scale, 30.0));

    const x = Math.round((vw - (imgWidth * scale)) / 2);
    const y = Math.round((vh - (imgHeight * scale)) / 2);

    return { x, y, scale };
}