// ============================================================================
// --- frontend/js/ui/settings.js ---
//
// ROLE: Global Preferences & Sub-Toolbar Controller
//
// DESCRIPTION:
// Manages loading, saving, and applying user settings (grid properties, snapping, 
// label/order visibility, alpha channel, lock flags, language, and external editor path).
//
// FUNCTIONS & EXPORTS:
// 1. loadGlobalSettings()
//    Loads preferences from the backend API or LocalStorage and applies to state and UI.
//
// 2. saveGlobalSettings()
//    Persists current visual preferences to dual storage.
//
// 3. setupSubToolbar()
//    Binds click and input listeners to toolbar buttons, locks, and grid dropdown.
// ============================================================================

import { state } from '../core/state.js';
import { emit } from '../core/events.js';
import { setLanguage } from '../core/i18n.js';

export async function loadGlobalSettings() {
    try {
        let prefs = null;

        try {
            const basePath = window.location.pathname.replace(/\/$/, "");
            const resp = await fetch(`${basePath}/api/session/load?key=prefs`);
            if (resp.ok) {
                const res = await resp.json();
                if (res.session) prefs = res.session;
            }
        } catch (e) {
            console.warn("[Settings] Backend unavailable, falling back to LocalStorage...");
        }

        if (!prefs) {
            prefs = JSON.parse(localStorage.getItem('use_prefs') || '{}');
        }

        if (prefs.showAlphaChannel !== undefined) state.showAlphaChannel = prefs.showAlphaChannel;
        if (prefs.showLabels !== undefined) state.showLabels = prefs.showLabels;
        if (prefs.showOrder !== undefined) state.showOrder = prefs.showOrder;
        if (prefs.snapToGrid !== undefined) state.snapToGrid = prefs.snapToGrid;
        if (prefs.showGrid !== undefined) state.showGrid = prefs.showGrid;
        if (prefs.gridX !== undefined) state.gridX = prefs.gridX;
        if (prefs.gridY !== undefined) state.gridY = prefs.gridY;
        if (prefs.gridColor !== undefined) state.gridColor = prefs.gridColor;
        if (prefs.gridThickness !== undefined) state.gridThickness = prefs.gridThickness;
        if (prefs.pivotUnitMode !== undefined) state.pivotUnitMode = prefs.pivotUnitMode;
        if (prefs.editorPath !== undefined) state.editorPath = prefs.editorPath;
        if (prefs.language !== undefined) state.language = prefs.language;

        setLanguage(state.language);
        document.querySelectorAll('.lang-btn').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-lang') === state.language);
        });

        const tbAlpha = document.getElementById('btn-toggle-alpha');
        const tbLabels = document.getElementById('btn-toggle-labels');
        const tbOrder = document.getElementById('btn-toggle-order');
        const tbSnap = document.getElementById('btn-toggle-snap');
        const gridShowToggle = document.getElementById('grid-show-toggle');
        
        const gridX = document.getElementById('ui-grid-x');
        const gridY = document.getElementById('ui-grid-y');
        const gridColor = document.getElementById('grid-color');
        const gridThickness = document.getElementById('grid-thickness');

        if (tbAlpha) tbAlpha.classList.toggle('active', state.showAlphaChannel);
        if (tbLabels) tbLabels.classList.toggle('active', state.showLabels);
        if (tbOrder) tbOrder.classList.toggle('active', state.showOrder);
        if (tbSnap) tbSnap.classList.toggle('active', state.snapToGrid);
        if (gridShowToggle) gridShowToggle.checked = state.showGrid;

        const uiProps = {
            name: document.getElementById('prop-name'),
            btnFit: document.getElementById('btn-fit'),
            btnTrim: document.getElementById('btn-trim')
        };

        if (uiProps.name) uiProps.name.disabled = state.lockNames;
        if (uiProps.btnFit) uiProps.btnFit.disabled = state.lockRects;
        if (uiProps.btnTrim) uiProps.btnTrim.disabled = state.lockRects;

        if (gridX) gridX.value = state.gridX;
        if (gridY) gridY.value = state.gridY;
        if (gridColor) gridColor.value = state.gridColor;
        if (gridThickness) gridThickness.value = state.gridThickness;
        
    } catch (e) {
        console.error("[Settings] Critical error loading preferences", e);
    }
}

export function saveGlobalSettings() {
    const prefs = {
        showAlphaChannel: state.showAlphaChannel,
        showLabels: state.showLabels,
        showOrder: state.showOrder,
        snapToGrid: state.snapToGrid,
        showGrid: state.showGrid,
        gridX: state.gridX,
        gridY: state.gridY,
        gridColor: state.gridColor,
        gridThickness: state.gridThickness,
        pivotUnitMode: state.pivotUnitMode,
        editorPath: state.editorPath,
        language: state.language
    };

    if (window.dualSave) {
        window.dualSave('prefs', prefs);
    } else {
        localStorage.setItem('use_prefs', JSON.stringify(prefs));
    }
}

