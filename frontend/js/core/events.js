// ============================================================================
// --- frontend/js/core/events.js ---
//
// ROLE: Central Application Event Bus
//
// DESCRIPTION:
// Provides a decoupled Publish/Subscribe (PubSub) messaging bus to facilitate 
// unidirectional event flow across modules with strict topic validation.
//
// FUNCTIONS & EXPORTS:
// 1. emit(event, data)
//    Dispatches an event with payload to all registered listener callbacks.
//
// 2. on(event, callback)
//    Subscribes a listener callback to a specific valid event topic.
//
// 3. showSystemError(message)
//    Displays a temporary critical error banner in the UI.
// ============================================================================

const VALID_EVENTS = [
    'workspace:update',
    'home:toggle',
    'file:request_load',
    'file:request_multiple_load',
    'file:opened',
    'notification:show',
    'render:zoom_updated',
    'file:request_save',
    'file:request_web_load'
];

const listeners = {};

function showSystemError(message) {
    const errorBox = document.getElementById('error-msg');
    if (errorBox) {
        errorBox.textContent = message;
        errorBox.style.display = 'block';
        setTimeout(() => {
            errorBox.style.display = 'none';
        }, 4000);
    }
}

export function emit(event, data = null) {
    if (!VALID_EVENTS.includes(event)) {
        const errorMsg = `[Event Bus] CRITICAL ERROR: Attempted to emit unknown event "${event}". Check for typos!`;
        console.error(errorMsg);
        showSystemError(errorMsg);
        return;
    }

    if (!listeners[event] || listeners[event].length === 0) {
        console.warn(`[Event Bus] WARNING: Event "${event}" fired but no modules are listening.`);
        return;
    }

    listeners[event].forEach(callback => {
        try {
            callback(data);
        } catch (e) {
            console.error(`[Event Bus] ERROR in listener for "${event}":`, e);
        }
    });
}

export function on(event, callback) {
    if (!VALID_EVENTS.includes(event)) {
        const errorMsg = `[Event Bus] SUBSCRIPTION ERROR: Module tried to listen to unknown event "${event}".`;
        console.error(errorMsg);
        showSystemError(errorMsg);
        return;
    }

    if (!listeners[event]) {
        listeners[event] = [];
    }
    listeners[event].push(callback);
}