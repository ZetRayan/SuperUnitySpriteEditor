// ============================================================================
// --- frontend/js/io/storage.js ---
//
// ROLE: Persistence & Disk I/O Controller
//
// DESCRIPTION:
// Serializes workspace tabs, zoom levels, camera positions, and modified .meta 
// YAML files to LocalStorage and writes them to disk via backend API endpoints.
//
// FUNCTIONS & EXPORTS:
// 1. saveSettings()
//    Stores camera zoom and pan coordinates per file path in LocalStorage.
//
// 2. loadSettings(defaultX, defaultY, filePath)
//    Retrieves stored camera zoom and pan coordinates for a specific file.
//
// 3. saveSession()
//    Serializes open tabs and slices to LocalStorage and backend storage endpoint.
// ============================================================================

import { state } from '../core/state.js';
import { syncActiveTabToState } from '../core/tabs.js';
import { generateMetaYaml } from '../core/parser.js';
import { emit, on } from '../core/events.js';
import { t } from '../core/i18n.js';

export function saveSettings() {
    if (!state.filePath) return;
    const data = { x: state.translateX, y: state.translateY, s: state.scale };
    const safeKey = btoa(encodeURIComponent(state.filePath));
    localStorage.setItem(`unity_se_${safeKey}`, JSON.stringify(data));
}

export function loadSettings(defaultX, defaultY, filePath) {
    if (!filePath) return { x: defaultX, y: defaultY, s: 1 };
    try {
        const safeKey = btoa(encodeURIComponent(filePath));
        const saved = localStorage.getItem(`unity_se_${safeKey}`);
        if (saved) return JSON.parse(saved);
    } catch (e) {
        console.error("Failed to load settings:", e);
    }
    return { x: defaultX, y: defaultY, s: 1 };
}

export async function saveSession() {
    syncActiveTabToState();
    
    const sessionData = {
        timestamp: Date.now(),
        tabs: state.tabs.map(t => ({
            fileName: t.fileName,
            filePath: t.filePath,
            initialMetaText: t.initialMetaText,
            currentMetaText: t.currentMetaText,
            slices: t.slices,
            translateX: t.translateX,
            translateY: t.translateY,
            scale: t.scale
        })),
        activeTabIndex: state.activeTabIndex
    };
    
    if (window.dualSave) {
        window.dualSave('session', state.tabs.length === 0 ? null : sessionData);
    } else {
        if (state.tabs.length === 0) {
            localStorage.removeItem('use_session');
        } else {
            localStorage.setItem('use_session', JSON.stringify(sessionData));
        }
    }
}

on('workspace:update', () => {
    saveSession();
});

on('file:request_save', async () => {
    if (state.activeTabIndex < 0 || !state.filePath) return;

    try {
        const newMeta = generateMetaYaml(state.currentMetaText, state.slices);
        const basePath = window.location.pathname.replace(/\/$/, "");
        
        const resp = await fetch(`${basePath}/api/save`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                file_path: state.filePath, 
                meta_content: newMeta 
            })
        });

        const res = await resp.json();
        if (res.error) throw new Error(res.error);

        state.currentMetaText = newMeta;
        state.tabs[state.activeTabIndex].currentMetaText = newMeta;
        
        emit('workspace:update');
        emit('notification:show', { message: t.notify.metaSaved, type: 'success' });
    } catch (e) {
        emit('notification:show', { 
            message: `${t.notify.saveError}${e.message}`, 
            type: 'error' 
        });
    }
});