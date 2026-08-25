// ============================================================================
// --- frontend/js/io/session.js ---
//
// ROLE: Workspace Session & Recents Manager
//
// DESCRIPTION:
// Manages application session caching, recent files lists, and full document 
// restoration with fallback between backend API endpoints and LocalStorage.
//
// FUNCTIONS & EXPORTS:
// 1. setupSessionListeners()
//    Binds event listeners to track recently opened files.
//
// 2. setupDualSave()
//    Installs global window.dualSave utility with backend API and LocalStorage fallback.
//
// 3. prepareRecoverySession()
//    Pre-fetches cached session payload on app launch.
//
// 4. checkSessionRecovery()
//    Controls visibility of the home screen session recovery button.
//
// 5. recoverSession()
//    Reconstructs open tabs, images, and slices from recovered session payload.
//
// 6. addRecentFile(path)
//    Appends file path to recents list capped at 30 entries.
//
// 7. renderHomeRecents()
//    Renders recent file paths in the home screen sidebar list.
// ============================================================================

import { state } from '../core/state.js';
import { parseSpriteSheet } from '../core/parser.js';
import { createTab, loadTabIntoState } from '../core/tabs.js';
import { emit, on } from '../core/events.js';
import { saveSession } from './storage.js';

window.recoverySessionData = null;

export function setupSessionListeners() {
    if (state.isWebMode) return;
    on('file:opened', (path) => addRecentFile(path));
}

export function setupDualSave() {
    if (state.isWebMode) return;
    window.dualSave = async (key, data) => {
        if (!data) localStorage.removeItem(`use_${key}`);
        else localStorage.setItem(`use_${key}`, JSON.stringify(data));

        try {
            const basePath = window.location.pathname.replace(/\/$/, "") + "/api/session/save";
            await fetch(basePath, {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({ key: key, data: data })
            });
        } catch (e) {}
    };
}

export async function prepareRecoverySession() {
    if (state.isWebMode) return;
    let session = null;

    const devBackup = sessionStorage.getItem('dev_reload_backup');
    if (devBackup) {
        try { session = JSON.parse(devBackup); } catch (e) {}
        sessionStorage.removeItem('dev_reload_backup'); 
    }

    if (!session) {
        try {
            const basePath = window.location.pathname.replace(/\/$/, "") + "/api/session/load?key=session";
            const resp = await fetch(basePath);
            if (resp.ok) {
                const res = await resp.json();
                if (res.session) session = res.session;
            }
        } catch (e) {}
    }
    if (!session) {
        const sessionStr = localStorage.getItem('use_session');
        if (sessionStr) {
            try { session = JSON.parse(sessionStr); } catch (e) {}
        }
    }

    if (session && session.tabs && session.tabs.length > 0) {
        window.recoverySessionData = session;
        window.dualSave('session', null);
    }
}

export function checkSessionRecovery() {
    if (state.isWebMode) return;
    const btn = document.getElementById('btn-home-recover');
    if (btn) btn.classList.toggle('hidden', !window.recoverySessionData);
}

export async function recoverSession() {
    if (state.isWebMode) return;
    if (!window.recoverySessionData) return;
    const session = window.recoverySessionData;
    window.recoverySessionData = null;
    checkSessionRecovery();

    state.tabs = [];
    state.activeTabIndex = -1;
    state.slices = [];
    state.imgObj = null;

    const sessionTimestamp = session.timestamp || 0;

    for (const t of session.tabs) {
        try {
            const basePath = window.location.pathname.replace(/\/$/, "") + "/api/load";
            const resp = await fetch(`${basePath}?file=${encodeURIComponent(t.filePath)}`);
            const res = await resp.json();
            
            let finalSlices = t.slices;
            let finalMeta = t.currentMetaText;

            if (res.meta_mtime && res.meta_mtime > sessionTimestamp) {
                finalSlices = parseSpriteSheet(res.meta_content);
                finalMeta = res.meta_content;
            }

            await new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = () => {
                    createTab(t.fileName, t.filePath, img, t.initialMetaText, finalSlices);
                    const nt = state.tabs[state.tabs.length - 1];
                    nt.currentMetaText = finalMeta;
                    nt.translateX = t.translateX; 
                    nt.translateY = t.translateY; 
                    nt.scale = t.scale;
                    resolve();
                };
                img.onerror = reject;
                img.src = res.img_src;
            });
        } catch(e) {
            console.error(`[Session] Failed to recover tab for ${t.filePath}`, e);
        }
    }
    
    if (state.tabs.length > 0) {
        loadTabIntoState(session.activeTabIndex);
        emit('home:toggle', false);
        emit('workspace:update');
        saveSession();
    } else {
        emit('workspace:update');
    }
}

export function addRecentFile(path) {
    if (state.isWebMode) return;
    try {
        let recents = JSON.parse(localStorage.getItem('use_recents') || '[]');
        recents = recents.filter(p => p !== path);
        recents.unshift(path);
        
        if (recents.length > 30) recents = recents.slice(0, 30);
        window.dualSave('recents', recents);
    } catch (e) {}
}

export async function renderHomeRecents() {
    if (state.isWebMode) return;
    const list = document.getElementById('home-recent-list');
    if (!list) return;
    
    let recents = null;
    try {
        const resp = await fetch(window.location.pathname.replace(/\/$/, "") + "/api/session/load?key=recents");
        const res = await resp.json();
        recents = res.session;
    } catch (e) {}

    if (!recents) recents = JSON.parse(localStorage.getItem('use_recents') || '[]');
    else localStorage.setItem('use_recents', JSON.stringify(recents));

    list.innerHTML = recents.length ? '' : '<li style="color: #666; padding: 10px; text-align: center;">No recent files</li>';
    
    recents.forEach(path => {
        const li = document.createElement('li');
        li.className = 'home-recent-item';
        li.textContent = path;
        li.onclick = () => emit('file:request_load', { path });
        list.appendChild(li);
    });
}