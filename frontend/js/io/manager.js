// ============================================================================
// --- frontend/js/io/manager.js ---
//
// ROLE: Input/Output Subsystem Coordinator
//
// DESCRIPTION:
// Coordinates session persistence, dual-save strategies (API + LocalStorage), 
// session recovery bootstrap, and file loader event bindings.
//
// FUNCTIONS & EXPORTS:
// 1. IOManager.init()
//    Initializes session listeners, dual-save hooks, and loads recovery cache.
//
// 2. IOManager.broadcastStart(tabCount)
//    Emits initial event to reveal home screen or load active document workspace.
// ============================================================================

import { emit } from '../core/events.js';
import { setupSessionListeners, setupDualSave, prepareRecoverySession } from './session.js';
import { setupLoaderListeners } from './loader.js';

export const IOManager = {
    async init() {
        setupSessionListeners();
        setupLoaderListeners();
        setupDualSave();
        await prepareRecoverySession();
    },

    broadcastStart(tabCount) {
        if (tabCount === 0) {
            emit('home:toggle', true);
        } else {
            emit('workspace:update');
        }
    }
};