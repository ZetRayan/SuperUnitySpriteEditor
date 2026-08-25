// ============================================================================
// --- frontend/js/ui/toast.js ---
//
// ROLE: Toast Notification System
//
// DESCRIPTION:
// Manages non-blocking floating toast notifications. Implements smart pause/resume 
// timer logic based on window focus to ensure notifications are seen.
//
// FUNCTIONS & EXPORTS:
// 1. initToasts()
//    Subscribes to 'notification:show' events and creates transient DOM toasts.
// ============================================================================

import { on } from '../core/events.js';

export function initToasts() {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        document.body.appendChild(container);
    }

    on('notification:show', (data) => {
        const message = data.message || `[I18N ERROR: Key not found]`;
        const type = data.type || 'info';
        const duration = data.duration || 3000;
        
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;

        container.appendChild(toast);

        requestAnimationFrame(() => {
            toast.classList.add('show');
        });

        let timeoutId;
        let remainingTime = duration;
        let startTime = Date.now();
        let isPaused = false;

        const removeToast = () => {
            toast.classList.remove('show');
            toast.addEventListener('transitionend', () => toast.remove());
            cleanupListeners();
        };

        const pauseTimer = () => {
            if (isPaused) return;
            isPaused = true;
            clearTimeout(timeoutId);
            remainingTime -= (Date.now() - startTime);
        };

        const resumeTimer = () => {
            if (!isPaused) return;
            isPaused = false;
            startTime = Date.now();
            timeoutId = setTimeout(removeToast, remainingTime);
        };

        if (!document.hasFocus()) {
            isPaused = true;
        } else {
            timeoutId = setTimeout(removeToast, remainingTime);
        }

        const handleBlur = () => pauseTimer();
        const handleFocus = () => resumeTimer();

        window.addEventListener('blur', handleBlur);
        window.addEventListener('focus', handleFocus);

        const cleanupListeners = () => {
            window.removeEventListener('blur', handleBlur);
            window.removeEventListener('focus', handleFocus);
        };
    });
}