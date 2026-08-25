// ============================================================================
// --- frontend/js/core/state.js ---
//
// ROLE: Global Reactive State Store
//
// DESCRIPTION:
// Single source of truth for the entire client application. Holds runtime data 
// for open tabs, active document viewport (pan, zoom), sprite slices, selection, 
// undo/redo stacks, toolbar states, input interaction flags, and animator controls.
//
// FUNCTIONS & EXPORTS:
// 1. state (Object)
//    Primary state container shared across modules.
// ============================================================================

export const state = {
    tabs: [],
    activeTabIndex: -1,

    language: 'en',
    isWebMode: true,

    translateX: 0, 
    translateY: 0, 
    scale: 1,
    currentFileName: "", 
    filePath: "", 
    initialMetaText: "", 
    currentMetaText: "", 
    slices: [],
    selectedSlices: [], 
    dragCache: [],
    history: [],
    historyIndex: -1,
    imgObj: null,
    imgW: 0, 
    imgH: 0,

    showAlphaChannel: false,
    showLabels: true,
    gridX: 1,
    gridY: 1,
    snapToGrid: false,
    showOrder: false,
    gridColor: '#ffffff', 
    gridThickness: 1,
    showGrid: false,
    lockNames: false,
    lockRects: false,
    lockBorders: false,
    lockPivots: false,
    allowSliceCreation: true,

    isDragging: false,
    startX: 0, 
    startY: 0,
    isSpacePressed: false,
    isCreatingSlice: false,
    createStartX: 0,
    createStartY: 0,
    isDraggingSlice: false,
    dragAction: null, 
    dragStartX: 0,
    dragStartY: 0,
    isDraggingPivot: false,
    pivotLocked: false,
    pivotUnitMode: 'normalized',
    isCtrlPressed: false,
    isDraggingBorder: false,
    dragBorderType: null, 
    isActionMutated: false,
    bgPattern: null,
    hoveredSlice: null,
    slicerPreviewRects: [],
    editorPath: "",
    hoveredPivot: null,  
    hoveredHandle: null,

    animFrames: [],
    animIndex: 0,
    animFps: 12,
    animIsPlaying: false,
    animLastTime: 0,
    animScale: 1,
    animRotateTestActive: false,
    animRotateSpeed: 180, 
    animCurrentRotation: 0 
};