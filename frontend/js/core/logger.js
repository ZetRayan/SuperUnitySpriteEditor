// ============================================================================
// --- frontend/js/core/logger.js ---
//
// ROLE: Frontend Error Monitor & Relay
//
// DESCRIPTION:
// Intercepts browser console errors, unhandled JS runtime exceptions, and 
// unhandled Promise rejections, relaying them to the backend /api/log endpoint.
//
// FUNCTIONS & EXPORTS:
// 1. initLogger()
//    Installs global window error listeners and wraps console.error.
// ============================================================================

export function initLogger() {
    const sendLog = (level, message) => {
        fetch('/api/log', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ level, message })
        }).catch(() => {});
    };

    const originalError = console.error;
    console.error = function(...args) {
        originalError.apply(console, args);
        
        const msg = args.map(a => {
            if (a instanceof Error) return a.stack || a.message;
            return typeof a === 'object' ? JSON.stringify(a) : a;
        }).join(' ');
        
        sendLog('error', msg);
    };

    window.addEventListener('error', (e) => {
        const msg = `Exception: ${e.message} at ${e.filename}:${e.lineno}`;
        sendLog('error', msg);
    });

    window.addEventListener('unhandledrejection', (e) => {
        const reason = e.reason instanceof Error ? (e.reason.stack || e.reason.message) : e.reason;
        sendLog('error', `Unhandled Promise: ${reason}`);
    });
}