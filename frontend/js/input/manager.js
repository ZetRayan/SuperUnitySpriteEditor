// ============================================================================
// --- frontend/js/input/manager.js ---
//
// ROLE: Input Subsystem Coordinator
//
// DESCRIPTION:
// Bootstraps and registers event listeners for mouse actions, keyboard hotkeys, 
// and auto-slicer controls.
//
// FUNCTIONS & EXPORTS:
// 1. InputManager.init()
//    Initializes all input handlers.
// ============================================================================

import { setupMouseEvents } from './mouse.js';
import { setupKeyboardEvents } from './keyboard.js';
import { setupSlicerEvents } from './slicer.js';

export const InputManager = {
    init() {
        setupMouseEvents();
        setupKeyboardEvents();
        setupSlicerEvents();
    }
};