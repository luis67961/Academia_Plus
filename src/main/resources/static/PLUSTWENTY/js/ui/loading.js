let overlay = null;
let activeOperations = 0;
const ensureOverlay = () => {
    if (overlay?.isConnected)
        return overlay;
    overlay = document.createElement('div');
    overlay.className = 'cargando-overlay';
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-live', 'polite');
    overlay.innerHTML = '<div class="cargando-card"><div class="cargando-spinner" aria-hidden="true"></div><p class="cargando-txt">Guardando…</p><p class="cargando-sub">Esto puede tardar unos segundos</p></div>';
    document.body.appendChild(overlay);
    return overlay;
};
const show = text => {
    activeOperations++;
    const element = ensureOverlay();
    element.querySelector('.cargando-txt').textContent = text || 'Guardando…';
    element.classList.add('show');
    document.body.classList.add('cargando-activo');
};
const hide = () => {
    activeOperations = Math.max(0, activeOperations - 1);
    if (activeOperations !== 0 || !overlay)
        return;
    overlay.classList.remove('show');
    document.body.classList.remove('cargando-activo');
};
const paint = () => new Promise(resolve => {
    let completed = false;
    const finish = () => {
        if (completed)
            return;
        completed = true;
        resolve();
    };
    requestAnimationFrame(() => setTimeout(finish, 30));
    setTimeout(finish, 150);
});
const execute = async (operation, text) => {
    show(text);
    try {
        await paint();
        return await operation();
    }
    finally {
        hide();
    }
};
export const Cargando = Object.freeze({ mostrar: show, ocultar: hide, pintar: paint, ejecutar: execute });