export function setupSubToolbar() {
    const tbAlpha = document.getElementById('btn-toggle-alpha');
    const tbLabels = document.getElementById('btn-toggle-labels');
    const tbOrder = document.getElementById('btn-toggle-order');
    const tbSnap = document.getElementById('btn-toggle-snap');
    const gridShowToggle = document.getElementById('grid-show-toggle');
    const btnGridSettings = document.getElementById('btn-grid-settings');
    const gridDropdown = document.getElementById('grid-dropdown');
    
    const gridX = document.getElementById('ui-grid-x');
    const gridY = document.getElementById('ui-grid-y');
    const gridColor = document.getElementById('grid-color');
    const gridThickness = document.getElementById('grid-thickness');

    if (tbAlpha) {
        tbAlpha.addEventListener('click', (e) => {
            state.showAlphaChannel = !state.showAlphaChannel;
            e.currentTarget.classList.toggle('active', state.showAlphaChannel);
            saveGlobalSettings();
            emit('workspace:update'); 
        });
    }

    if (tbLabels) {
        tbLabels.addEventListener('click', (e) => {
            state.showLabels = !state.showLabels;
            e.currentTarget.classList.toggle('active', state.showLabels);
            saveGlobalSettings();
            emit('workspace:update'); 
        });
    }
    
    if (tbOrder) {
        tbOrder.addEventListener('click', (e) => {
            state.showOrder = !state.showOrder;
            e.currentTarget.classList.toggle('active', state.showOrder);
            saveGlobalSettings();
            emit('workspace:update');
        });
    }

    if (tbSnap) {
        tbSnap.addEventListener('click', (e) => {
            state.snapToGrid = !state.snapToGrid;
            e.currentTarget.classList.toggle('active', state.snapToGrid);
            saveGlobalSettings();
            emit('workspace:update');
        });
    }

    if (gridShowToggle) {
        gridShowToggle.addEventListener('change', (e) => {
            state.showGrid = e.target.checked;
            saveGlobalSettings();
            emit('workspace:update');
        });
    }

    if (btnGridSettings && gridDropdown) {
        btnGridSettings.addEventListener('click', () => gridDropdown.classList.toggle('hidden'));
        
        document.addEventListener('mousedown', (e) => {
            if (!gridDropdown.classList.contains('hidden') && !gridDropdown.contains(e.target) && e.target !== btnGridSettings) {
                gridDropdown.classList.add('hidden');
            }
        });
    }

    if (gridX) {
        gridX.addEventListener('change', (e) => {
            state.gridX = parseFloat(e.target.value) || 1;
            saveGlobalSettings();
            emit('workspace:update');
        });
    }

    if (gridY) {
        gridY.addEventListener('change', (e) => {
            state.gridY = parseFloat(e.target.value) || 1;
            saveGlobalSettings();
            emit('workspace:update');
        });
    }

    if (gridColor) {
        gridColor.addEventListener('input', (e) => {
            state.gridColor = e.target.value;
            saveGlobalSettings();
            emit('workspace:update');
        });
    }

    if (gridThickness) {
        gridThickness.addEventListener('input', (e) => {
            state.gridThickness = parseFloat(e.target.value) || 1;
            saveGlobalSettings();
            emit('workspace:update');
        });
    }

    const tbCreate = document.getElementById('btn-toggle-create');
    if (tbCreate) {
        tbCreate.addEventListener('click', (e) => {
            state.allowSliceCreation = !state.allowSliceCreation;
            e.currentTarget.classList.toggle('active', state.allowSliceCreation);
        });
    }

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

    const tbNames = document.getElementById('btn-toggle-names');
    if (tbNames) {
        tbNames.addEventListener('click', (e) => {
            state.lockNames = !state.lockNames;
            e.currentTarget.classList.toggle('active', state.lockNames);
            if (uiProps.name) uiProps.name.disabled = state.lockNames;
            emit('workspace:update');
        });
    }

    const tbRects = document.getElementById('btn-toggle-rects');
    if (tbRects) {
        tbRects.addEventListener('click', (e) => {
            state.lockRects = !state.lockRects;
            e.currentTarget.classList.toggle('active', state.lockRects);
            
            if (uiProps.x) uiProps.x.disabled = state.lockRects;
            if (uiProps.y) uiProps.y.disabled = state.lockRects;
            if (uiProps.w) uiProps.w.disabled = state.lockRects;
            if (uiProps.h) uiProps.h.disabled = state.lockRects;

            if (uiProps.btnFit) uiProps.btnFit.disabled = state.lockRects;
            if (uiProps.btnTrim) uiProps.btnTrim.disabled = state.lockRects;
            
            emit('workspace:update');
        });
    }

    const tbBorders = document.getElementById('btn-toggle-borders');
    if (tbBorders) {
        tbBorders.addEventListener('click', (e) => {
            state.lockBorders = !state.lockBorders;
            e.currentTarget.classList.toggle('active', state.lockBorders);
            
            if (uiProps.bl) uiProps.bl.disabled = state.lockBorders;
            if (uiProps.bb) uiProps.bb.disabled = state.lockBorders;
            if (uiProps.br) uiProps.br.disabled = state.lockBorders;
            if (uiProps.bt) uiProps.bt.disabled = state.lockBorders;
            
            emit('workspace:update');
        });
    }

    const tbPivots = document.getElementById('btn-toggle-pivots');
    if (tbPivots) {
        tbPivots.addEventListener('click', (e) => {
            state.lockPivots = !state.lockPivots;
            e.currentTarget.classList.toggle('active', state.lockPivots);
            
            if (uiProps.px) uiProps.px.disabled = state.lockPivots;
            if (uiProps.py) uiProps.py.disabled = state.lockPivots;
            if (uiProps.align) uiProps.align.disabled = state.lockPivots;

            if (uiProps.pivotLock) {
                uiProps.pivotLock.disabled = state.lockPivots;
                if (state.lockPivots) {
                    uiProps.pivotLock.checked = true;
                    state.pivotLocked = true;
                }
            }
            emit('workspace:update');
        });
    }

    document.querySelectorAll('.lang-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const lang = e.currentTarget.getAttribute('data-lang');
            state.language = lang;
            setLanguage(lang);
            saveGlobalSettings();
            document.querySelectorAll('.lang-btn').forEach(b => {
                b.classList.toggle('active', b.getAttribute('data-lang') === lang);
            });
        });
    });
}
