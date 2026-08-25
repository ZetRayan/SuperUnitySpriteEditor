// ============================================================================
// --- frontend/js/core/history.js ---
//
// ROLE: Undo / Redo Time Machine
//
// DESCRIPTION:
// Manages history snapshot stacks for document slices and selection state.
// Allows rolling back (Undo) and advancing forward (Redo) mutations with a 50-step cap.
//
// FUNCTIONS & EXPORTS:
// 1. applyCurrentHistoryState()
//    Restores slice definitions from the current history pointer.
//
// 2. commitHistory()
//    Appends a new state snapshot to the history stack and advances pointer.
//
// 3. undoState() / redoState()
//    Navigates history stack backwards or forwards and applies snapshots.
// ============================================================================

import { state } from './state.js';
import { syncActiveTabToState } from './tabs.js';

export function applyCurrentHistoryState() {
    if (state.historyIndex >= 0 && state.history[state.historyIndex]) {
        try {
            const snap = JSON.parse(state.history[state.historyIndex]);
            state.slices = snap.slices;

            if (snap.selectedNames) {
                state.selectedSlices = state.slices.filter(s => snap.selectedNames.includes(s.name));
            } else {
                state.selectedSlices = [];
            }
        } catch (e) {
            console.error("[History] Snapshot parse error", e);
        }
    }
}

export function commitHistory() {
    if (state.historyIndex < state.history.length - 1) {
        state.history = state.history.slice(0, state.historyIndex + 1);
    }

    const snapshot = {
        slices: state.slices,
        selectedNames: state.selectedSlices.map(s => s.name)
    };

    state.history.push(JSON.stringify(snapshot));
    
    if (state.history.length > 50) {
        state.history.shift();
    } else {
        state.historyIndex++;
    }
    
    syncActiveTabToState();
}

export function undoState() {
    if (state.historyIndex > 0) {
        state.historyIndex--;
        applyCurrentHistoryState();
        syncActiveTabToState();
        return true;
    }
    return false;
}

export function redoState() {
    if (state.historyIndex < state.history.length - 1) {
        state.historyIndex++;
        applyCurrentHistoryState();
        syncActiveTabToState();
        return true;
    }
    return false;
}