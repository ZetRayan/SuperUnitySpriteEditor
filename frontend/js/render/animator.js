// ============================================================================
// --- frontend/js/render/animator.js ---
//
// ROLE: Sprite Animation Previewer & Rotator
//
// DESCRIPTION:
// Controls animation playback, scaling, frame navigation, and rotation testing 
// on a secondary canvas. Renders frames relative to slice pivot origins with 
// real-time synchronization to workspace mutations.
//
// FUNCTIONS & EXPORTS:
// 1. syncAnimFrames()
//    Re-binds animation frame references to active workspace slices.
//
// 2. initAnimator()
//    Binds playback controls (play, pause, next, prev, rotate, zoom) and renders loop.
// ============================================================================

import { state } from '../core/state.js';
import { on } from '../core/events.js';

let animCanvas, aCtx;
let reqId = null;
let currentZoom = 1; 

let isRotating = false;
let currentRotation = 0;
let rotateSpeed = 180;
let lastRotateTime = 0;

export function syncAnimFrames() {
    if (state.animFrames && state.animFrames.length > 0) {
        state.animFrames = state.animFrames
            .map(f => state.slices.includes(f) ? f : state.slices.find(s => s.name === f.name))
            .filter(Boolean);
        
        if (state.animIndex >= state.animFrames.length) {
            state.animIndex = Math.max(0, state.animFrames.length - 1);
        }
        if (state.animFrames.length === 0) {
            state.animIsPlaying = false;
        }
    }
}

