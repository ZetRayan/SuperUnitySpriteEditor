// ============================================================================
// --- frontend/js/input/slicer.js ---
//
// ROLE: Auto & Grid Slicing Controller
//
// DESCRIPTION:
// Controls automatic island slicing, grid-by-size, and grid-by-count algorithms.
// Computes live slice previews and executes slicing passes with transparent pixel 
// rejection and custom pivot configuration.
//
// FUNCTIONS & EXPORTS:
// 1. getGridRects(type)
//    Calculates slice bounding rectangles for grid-size and grid-count modes.
//
// 2. updatePreview()
//    Updates preview overlays on the workspace canvas during parameter adjustment.
//
// 3. setupSlicerEvents()
//    Binds UI controls, dropdown menus, and slice execution triggers.
// ============================================================================

import { state } from '../core/state.js';
import { commitHistory } from '../core/history.js';
import { findIslands, isIntersecting } from '../core/actions.js';
import { emit } from '../core/events.js';

const alignMap = {
    0: {x: 0.5, y: 0.5}, 1: {x: 0.0, y: 1.0}, 2: {x: 0.5, y: 1.0}, 
    3: {x: 1.0, y: 1.0}, 4: {x: 0.0, y: 0.5}, 5: {x: 1.0, y: 0.5}, 
    6: {x: 0.0, y: 0.0}, 7: {x: 0.5, y: 0.0}, 8: {x: 1.0, y: 0.0}
};

function getGridRects(type) {
    const rawRects = [];
    if (type === 'grid_size') {
        const szX = parseFloat(document.getElementById('sz-px').value) || 1;
        const szY = parseFloat(document.getElementById('sz-py').value) || 1;
        const offX = parseFloat(document.getElementById('sz-ox').value) || 0;
        const offY = parseFloat(document.getElementById('sz-oy').value) || 0;
        const pdX = parseFloat(document.getElementById('sz-pdx').value) || 0;
        const pdY = parseFloat(document.getElementById('sz-pdy').value) || 0;

        if (szX <= 0 || szY <= 0) return rawRects;

        let curY = state.imgH - offY;
        while (curY - szY >= 0) {
            let curX = offX;
            while (curX + szX <= state.imgW) {
                rawRects.push({ x: curX, y: curY - szY, w: szX, h: szY });
                curX += szX + pdX;
            }
            curY -= (szY + pdY);
        }
    } 
    else if (type === 'grid_count') {
        const cols = parseInt(document.getElementById('ct-c').value) || 1;
        const rows = parseInt(document.getElementById('ct-r').value) || 1;
        const offX = parseFloat(document.getElementById('ct-ox').value) || 0;
        const offY = parseFloat(document.getElementById('ct-oy').value) || 0;
        const pdX = parseFloat(document.getElementById('ct-pdx').value) || 0;
        const pdY = parseFloat(document.getElementById('ct-pdy').value) || 0;

        if (cols <= 0 || rows <= 0) return rawRects;

        const availW = state.imgW - offX;
        const availH = state.imgH - offY;
        const szX = Math.floor((availW - pdX * (cols - 1)) / cols);
        const szY = Math.floor((availH - pdY * (rows - 1)) / rows);

        if (szX <= 0 || szY <= 0) return rawRects;

        let curY = state.imgH - offY;
        for (let r = 0; r < rows; r++) {
            let curX = offX;
            for (let c = 0; c < cols; c++) {
                rawRects.push({ x: curX, y: curY - szY, w: szX, h: szY });
                curX += szX + pdX;
            }
            curY -= (szY + pdY);
        }
    }
    return rawRects;
}

function updatePreview() {
    const panel = document.getElementById('slice-dropdown');
    if (panel.classList.contains('hidden')) {
        state.slicerPreviewRects = [];
        emit('workspace:update');
        return;
    }

    const type = document.getElementById('slice-type').value;
    if (type === 'automatic') {
        state.slicerPreviewRects = [];
        emit('workspace:update');
        return;
    }

    state.slicerPreviewRects = getGridRects(type);
    emit('workspace:update');
}

