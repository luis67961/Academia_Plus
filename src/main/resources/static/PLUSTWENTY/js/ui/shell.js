import { initials } from '../utils/format.js';
import { auth } from '../services/auth.js';
import { session } from '../services/store.js';
import { UI } from './ui.js';
import { LOGO_SVG } from './logo.js';
const Shell = {
    views: {}, current: null, charts: [], defaultView: null, onRender: null,
    init({ views, defaultView, user, onRender }) {
        this.views = views;
        this.defaultView = defaultView;
        this.onRender = onRender;
        const roleLabel = user.rol === 'admin' ? 'Administrador' : (user.tipo || 'Estudiante');
        document.querySelectorAll('[data-user-name]').forEach(el => (el.textContent = user.nombre));
        document.querySelectorAll('[data-user-initials]').forEach(el => (el.textContent = initials(user.nombre)));
        document.querySelectorAll('[data-user-role]').forEach(el => (el.textContent = roleLabel));
        document.querySelectorAll('[data-today]').forEach(el => (el.textContent = new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })));
        document.querySelectorAll('[data-logo]').forEach((el, i) => (el.innerHTML = LOGO_SVG(+el.dataset.logo || 40, 'sh' + i)));
        document.addEventListener('click', e => {
            const go = e.target.closest('[data-go]');
            if (go) {
                e.preventDefault();
                const [v, q] = go.dataset.go.split('?');
                this.go(v, Object.fromEntries(new URLSearchParams(q || '')));
                return;
            }
            if (e.target.closest('[data-logout]')) {
                e.preventDefault();
                UI.confirm({ title: '¿Cerrar sesión?', text: 'Saldrá del sistema PLUSTWENTY.', icon: 'question', confirmText: 'Sí, salir' })
                    .then(ok => ok && auth.logout());
            }
            if (e.target.closest('[data-sidebar-toggle]'))
                this.toggleSidebar();
            if (e.target.closest('#sidebar-overlay'))
                this.closeSidebar();
        });
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape') {
                UI.closeModal();
                this.closeSidebar();
            }
        });
        window.addEventListener('hashchange', () => {
            if (!session.user) {
                location.replace('index.html');
                return;
            }
            this.render();
        });
        if (globalThis.Chart) {
            globalThis.Chart.defaults.font.family = "'Plus Jakarta Sans', system-ui, sans-serif";
            globalThis.Chart.defaults.color = '#64748B';
        }
        this.render();
    },
    parse() {
        const h = location.hash.replace(/^#\/?/, '');
        const [v, q] = h.split('?');
        return { view: this.views[v] ? v : this.defaultView, params: Object.fromEntries(new URLSearchParams(q || '')) };
    },
    go(view, params = {}) {
        const q = new URLSearchParams(params).toString();
        const h = '#' + view + (q ? '?' + q : '');
        if (location.hash === h)
            this.render();
        else
            location.hash = h;
    },
    render() {
        const { view, params } = this.parse();
        const v = this.views[view];
        this.destroyCharts();
        UI.closeModal(true);
        this.current = view;
        document.querySelectorAll('[data-view]').forEach(a => a.classList.toggle('active', a.dataset.view === view));
        const t = document.getElementById('page-title');
        if (t)
            t.textContent = v.title;
        const s = document.getElementById('page-subtitle');
        if (s)
            s.textContent = v.subtitle || '';
        document.title = `${v.title} · PLUSTWENTY`;
        const root = document.getElementById('view-root');
        const ae = document.activeElement;
        const focusId = (ae && root && root.contains(ae) && ae.id) ? ae.id : null;
        let selStart = null, selEnd = null;
        if (focusId) {
            try {
                selStart = ae.selectionStart;
                selEnd = ae.selectionEnd;
            }
            catch (_) { }
        }
        try {
            root.innerHTML = `<div class="view-enter">${v.render(params)}</div>`;
            v.mount && v.mount(params, root.firstElementChild);
        }
        catch (err) {
            console.error(err);
            root.innerHTML = UI.empty('Ocurrió un error al cargar esta sección.', 'fa-bug');
        }
        if (focusId) {
            const again = document.getElementById(focusId);
            if (again) {
                again.focus();
                if (selStart !== null) {
                    try {
                        again.setSelectionRange(selStart, selEnd);
                    }
                    catch (_) { }
                }
            }
        }
        this.closeSidebar();
        window.scrollTo(0, 0);
        this.onRender && this.onRender(view);
    },
    refresh() {
        const y = window.scrollY;
        this.render();
        window.scrollTo(0, y);
    },
    chart(id, cfg) {
        const el = document.getElementById(id);
        if (!el || !globalThis.Chart)
            return null;
        const c = new globalThis.Chart(el, cfg);
        this.charts.push(c);
        return c;
    },
    destroyCharts() { this.charts.forEach(c => c.destroy()); this.charts = []; },
    toggleSidebar() { document.getElementById('sidebar')?.classList.toggle('open'); document.getElementById('sidebar-overlay')?.classList.toggle('show'); },
    closeSidebar() { document.getElementById('sidebar')?.classList.remove('open'); document.getElementById('sidebar-overlay')?.classList.remove('show'); }
};
export { Shell };
