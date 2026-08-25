// ============================================================================
// --- frontend/js/ui/inspector.js ---
//
// ROLE: Properties Inspector Controller
//
// DESCRIPTION:
// Controls the properties side panel for inspected sprite slices. Updates position, 
// dimension, border, pivot, alignment, trim, and fit values in real-time with 
// support for normalized/pixel unit toggles and multi-selection batch updates.
//
// FUNCTIONS & EXPORTS:
// 1. updateInspectorUI()
//    Populates input fields from current slice selection while preserving user focus.
//
// 2. setupInspectorEvents()
//    Binds change and input events to slice property fields and mutation buttons.
// ============================================================================

import { state } from '../core/state.js';
import { commitHistory } from '../core/history.js';
import { executeTrim, executeFit } from '../core/actions.js';
import { emit } from '../core/events.js';

const inspector = document.getElementById('inspector');

const alignMap = {
    0: {x: 0.5, y: 0.5}, 1: {x: 0.0, y: 1.0}, 2: {x: 0.5, y: 1.0}, 
    3: {x: 1.0, y: 1.0}, 4: {x: 0.0, y: 0.5}, 5: {x: 1.0, y: 0.5}, 
    6: {x: 0.0, y: 0.0}, 7: {x: 0.5, y: 0.0}, 8: {x: 1.0, y: 0.0}  
};

const uiProps = {
    name: document.getElementById('prop-name'),
    x: document.getElementById('prop-x'),
    y: document.getElementById('prop-y'),
    w: document.getElementById('prop-w'),
    h: document.getElementById('prop-h'),
    bl: document.getElementById('prop-bl'),
    bb: document.getElementById('prop-bb'),
    br: document.getElementById('prop-br'),
    bt: document.getElementById('prop-bt'),
    px: document.getElementById('prop-px'),
    py: document.getElementById('prop-py'),
    align: document.getElementById('prop-align'),
    pivotLock: document.getElementById('prop-pivot-lock'),
    btnTrim: document.getElementById('btn-trim'),
    btnFit: document.getElementById('btn-fit'),
    btnPivotUnit: document.getElementById('btn-pivot-unit')
};

const setUI = (el, val) => {
    if (document.activeElement !== el && el) el.value = val;
};

const getCommon = (propFn) => {
    if (state.selectedSlices.length === 0) return '';
    const first = propFn(state.selectedSlices[0]);
    return state.selectedSlices.every(slice => propFn(slice) === first) ? first : '';
};

export function updateInspectorUI() {
    if (!inspector) return;

    if (state.selectedSlices.length === 0) {
        inspector.classList.add('hidden');
        return;
    }
    inspector.classList.remove('hidden');
    
    const isMulti = state.selectedSlices.length > 1;
    const s = state.selectedSlices[0];

    ['x', 'y', 'w', 'h'].forEach(key => {
        setUI(uiProps[key], isMulti ? getCommon(sl => parseFloat(sl[key].toFixed(4))) : parseFloat(s[key].toFixed(4)));
    });

    setUI(uiProps.name, isMulti ? '' : s.name);

    setUI(uiProps.bl, isMulti ? getCommon(sl => parseFloat(sl.border.l.toFixed(4))) : parseFloat(s.border.l.toFixed(4)));
    setUI(uiProps.bb, isMulti ? getCommon(sl => parseFloat(sl.border.b.toFixed(4))) : parseFloat(s.border.b.toFixed(4)));
    setUI(uiProps.br, isMulti ? getCommon(sl => parseFloat(sl.border.r.toFixed(4))) : parseFloat(s.border.r.toFixed(4)));
    setUI(uiProps.bt, isMulti ? getCommon(sl => parseFloat(sl.border.t.toFixed(4))) : parseFloat(s.border.t.toFixed(4)));

    if (uiProps.btnPivotUnit) uiProps.btnPivotUnit.textContent = state.pivotUnitMode === 'normalized' ? 'Normalized' : 'Pixels';
    if (uiProps.px) uiProps.px.step = state.pivotUnitMode === 'normalized' ? '0.01' : '1';
    if (uiProps.py) uiProps.py.step = state.pivotUnitMode === 'normalized' ? '0.01' : '1';

    if (state.pivotUnitMode === 'normalized') {
        const commonPx = isMulti ? getCommon(sl => parseFloat(sl.pivot.x.toFixed(4))) : parseFloat(s.pivot.x.toFixed(4));
        const commonPy = isMulti ? getCommon(sl => parseFloat(sl.pivot.y.toFixed(4))) : parseFloat(s.pivot.y.toFixed(4));
        setUI(uiProps.px, commonPx);
        setUI(uiProps.py, commonPy);
    } else {
        const commonPx = isMulti ? getCommon(sl => parseFloat((sl.pivot.x * sl.w).toFixed(4))) : parseFloat((s.pivot.x * s.w).toFixed(4));
        const commonPy = isMulti ? getCommon(sl => parseFloat((sl.pivot.y * sl.h).toFixed(4))) : parseFloat((s.pivot.y * s.h).toFixed(4));
        setUI(uiProps.px, commonPx);
        setUI(uiProps.py, commonPy);
    }

    let foundKey = "9";
    for (const [key, val] of Object.entries(alignMap)) {
        if (state.selectedSlices.every(sl => Math.abs(sl.pivot.x - val.x) < 0.0001 && Math.abs(sl.pivot.y - val.y) < 0.0001)) {
            foundKey = key;
            break;
        }
    }
    setUI(uiProps.align, foundKey);
}

