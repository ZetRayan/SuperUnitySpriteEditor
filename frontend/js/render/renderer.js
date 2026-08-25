// ============================================================================
// --- frontend/js/render/renderer.js ---
//
// ROLE: Primary Canvas Renderer
//
// DESCRIPTION:
// Draws the workspace canvas with DPI resolution scaling. Renders the active 
// sprite texture, alpha checkerboard, grid overlays, slice bounding boxes, 
// nine-slice internal borders, resize dots, pivot crosshairs, and name labels.
//
// FUNCTIONS & EXPORTS:
// 1. initRenderer()
//    Binds viewport DOM elements, creates checkerboard patterns, and binds window hooks.
//
// 2. draw()
//    Core rendering pass executing transforms, image drawing, and overlay passes.
// ============================================================================

import { state } from '../core/state.js';
import { emit } from '../core/events.js';

let viewport = null;
let canvas = null;
let ctx = null;

let cachedGridPath = null;
let cachedGridConfig = { w: 0, h: 0, gx: 0, gy: 0 };

export function initRenderer() {
    viewport = document.getElementById('viewport');
    canvas = document.getElementById('main-canvas');
    if (canvas) {
        ctx = canvas.getContext('2d');
        const pCanvas = document.createElement('canvas');
        pCanvas.width = 16;
        pCanvas.height = 16;
        const pCtx = pCanvas.getContext('2d');
        pCtx.fillStyle = '#1e1e1e';
        pCtx.fillRect(0, 0, 16, 16);
        pCtx.fillStyle = '#2a2a2a';
        pCtx.fillRect(0, 0, 8, 8);
        pCtx.fillRect(8, 8, 8, 8);
        state.bgPattern = ctx.createPattern(pCanvas, 'repeat');
    }

    window.addEventListener('resize', () => {
        requestAnimationFrame(draw); 
    });

    window.addEventListener('focus', () => {
        requestAnimationFrame(draw);
    });

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            requestAnimationFrame(draw);
        }
    });
}

function getGridPath() {
    const screenStepX = state.gridX * state.scale;
    const screenStepY = state.gridY * state.scale;

    if (screenStepX < 4 || screenStepY < 4) {
        return new Path2D(); 
    }

    if (cachedGridConfig.w !== state.imgW ||
        cachedGridConfig.h !== state.imgH ||
        cachedGridConfig.gx !== state.gridX ||
        cachedGridConfig.gy !== state.gridY) {
        
        cachedGridPath = new Path2D();
        
        if (state.gridX > 0 && state.gridY > 0) {
            for (let x = 0; x <= state.imgW; x += state.gridX) {
                cachedGridPath.moveTo(x, 0); 
                cachedGridPath.lineTo(x, state.imgH);
            }
            for (let y = 0; y <= state.imgH; y += state.gridY) {
                cachedGridPath.moveTo(0, state.imgH - y); 
                cachedGridPath.lineTo(state.imgW, state.imgH - y);
            }
        }
        
        cachedGridConfig = { w: state.imgW, h: state.imgH, gx: state.gridX, gy: state.gridY };
    }
    return cachedGridPath;
}

function drawHoverHighlights() {
    state.slices.forEach(s => {
        const isSelected = state.selectedSlices.includes(s);
        if (s === state.hoveredSlice || isSelected) {
            const localTop = state.imgH - s.y - s.h;
            ctx.fillStyle = isSelected ? 'rgba(255, 255, 255, 0.0)' : 'rgba(255, 255, 255, 0.15)';
            ctx.fillRect(s.x, localTop, s.w, s.h);
        }
    });
}

function drawBoundingBoxLines(s, scrLeft, scrTop, scrW, scrH) {
    const isSelected = state.selectedSlices.includes(s);
    ctx.strokeStyle = isSelected 
        ? (state.lockRects ? 'rgba(255, 255, 0, 0.4)' : '#FFFF00') 
        : (state.lockRects ? 'rgba(0, 0, 255, 0.4)' : '#0000FF');
    ctx.lineWidth = 3; 
    ctx.strokeRect(scrLeft, scrTop, scrW, scrH);
}

function drawRectHandles(s, scrLeft, scrTop, scrW, scrH) {
    if (!state.selectedSlices.includes(s) || state.lockRects) return;
    
    ctx.fillStyle = '#FFFF00'; 
    ctx.strokeStyle = '#000000'; 
    ctx.lineWidth = 1;

    const drawDot = (x, y) => {
        ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    };

    const scrRight = scrLeft + scrW;
    const scrBottom = scrTop + scrH;

    drawDot(scrLeft, scrTop);
    drawDot(scrRight, scrTop);
    drawDot(scrLeft, scrBottom);
    drawDot(scrRight, scrBottom);
}

