// ============================================================================
// --- frontend/js/core/tabs.js ---
//
// ROLE: Workspace Document & Tab Life-Cycle Manager
//
// DESCRIPTION:
// Manages the creation, synchronization, switching, and closing of workspace 
// tabs. Synchronizes ephemeral active state back into tab records and restores 
// tab snapshots on focus change.
//
// FUNCTIONS & EXPORTS:
// 1. syncActiveTabToState()
//    Dumps active workspace viewport, slices, and history into current tab object.
//
// 2. loadTabIntoState(index)
//    Populates global runtime state with data from the specified tab index.
//
// 3. createTab(fileName, filePath, imgObj, metaContent, initialSlices, defaultX, defaultY, defaultScale)
//    Instantiates a new tab record or activates existing tab if duplicate path.
//
// 4. removeTab(index)
//    Closes a tab and selects the nearest neighbor or clears workspace.
// ============================================================================

import { state } from './state.js';

export function syncActiveTabToState() {
    if (state.activeTabIndex >= 0 && state.tabs[state.activeTabIndex]) {
        const t = state.tabs[state.activeTabIndex];
        t.translateX = state.translateX;
        t.translateY = state.translateY;
        t.scale = state.scale;
        t.slices = state.slices;
        t.selectedSlices = state.selectedSlices;
        t.history = state.history;
        t.historyIndex = state.historyIndex;
        t.imgObj = state.imgObj;
        t.currentMetaText = state.currentMetaText;
    }
}

export function loadTabIntoState(index) {
    if (index < 0 || index >= state.tabs.length) return;
    const t = state.tabs[index];
    state.activeTabIndex = index;
    
    state.currentFileName = t.fileName;
    state.filePath = t.filePath;
    state.initialMetaText = t.initialMetaText;
    state.currentMetaText = t.currentMetaText;
    state.imgObj = t.imgObj;
    state.imgW = t.imgW;
    state.imgH = t.imgH;
    state.translateX = t.translateX;
    state.translateY = t.translateY;
    state.scale = t.scale;
    state.slices = t.slices;
    state.selectedSlices = t.selectedSlices;
    state.history = t.history;
    state.historyIndex = t.historyIndex;
    
    state.hoveredSlice = null;
    state.isDraggingSlice = false;
    state.isDraggingPivot = false;
    state.isDraggingBorder = false;
    state.dragCache = [];
}

export function createTab(fileName, filePath, imgObj, metaContent, initialSlices, defaultX = 0, defaultY = 0, defaultScale = 1) {
    const existingIndex = state.tabs.findIndex(t => 
        (filePath && t.filePath === filePath) || (!filePath && t.fileName === fileName)
    );

    if (existingIndex !== -1) {
        syncActiveTabToState();
        loadTabIntoState(existingIndex);
        return; 
    }

    syncActiveTabToState();

    const initialSnapshot = JSON.stringify({
        slices: initialSlices || [],
        selectedNames: []
    });

    const newTab = {
        fileName: fileName,
        filePath: filePath,
        initialMetaText: metaContent,
        currentMetaText: metaContent,
        imgObj: imgObj,
        imgW: imgObj ? imgObj.width : 0,
        imgH: imgObj ? imgObj.height : 0,
        translateX: defaultX,
        translateY: defaultY,
        scale: defaultScale, 
        slices: initialSlices || [],
        selectedSlices: [],
        history: [initialSnapshot],
        historyIndex: 0
    };

    state.tabs.push(newTab);
    loadTabIntoState(state.tabs.length - 1);
}

export function removeTab(index) {
    if (index < 0 || index >= state.tabs.length) return;
    
    state.tabs.splice(index, 1);
    
    if (state.tabs.length === 0) {
        state.activeTabIndex = -1;
        state.currentFileName = "";
        state.filePath = "";
        state.initialMetaText = "";
        state.currentMetaText = "";
        state.imgObj = null;
        state.imgW = 0;
        state.imgH = 0;
        state.translateX = 0;
        state.translateY = 0;
        state.scale = 1;
        state.slices = [];
        state.selectedSlices = [];
        state.history = [];
        state.historyIndex = -1;
        state.animFrames = [];
    } else {
        const nextIndex = Math.min(index, state.tabs.length - 1);
        loadTabIntoState(nextIndex);
    }
}