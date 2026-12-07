import { notifications } from '../../services/store.js';
import { UI } from '../../ui/ui.js';
import { Shell } from '../../ui/shell.js';
import * as fmt from '../../utils/format.js';
import { updateNotifBadges } from '../context.js';
const NotificacionesView = {
    title: 'Centro de Notificaciones',
    subtitle: 'Avisos de pagos, confirmaciones de recibos y comunicados académicos',
    render() {
        const notifs = notifications.cachedList();
        const unreadCount = notifications.cachedCount();
        return `
        <div class="card space-y-4">
          <div class="page-head">
            <div>
              <h3 class="page-title">Bandeja de Entrada</h3>
              <p class="page-desc">Tiene ${unreadCount} notificación(es) sin leer</p>
            </div>
            <div class="page-actions">
              ${unreadCount > 0 ? `
                <button class="btn btn-secondary btn-sm" id="btn-leer-todas">
                  <i class="fa-solid fa-envelope-open-text"></i> Marcar todas como leídas
                </button>
              ` : ''}
            </div>
          </div>

          ${notifs.length === 0 ? UI.empty('No tienes notificaciones en tu bandeja.', 'fa-bell-slash') : `
            <div class="space-y-3">
              ${notifs.map(n => `
                <div class="notif ${n.leida ? '' : 'unread'}">
                  <div class="icon-bubble ${n.tipo === 'success' ? 'ib-success' : n.tipo === 'danger' ? 'ib-danger' : n.tipo === 'warning' ? 'ib-warning' : 'ib-info'}">
                    <i class="fa-solid ${n.tipo === 'success' ? 'fa-check' : n.tipo === 'danger' ? 'fa-xmark' : n.tipo === 'warning' ? 'fa-triangle-exclamation' : 'fa-bell'}"></i>
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center justify-between gap-2">
                      <p class="font-bold text-slate-800 text-sm">${fmt.esc(n.titulo)}</p>
                      <span class="text-xs text-slate-400 whitespace-nowrap">${fmt.dateTime(n.fecha)}</span>
                    </div>
                    <p class="text-xs text-slate-600 mt-1 leading-relaxed">${fmt.esc(n.mensaje)}</p>
                    <div class="mt-3 flex items-center gap-3">
                      ${n.link ? `<button class="btn btn-secondary btn-sm" data-go="${n.link}">Ver en el sistema <i class="fa-solid fa-arrow-right ml-1"></i></button>` : ''}
                      ${!n.leida ? `<button class="text-xs text-brand font-semibold hover:underline" data-mark-read="${n.id}">Marcar como leída</button>` : '<span class="text-[11px] text-slate-400"><i class="fa-solid fa-check"></i> Leída</span>'}
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      `;
    },
    mount(_params, root) {
        document.getElementById('btn-leer-todas')?.addEventListener('click', async () => {
            await notifications.markAllRead();
            updateNotifBadges();
            UI.toast('Todas las notificaciones marcadas como leídas');
            Shell.refresh();
        });
        root.addEventListener('click', async (e) => {
            const btnM = e.target.closest('[data-mark-read]');
            if (btnM) {
                await notifications.markRead(btnM.dataset.markRead);
                updateNotifBadges();
                Shell.refresh();
            }
        });
    }
};
export { NotificacionesView };