export function initAnimator() {
    animCanvas = document.getElementById('anim-canvas');
    if (!animCanvas) return;
    
    aCtx = animCanvas.getContext('2d');
    
    const panel = document.getElementById('animator-panel');
    const btnPlay = document.getElementById('btn-anim-play');
    const btnPrev = document.getElementById('btn-anim-prev');
    const btnNext = document.getElementById('btn-anim-next');
    const btnRotate = document.getElementById('btn-anim-rotate-test');
    const inputFps = document.getElementById('anim-fps');
    const inputZoom = document.getElementById('anim-zoom');
    const inputRotateSpeed = document.getElementById('anim-rotate-speed');
    const lblName = document.getElementById('anim-name');
    const lblCounter = document.getElementById('anim-frame-counter');
    const btnClose = document.getElementById('anim-close');

    const fixCanvasResolution = () => {
        const dpr = window.devicePixelRatio || 1;
        const rect = animCanvas.getBoundingClientRect();
        
        if (rect.width === 0 || rect.height === 0) return;

        animCanvas.width = rect.width * dpr;
        animCanvas.height = rect.height * dpr;
        
        aCtx.setTransform(1, 0, 0, 1, 0, 0);
        aCtx.scale(dpr, dpr);
    };

    const requestStaticRedraw = () => {
        if (!reqId) drawAnimFrame();
    };

    document.getElementById('btn-send-anim').addEventListener('click', () => {
        if (state.selectedSlices.length === 0) return;
        
        panel.classList.remove('hidden');
        fixCanvasResolution();
        
        state.animFrames = [...state.selectedSlices];
        state.animIndex = 0;
        state.animIsPlaying = true;
        state.animLastTime = performance.now();
        
        isRotating = false;
        currentRotation = 0;
        lastRotateTime = performance.now();
        if (btnRotate) btnRotate.classList.remove('btn-blue-bg');

        currentZoom = 1;
        if (inputZoom) inputZoom.value = 100;
        
        btnPlay.textContent = '⏸';
        
        if (!reqId) reqId = requestAnimationFrame(animLoop);
        updateAnimUI();
    });

    btnClose.addEventListener('click', () => {
        panel.classList.add('hidden');
        state.animIsPlaying = false;
        isRotating = false;
        if (reqId) {
            cancelAnimationFrame(reqId);
            reqId = null;
        }
    });

    btnPlay.addEventListener('click', () => {
        state.animIsPlaying = !state.animIsPlaying;
        btnPlay.textContent = state.animIsPlaying ? '⏸' : '▶';
        
        if (state.animIsPlaying) {
            state.animLastTime = performance.now();
            if (!reqId) reqId = requestAnimationFrame(animLoop);
        }
    });

    btnPrev.addEventListener('click', () => {
        if (state.animFrames.length === 0) return;
        state.animIndex = (state.animIndex - 1 + state.animFrames.length) % state.animFrames.length;
        updateAnimUI();
        requestStaticRedraw();
    });

    btnNext.addEventListener('click', () => {
        if (state.animFrames.length === 0) return;
        state.animIndex = (state.animIndex + 1) % state.animFrames.length;
        updateAnimUI();
        requestStaticRedraw();
    });

    if (btnRotate) {
        btnRotate.addEventListener('click', () => {
            isRotating = !isRotating;
            btnRotate.classList.toggle('btn-blue-bg', isRotating);
            
            if (isRotating) {
                lastRotateTime = performance.now();
                if (!reqId) reqId = requestAnimationFrame(animLoop);
            } else {
                currentRotation = 0; 
                requestStaticRedraw();
            }
        });
    }

    inputFps.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        if (!isNaN(val) && val > 0) state.animFps = val;
    });

    if (inputZoom) {
        inputZoom.addEventListener('input', (e) => {
            const val = parseInt(e.target.value);
            if (!isNaN(val) && val > 0) {
                currentZoom = val / 100;
                requestStaticRedraw();
            }
        });
    }

    if (inputRotateSpeed) {
        inputRotateSpeed.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            if (!isNaN(val)) rotateSpeed = val;
        });
    }

    animCanvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const zoomStep = 0.1;

        if (e.deltaY < 0) currentZoom += zoomStep;
        else currentZoom -= zoomStep;

        currentZoom = Math.max(0.1, Math.min(currentZoom, 20)); 
        
        if (inputZoom) inputZoom.value = Math.round(currentZoom * 100);
        requestStaticRedraw();
    }, { passive: false }); 

    function updateAnimUI() {
        if (state.animFrames.length > 0) {
            const frame = state.animFrames[state.animIndex];
            lblName.textContent = frame.name;
            lblCounter.textContent = `${state.animIndex + 1} / ${state.animFrames.length}`;
        } else {
            lblName.textContent = '--';
            lblCounter.textContent = '0 / 0';
        }
    }

    function animLoop(currentTime) {
        const needsNextFrame = state.animIsPlaying || isRotating;

        if (isRotating) {
            const dt = currentTime - lastRotateTime;
            currentRotation += (rotateSpeed * dt) / 1000;
        }
        lastRotateTime = currentTime;

        if (state.animIsPlaying && state.animFrames.length > 0) {
            const frameDuration = 1000 / state.animFps;
            const delta = currentTime - state.animLastTime;

            if (delta >= frameDuration) {
                state.animIndex = (state.animIndex + 1) % state.animFrames.length;
                state.animLastTime = currentTime - (delta % frameDuration);
                updateAnimUI();
            }
        }

        drawAnimFrame();

        if (needsNextFrame) {
            reqId = requestAnimationFrame(animLoop);
        } else {
            reqId = null;
        }
    }

    function drawAnimFrame() {
        const rect = animCanvas.getBoundingClientRect();
        const cx = rect.width / 2;
        const cy = rect.height / 2;

        aCtx.fillStyle = '#1e1e1e';
        aCtx.fillRect(0, 0, rect.width, rect.height);

        aCtx.strokeStyle = '#333';
        aCtx.lineWidth = 1;
        aCtx.beginPath();
        aCtx.moveTo(0, cy); aCtx.lineTo(rect.width, cy);
        aCtx.moveTo(cx, 0); aCtx.lineTo(cx, rect.height);
        aCtx.stroke();

        if (state.animFrames.length === 0 || !state.imgObj) return;

        const slice = state.animFrames[state.animIndex];

        aCtx.save();
        aCtx.translate(cx, cy);
        aCtx.scale(currentZoom, currentZoom);

        if (currentRotation !== 0) {
            aCtx.rotate(currentRotation * Math.PI / 180);
        }

        const drawX = - (slice.pivot.x * slice.w);
        const drawY = - ((1 - slice.pivot.y) * slice.h);

        aCtx.imageSmoothingEnabled = false;

        const localTop = state.imgH - slice.y - slice.h;
        
        if (slice.w > 0 && slice.h > 0) {
            aCtx.drawImage(
                state.imgObj, 
                slice.x, localTop, slice.w, slice.h, 
                drawX, drawY, slice.w, slice.h
            );
        }

        aCtx.restore();

        aCtx.strokeStyle = '#00FF00';
        aCtx.lineWidth = 1.5;
        aCtx.beginPath();
        aCtx.moveTo(cx - 5, cy); aCtx.lineTo(cx + 5, cy);
        aCtx.moveTo(cx, cy - 5); aCtx.lineTo(cx, cy + 5);
        aCtx.stroke();
    }

    on('workspace:update', () => {
        if (panel && !panel.classList.contains('hidden')) {
            syncAnimFrames();
            updateAnimUI();
            if (!reqId) {
                drawAnimFrame();
            }
        }
    });
}