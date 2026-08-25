// ============================================================================
// --- frontend/js/ui/manager.js ---
//
// ROLE: UI Subsystem Coordinator
//
// DESCRIPTION:
// Bootstraps and registers event listeners for all UI panels, inspectors, 
// action buttons, sub-toolbar controls, home screen, modals, toast system, 
// and the animation player.
//
// FUNCTIONS & EXPORTS:
// 1. UIManager.init()
//    Asynchronously initializes all UI subsystems during boot.
// ============================================================================

import { initRenderer, draw } from '../render/renderer.js';
import { initAnimator } from '../render/animator.js';
import { initToasts } from './toast.js';
import { loadGlobalSettings, setupSubToolbar } from './settings.js';
import { setupInspectorEvents } from './inspector.js';
import { setupUIListeners, setupHomeEvents, setupActionButtons, setupForgeEvents, setupDragAndDrop } from './ui.js';
import { setupDualSave } from '../io/session.js'; 

export const UIManager = {
    async init() {
        setupDualSave();
        await loadGlobalSettings();
        setupUIListeners();
        setupInspectorEvents();
        setupActionButtons();
        setupForgeEvents();
        setupSubToolbar();
        setupHomeEvents();
        setupDragAndDrop();
        initToasts();
        initAnimator();
    }
};