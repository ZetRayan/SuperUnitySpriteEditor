// ============================================================================
// --- frontend/js/main.js ---
//
// ROLE: Application Bootstrap Entry Point
//
// DESCRIPTION:
// Bootstraps the client environment by detecting runtime flags (Desktop vs Web),
// initializing logging, internationalization, UI subsystems, input managers,
// session restoration, and the primary HTML5 canvas renderer.
//
// FUNCTIONS & EXPORTS:
// 1. detectEnvironment()
//    Detects whether the app is running in PyQt desktop host or standalone web.
//
// 2. init()
//    Asynchronous bootstrap orchestrating module initialization sequence.
// ============================================================================

import { state } from './core/state.js';
import { IOManager } from './io/manager.js';
import { UIManager } from './ui/manager.js';
import { InputManager } from './input/manager.js';
import { initRenderer } from './render/renderer.js';
import { initLogger } from './core/logger.js';
import { initI18n } from './core/i18n.js';
import { applyWebModeUI } from './ui/ui.js';

console.log("APP_READY_SIGNAL");

function detectEnvironment() {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('desktop') === '1') {
        state.isWebMode = false;
        window.history.replaceState({}, document.title, window.location.pathname);
    } else {
        state.isWebMode = true;
    }
}

async function init() {
    detectEnvironment();
    if (state.isWebMode) {
        applyWebModeUI();
    }
    
    initLogger();
    await UIManager.init(); 
    InputManager.init();
    await IOManager.init();
    initRenderer();
    IOManager.broadcastStart(state.tabs.length);
    initI18n();

    const globalLoader = document.getElementById('loader-overlay');
    if (globalLoader) {
        globalLoader.classList.add('hidden');
    }
}

window.onload = init;