export function setupSlicerEvents() {
    const btnMenu = document.getElementById('btn-slice-menu');
    const panel = document.getElementById('slice-dropdown');
    const typeSelect = document.getElementById('slice-type');
    
    const panelSize = document.getElementById('slice-grid-size-panel');
    const panelCount = document.getElementById('slice-grid-count-panel');
    const panelEmpty = document.getElementById('slice-keep-empty-panel');

    const pivotSelect = document.getElementById('slice-pivot');
    const customPivotPanel = document.getElementById('slice-custom-pivot');
    const btnExecute = document.getElementById('btn-execute-slice');
    const methodSelect = document.getElementById('slice-method');
    const pxInput = document.getElementById('slice-px');
    const pyInput = document.getElementById('slice-py');
    const btnPivotUnit = document.getElementById('slice-btn-pivot-unit');

    let slicerPivotUnitMode = 'normalized';

    const inputIds = ['sz-px', 'sz-py', 'sz-ox', 'sz-oy', 'sz-pdx', 'sz-pdy', 'ct-c', 'ct-r', 'ct-ox', 'ct-oy', 'ct-pdx', 'ct-pdy'];
    inputIds.forEach(id => {
        document.getElementById(id).addEventListener('input', updatePreview);
    });

    btnMenu.addEventListener('click', () => {
        panel.classList.toggle('hidden');
        updatePreview();
    });

    document.addEventListener('mousedown', (e) => {
        if (!panel.classList.contains('hidden')) {
            if (!panel.contains(e.target) && !btnMenu.contains(e.target)) {
                panel.classList.add('hidden');
                updatePreview();
            }
        }
    });

    typeSelect.addEventListener('change', (e) => {
        panelSize.classList.add('hidden');
        panelCount.classList.add('hidden');
        panelEmpty.classList.add('hidden');

        if (e.target.value === 'grid_size') {
            panelSize.classList.remove('hidden');
            panelEmpty.classList.remove('hidden');
        } else if (e.target.value === 'grid_count') {
            panelCount.classList.remove('hidden');
            panelEmpty.classList.remove('hidden');
        }
        updatePreview();
    });

    pivotSelect.addEventListener('change', (e) => {
        if (e.target.value === "9") {
            customPivotPanel.classList.remove('hidden');
        } else {
            customPivotPanel.classList.add('hidden');
        }
    });

    btnPivotUnit.addEventListener('click', () => {
        slicerPivotUnitMode = slicerPivotUnitMode === 'normalized' ? 'pixels' : 'normalized';
        btnPivotUnit.textContent = slicerPivotUnitMode === 'normalized' ? 'Normalized' : 'Pixels';
        pxInput.step = slicerPivotUnitMode === 'normalized' ? '0.01' : '1';
        pyInput.step = slicerPivotUnitMode === 'normalized' ? '0.01' : '1';
        
        if (slicerPivotUnitMode === 'pixels') {
            pxInput.value = 0;
            pyInput.value = 0;
        } else {
            pxInput.value = 0.5;
            pyInput.value = 0.5;
        }
    });

    btnExecute.addEventListener('click', () => {
        if (!state.imgObj) return;

        const type = typeSelect.value;
        const method = methodSelect.value;
        const pivotType = parseInt(pivotSelect.value);
        const keepEmpty = document.getElementById('slice-keep-empty').checked;

        let rawRects = [];

        if (type === 'automatic') {
            rawRects = findIslands(state.imgObj);
        } else {
            rawRects = getGridRects(type);
        }

        if (!keepEmpty && type !== 'automatic' && rawRects.length > 0) {
            const offCvs = document.createElement('canvas');
            const oCtx = offCvs.getContext('2d', { willReadFrequently: true });
            
            rawRects = rawRects.filter(r => {
                if (r.w <= 0 || r.h <= 0) return false;
                
                const intX = Math.floor(r.x);
                const intW = Math.ceil(r.x + r.w) - intX; 
                const cY = state.imgH - r.y - r.h;
                const intY = Math.floor(cY);
                const intH = Math.ceil(cY + r.h) - intY;

                if (intW <= 0 || intH <= 0) return false;

                offCvs.width = intW;
                offCvs.height = intH;
                oCtx.clearRect(0, 0, intW, intH);
                oCtx.drawImage(state.imgObj, intX, intY, intW, intH, 0, 0, intW, intH);
                
                const data = oCtx.getImageData(0, 0, intW, intH).data;
                for (let i = 3; i < data.length; i += 4) {
                    if (data[i] > 0) return true;
                }
                return false; 
            });
        }

        if (method === 'delete') {
            state.slices = [];
            state.selectedSlices = [];
        }

        const baseName = state.currentFileName.replace(/\.[^/.]+$/, "");
        let idx = 0;
        const getNextName = () => {
            while (state.slices.some(s => s.name === `${baseName}_${idx}`)) idx++;
            return `${baseName}_${idx}`;
        };

        rawRects.forEach(rect => {
            if (method === 'safe') {
                const hasOverlap = state.slices.some(s => isIntersecting(rect, s));
                if (hasOverlap) return;
            }

            let finalPivotX = 0.5;
            let finalPivotY = 0.5;

            if (pivotType === 9) {
                let inPx = parseFloat(pxInput.value);
                inPx = isNaN(inPx) ? 0 : inPx;
                let inPy = parseFloat(pyInput.value);
                inPy = isNaN(inPy) ? 0 : inPy;

                if (slicerPivotUnitMode === 'pixels') {
                    finalPivotX = rect.w !== 0 ? inPx / rect.w : 0.5;
                    finalPivotY = rect.h !== 0 ? inPy / rect.h : 0.5;
                } else {
                    finalPivotX = inPx;
                    finalPivotY = inPy;
                }
            } else if (alignMap[pivotType]) {
                finalPivotX = alignMap[pivotType].x;
                finalPivotY = alignMap[pivotType].y;
            }

            state.slices.push({
                name: getNextName(),
                x: rect.x,
                y: rect.y,
                w: rect.w,
                h: rect.h,
                border: { l: 0, b: 0, r: 0, t: 0 },
                pivot: { x: finalPivotX, y: finalPivotY }
            });
        });

        state.slicerPreviewRects = [];
        panel.classList.add('hidden');
        commitHistory();
        emit('workspace:update');
    });
}