function drawNineSliceBordersLines(s, rTx, rTy, scrLeft, scrTop, scrRight, scrBottom, localTop, localBottom) {
    const isSelected = state.selectedSlices.includes(s);
    const drawL = s.border.l > 0 || isSelected;
    const drawR = s.border.r > 0 || isSelected;
    const drawT = s.border.t > 0 || isSelected;
    const drawB = s.border.b > 0 || isSelected;

    if (!drawL && !drawR && !drawT && !drawB) return;

    ctx.strokeStyle = state.lockBorders 
        ? 'rgba(0, 255, 0, 0.2)' 
        : (isSelected ? 'rgba(0, 255, 0, 0.6)' : 'rgba(0, 255, 0, 0.3)');
    ctx.lineWidth = 3; 

    const lx = Math.round(rTx + (s.x + s.border.l) * state.scale);
    const rx = Math.round(rTx + (s.x + s.w - s.border.r) * state.scale);
    const ty = Math.round(rTy + (localTop + s.border.t) * state.scale);
    const by = Math.round(rTy + (localBottom - s.border.b) * state.scale);

    ctx.beginPath();
    if (drawL) { ctx.moveTo(lx, scrTop); ctx.lineTo(lx, scrBottom); }
    if (drawR) { ctx.moveTo(rx, scrTop); ctx.lineTo(rx, scrBottom); }
    if (drawT) { ctx.moveTo(scrLeft, ty); ctx.lineTo(scrRight, ty); }
    if (drawB) { ctx.moveTo(scrLeft, by); ctx.lineTo(scrRight, by); }
    ctx.stroke();
}

function drawBorderHandles(s, rTx, rTy, scrLeft, scrTop, scrRight, scrBottom, localTop, localBottom) {
    if (!state.selectedSlices.includes(s) || state.lockBorders) return;
    
    ctx.fillStyle = '#00FF00';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1;

    const lx = Math.round(rTx + (s.x + s.border.l) * state.scale);
    const rx = Math.round(rTx + (s.x + s.w - s.border.r) * state.scale);
    const ty = Math.round(rTy + (localTop + s.border.t) * state.scale);
    const by = Math.round(rTy + (localBottom - s.border.b) * state.scale);

    const cx = (scrLeft + scrRight) / 2;
    const cy = (scrTop + scrBottom) / 2;

    const drawSquare = (x, y) => {
        ctx.fillRect(x - 4.5, y - 4.5, 9, 9);
        ctx.strokeRect(x - 4.5, y - 4.5, 9, 9);
    };

    drawSquare(lx, cy);
    drawSquare(rx, cy);
    drawSquare(cx, ty);
    drawSquare(cx, by);
}

function drawPivot(s, rTx, rTy) {
    const pivotScrX = rTx + (s.x + s.pivot.x * s.w) * state.scale;
    const pivotScrY = rTy + (state.imgH - s.y - s.pivot.y * s.h) * state.scale;

    const isHovered = (state.hoveredHandle === 'pivot' && state.hoveredSlice === s) || state.hoveredPivot === s;

    if (!state.lockPivots) {
        ctx.beginPath();
        ctx.arc(pivotScrX, pivotScrY, 15, 0, Math.PI * 2);
        ctx.fillStyle = isHovered ? 'rgba(11, 65, 146, 0.64)' : 'transparent'; 
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#8fffe7';
        ctx.stroke();

        if (isHovered) {
            ctx.beginPath();
            ctx.arc(pivotScrX, pivotScrY, 4, 0, Math.PI * 2);
            ctx.fillStyle = '#8fffe7';
            ctx.fill();
        }
    }

    ctx.beginPath();
    ctx.moveTo(pivotScrX - 30, pivotScrY);
    ctx.lineTo(pivotScrX + 30, pivotScrY);
    ctx.moveTo(pivotScrX, pivotScrY - 30);
    ctx.lineTo(pivotScrX, pivotScrY + 30);
    ctx.strokeStyle = state.lockPivots ? 'rgb(143, 255, 231)' : '#8fffe7';
    ctx.lineWidth = 2;
    ctx.stroke();
}

function drawLabel(s, scrLeft, scrTop) {
    if (!state.showLabels) return;

    ctx.font = '14px "Segoe UI", sans-serif';
    ctx.textBaseline = 'middle';

    const isSelected = state.selectedSlices.includes(s);
    const showNum = state.showOrder && isSelected;
    let offset = 0;

    if (showNum) {
        const orderIdx = state.selectedSlices.indexOf(s).toString();
        const numWidth = ctx.measureText(orderIdx).width + 10;
        
        ctx.fillStyle = '#6a2c70'; 
        ctx.fillRect(scrLeft, scrTop - 22, numWidth, 22);
        
        ctx.fillStyle = '#fff';
        ctx.fillText(orderIdx, scrLeft + 5, scrTop - 11);
        offset = numWidth + 2;
    }

    const textWidth = ctx.measureText(s.name).width;
    ctx.fillStyle = isSelected ? 'rgba(200, 200, 0, 0.9)' : 'rgba(0, 0, 255, 0.9)';
    ctx.fillRect(scrLeft + offset, scrTop - 22, textWidth + 12, 22);
    
    ctx.fillStyle = isSelected ? '#000' : '#fff';
    ctx.fillText(s.name, scrLeft + offset + 6, scrTop - 11);
}

