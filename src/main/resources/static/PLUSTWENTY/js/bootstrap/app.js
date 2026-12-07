import { ApiError } from '../services/api.js';
import { hydrate } from '../services/store.js';
import { UI } from '../ui/ui.js';
import { Forms } from '../ui/forms.js';
import { Pager } from '../ui/pager.js';
let initialized = false;
const showApiError = error => {
    if (!(error instanceof ApiError))
        return false;
    const onLogin = Boolean(document.getElementById('login-form'));
    if (error.status === 401 && !onLogin) {
        location.replace('index.html');
        return true;
    }
    if (globalThis.Swal) {
        globalThis.Swal.fire({ icon: 'error', title: 'No se pudo completar la operación', text: error.message, confirmButtonText: 'Entendido' });
    }
    else {
        alert(error.message);
    }
    return true;
};
const installAutomation = () => {
    document.addEventListener('click', event => {
        const trigger = event.target.closest?.('[data-mora]');
        if (!trigger)
            return;
        event.preventDefault();
        event.stopPropagation();
        UI.moraDetalle(trigger.dataset.mora, trigger.dataset.moraFecha || undefined);
    }, true);
    Forms.instalar();
    const scan = () => {
        Forms.scan();
        Pager.scan();
    };
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
    scan();
};
export const initializeApplication = async ({ loadData = true } = {}) => {
    if (!initialized) {
        installAutomation();
        window.addEventListener('error', event => {
            if (showApiError(event.error))
                event.preventDefault();
        });
        window.addEventListener('unhandledrejection', event => {
            if (showApiError(event.reason))
                event.preventDefault();
        });
        initialized = true;
    }
    if (loadData)
        await hydrate();
};