export function setupInspectorEvents() {
    uiProps.btnPivotUnit?.addEventListener('click', () => {
        state.pivotUnitMode = state.pivotUnitMode === 'normalized' ? 'pixels' : 'normalized';
        emit('workspace:update');
    });

    uiProps.btnTrim?.addEventListener('click', () => {
        if (executeTrim()) {
            commitHistory();
            emit('workspace:update');
        }
    });

    uiProps.btnFit?.addEventListener('click', () => {
        if (executeFit()) {
            commitHistory();
            emit('workspace:update');
        }
    });

    uiProps.pivotLock?.addEventListener('change', (e) => {
        state.pivotLocked = e.target.checked;
    });

    uiProps.align?.addEventListener('change', (e) => {
        if (state.selectedSlices.length === 0) return;
        const val = parseInt(e.target.value);
        if (val !== 9 && alignMap[val]) {
            state.selectedSlices.forEach(slice => {
                slice.pivot.x = alignMap[val].x;
                slice.pivot.y = alignMap[val].y;
            });
            commitHistory();
            emit('workspace:update');
        }
    });

    Object.keys(uiProps).forEach(key => {
        if (key === 'align' || key === 'pivotLock' || key === 'btnTrim' || key === 'btnFit' || key === 'btnPivotUnit') return;
        if (!uiProps[key]) return;

        uiProps[key].addEventListener('change', () => {
            if (state.selectedSlices.length > 0) commitHistory();
        });
        
        uiProps[key].addEventListener('input', (e) => {
            if (state.selectedSlices.length === 0) return;
            const isMulti = state.selectedSlices.length > 1;
            let val = e.target.value;

            state.selectedSlices.forEach((slice, idx) => {
                if (key === 'name') {
                    slice.name = isMulti ? `${val}_${idx}` : val;
                } else if (['px', 'py'].includes(key)) {
                    let parsedVal = parseFloat(val);
                    let safeVal = isNaN(parsedVal) ? 0 : parsedVal;
                    if (state.pivotUnitMode === 'normalized') {
                        slice.pivot[key === 'px' ? 'x' : 'y'] = safeVal;
                    } else {
                        const dimension = key === 'px' ? slice.w : slice.h;
                        slice.pivot[key === 'px' ? 'x' : 'y'] = dimension !== 0 ? safeVal / dimension : 0.5;
                    }
                } else if (['bl', 'bb', 'br', 'bt'].includes(key)) {
                    let parsedVal = parseFloat(val);
                    let safeVal = isNaN(parsedVal) ? 0 : parsedVal;
                    const borderMap = { bl: 'l', bb: 'b', br: 'r', bt: 't' };
                    slice.border[borderMap[key]] = safeVal;
                } else if (['x', 'y', 'w', 'h'].includes(key)) {
                    let parsedVal = parseFloat(val);
                    let safeVal = isNaN(parsedVal) ? 0 : parsedVal;

                    const oldAbsX = slice.x + slice.w * slice.pivot.x;
                    const oldAbsY = slice.y + slice.h * slice.pivot.y;

                    slice[key] = safeVal;

                    if (slice.border.l > slice.w) slice.border.l = slice.w;
                    if (slice.border.r > slice.w - slice.border.l) slice.border.r = Math.max(0, slice.w - slice.border.l);
                    if (slice.border.t > slice.h) slice.border.t = slice.h;
                    if (slice.border.b > slice.h - slice.border.t) slice.border.b = Math.max(0, slice.h - slice.border.t);

                    if (state.pivotLocked) {
                        slice.pivot.x = slice.w !== 0 ? (oldAbsX - slice.x) / slice.w : 0.5;
                        slice.pivot.y = slice.h !== 0 ? (oldAbsY - slice.y) / slice.h : 0.5;
                    }
                }
            });
            emit('workspace:update'); 
        });
    });
}