function drawSlicerPreview(rTx, rTy) {
    if (!state.slicerPreviewRects || state.slicerPreviewRects.length === 0) return;
    
    ctx.strokeStyle = 'rgba(255, 0, 0, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    
    state.slicerPreviewRects.forEach(r => {
        const scrLeft = rTx + r.x * state.scale;
        const scrTop = rTy + (state.imgH - r.y - r.h) * state.scale;
        const scrW = r.w * state.scale;
        const scrH = r.h * state.scale;
        ctx.rect(scrLeft, scrTop, scrW, scrH);
    });
    
    ctx.stroke();
}

const getCoords = (s, rTx, rTy) => {
    const localTop = state.imgH - s.y - s.h;
    const localBottom = state.imgH - s.y;
    return {
        localTop, localBottom,
        scrLeft: rTx + s.x * state.scale,
        scrTop: rTy + localTop * state.scale,
        scrRight: rTx + (s.x + s.w) * state.scale,
        scrBottom: rTy + localBottom * state.scale
    };
};

export function draw() {
    if (!ctx || !viewport) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = viewport.getBoundingClientRect();

    const cWidth = Math.ceil(rect.width);
    const cHeight = Math.ceil(rect.height);

    canvas.width = Math.ceil(cWidth * dpr);
    canvas.height = Math.ceil(cHeight * dpr);
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cWidth + 1, cHeight + 1);
    
    if (!state.imgObj) return;

    ctx.imageSmoothingEnabled = false;

    const rTx = Math.round(state.translateX);
    const rTy = Math.round(state.translateY);

    ctx.save();
    ctx.translate(rTx, rTy);
    ctx.scale(state.scale, state.scale);

    if (state.showAlphaChannel) {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, state.imgW, state.imgH);
        
        ctx.filter = 'brightness(0) invert(1)';
        ctx.drawImage(state.imgObj, 0, 0);
        ctx.filter = 'none';
    } else {
        if (state.bgPattern) {
            ctx.fillStyle = state.bgPattern;
            ctx.fillRect(0, 0, state.imgW, state.imgH);
        }
        ctx.drawImage(state.imgObj, 0, 0);
    }
    
    drawHoverHighlights();

    if (state.showGrid && state.gridX > 0 && state.gridY > 0) {
        ctx.save();
        ctx.strokeStyle = state.gridColor; 
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = state.gridThickness / state.scale; 
        ctx.stroke(getGridPath());
        ctx.restore();
    }

    ctx.restore();

    const unselectedSlices = state.slices.filter(s => !state.selectedSlices.includes(s));

    const drawAllRectLines = () => {
        unselectedSlices.forEach(s => {
            const c = getCoords(s, rTx, rTy);
            drawBoundingBoxLines(s, c.scrLeft, c.scrTop, c.scrRight - c.scrLeft, c.scrBottom - c.scrTop);
        });
        state.selectedSlices.forEach(s => {
            const c = getCoords(s, rTx, rTy);
            drawBoundingBoxLines(s, c.scrLeft, c.scrTop, c.scrRight - c.scrLeft, c.scrBottom - c.scrTop);
        });
    };

    const drawAllBorderLines = () => {
        unselectedSlices.forEach(s => {
            const c = getCoords(s, rTx, rTy);
            drawNineSliceBordersLines(s, rTx, rTy, c.scrLeft, c.scrTop, c.scrRight, c.scrBottom, c.localTop, c.localBottom);
        });
        state.selectedSlices.forEach(s => {
            const c = getCoords(s, rTx, rTy);
            drawNineSliceBordersLines(s, rTx, rTy, c.scrLeft, c.scrTop, c.scrRight, c.scrBottom, c.localTop, c.localBottom);
        });
    };

    drawAllBorderLines();
    drawAllRectLines();

    state.selectedSlices.forEach(s => {
        const c = getCoords(s, rTx, rTy);
        drawBorderHandles(s, rTx, rTy, c.scrLeft, c.scrTop, c.scrRight, c.scrBottom, c.localTop, c.localBottom);
    });

    state.selectedSlices.forEach(s => {
        const c = getCoords(s, rTx, rTy);
        drawRectHandles(s, c.scrLeft, c.scrTop, c.scrRight - c.scrLeft, c.scrBottom - c.scrTop);
    });

    drawSlicerPreview(rTx, rTy);

    if (state.showLabels) {
        unselectedSlices.forEach(s => {
            const c = getCoords(s, rTx, rTy);
            drawLabel(s, c.scrLeft, c.scrTop);
        });
        state.selectedSlices.forEach(s => {
            const c = getCoords(s, rTx, rTy);
            drawLabel(s, c.scrLeft, c.scrTop);
        });
    }

    state.selectedSlices.forEach(s => drawPivot(s, rTx, rTy));

    emit('render:zoom_updated', state.scale); 
}