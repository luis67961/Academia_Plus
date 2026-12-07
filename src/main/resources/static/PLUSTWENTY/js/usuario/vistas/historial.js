import { db } from '../../services/store.js';
import { UI } from '../../ui/ui.js';
import { Shell } from '../../ui/shell.js';
import { docs } from '../../export/documents.js';
import { Pila } from '../../utils/structures.js';
import * as fmt from '../../utils/format.js';
import { estudiante } from '../context.js';
const HistorialView = {
    title: 'Historial de Pagos',
    subtitle: 'Comprobantes reportados, estado de auditoría y recibos oficiales',
    render(params = {}) {
        const q = params.q || '';
        const estadoF = ['Pendiente', 'Aprobado', 'Rechazado'].includes(params.estado) ? params.estado : '';
        const todos = Pila.desde(db.where('pagos', p => p.estudianteId === estudiante.id).slice()
            .sort((a, b) => a.fechaReporte.localeCompare(b.fechaReporte))).toArray();
        const tokens = fmt.norm(q).split(/\s+/).filter(Boolean);
        const pagos = todos.filter(p => {
            if (estadoF && p.estado !== estadoF)
                return false;
            if (!tokens.length)
                return true;
            const pen = db.find('pensiones', p.pensionId);
            const hay = fmt.norm(`${pen?.concepto || ''} ${p.metodo} ${p.numeroOperacion} ${p.reciboNumero || ''} ${p.estado} ${p.monto}`);
            return tokens.every(t => hay.includes(t));
        });
        const hayFiltro = !!(q || estadoF);
        return `
        <div class="card space-y-4">
          <div class="page-head">
            <div>
              <h3 class="page-title">Mis Pagos Reportados</h3>
              <p class="page-desc">Consulte el estado de aprobación de sus transferencias y descargue sus recibos</p>
            </div>
            <div class="page-actions">
              <button class="btn btn-primary" data-go="reportar">
                <i class="fa-solid fa-money-bill-transfer"></i> Reportar Nuevo Pago
              </button>
            </div>
          </div>

          ${todos.length === 0 ? '' : `
            <div class="filters" style="--fcols:1">
              <div class="input-icon">
                <i class="fa-solid fa-magnifying-glass"></i>
                <input type="search" id="filtro-his-q" class="input" placeholder="Buscar por concepto, método, N° de operación o recibo..." value="${fmt.esc(q)}">
              </div>
              <select id="filtro-his-est" class="select" aria-label="Estado del pago">
                <option value="">Todos los estados</option>
                ${[['Pendiente', 'En revisión'], ['Aprobado', 'Aprobados'], ['Rechazado', 'Rechazados']].map(([v, l]) => `<option value="${v}" ${estadoF === v ? 'selected' : ''}>${l}</option>`).join('')}
              </select>
            </div>
            <p class="text-xs text-slate-500">
              <b class="text-slate-700">${pagos.length}</b> ${pagos.length === 1 ? 'pago' : 'pagos'}${hayFiltro ? ' con los filtros aplicados' : ''}
              · <span title="Pila (LIFO): el último pago reportado aparece primero"><i class="fa-solid fa-layer-group"></i> Más recientes primero</span>
            </p>`}

          ${todos.length === 0 ? UI.empty('No tienes pagos registrados en el historial.') : pagos.length === 0 ? UI.empty('No se encontraron pagos con la búsqueda aplicada.', 'fa-magnifying-glass') : UI.table({
            cols: [
                { label: 'Fecha Pago' },
                { label: 'Concepto' },
                { label: 'Método' },
                { label: 'N° Operación' },
                { label: 'Voucher' },
                { label: 'Monto Reportado', cls: 'num' },
                { label: 'Estado' },
                { label: 'Recibo / Acción', cls: 'nowrap text-right' }
            ],
            rows: pagos.map(p => {
                const pen = db.find('pensiones', p.pensionId);
                return [
                    `<span class="text-xs font-bold text-slate-800">${fmt.date(p.fechaPago)}</span>`,
                    `<b>${fmt.esc(pen?.concepto || 'Pensión')}</b>`,
                    UI.method(p.metodo),
                    `<code class="text-xs bg-slate-100 px-2 py-1 rounded font-bold">${fmt.esc(p.numeroOperacion)}</code>`,
                    p.comprobante ? `
                  <button class="text-brand hover:underline text-xs font-bold inline-flex items-center gap-1" data-hist-voucher="${p.id}">
                    <i class="fa-solid fa-image"></i> Ver voucher
                  </button>
                ` : '<span class="text-xs text-slate-400">Efectivo</span>',
                    `<span class="font-extrabold ${p.estado === 'Aprobado' ? 'text-emerald-600' : 'text-slate-800'}">${fmt.money(p.monto)}</span>`,
                    `<div>
                  ${UI.badge(p.estado)}
                  ${p.motivoRechazo ? `<p class="text-[11px] text-red-600 mt-1 font-semibold max-w-[200px]" title="${fmt.esc(p.motivoRechazo)}">Obs: ${fmt.esc(p.motivoRechazo)}</p>` : ''}
                </div>`,
                    `<div class="actions">
                  ${p.estado === 'Aprobado' ? `
                    <button class="btn btn-secondary btn-sm" data-hist-recibo="${p.id}">
                      <i class="fa-solid fa-receipt text-emerald-600"></i> ${p.reciboNumero || 'Recibo'}
                    </button>
                  ` : (p.estado === 'Rechazado' ? `
                    <button class="btn btn-primary btn-sm" data-go="reportar?penId=${p.pensionId}">
                      <i class="fa-solid fa-rotate-right"></i> Volver a reportar
                    </button>
                  ` : '<span class="text-xs text-amber-600 font-semibold"><i class="fa-solid fa-hourglass-half"></i> En revisión</span>')}
                </div>`
                ];
            })
        })}
        </div>
      `;
    },
    mount(_params, root) {
        const fq = document.getElementById('filtro-his-q');
        const fe = document.getElementById('filtro-his-est');
        if (fq && fe) {
            const aplicar = () => Shell.go('historial', { q: fq.value.trim(), estado: fe.value });
            fq.addEventListener('input', fmt.debounce(aplicar, 300));
            fe.addEventListener('change', aplicar);
        }
        root.addEventListener('click', e => {
            const btnV = e.target.closest('[data-hist-voucher]');
            if (btnV) {
                const p = db.find('pagos', btnV.dataset.histVoucher);
                if (p?.comprobante)
                    UI.viewImage(p.comprobante, `Voucher de Operación ${p.numeroOperacion}`);
                return;
            }
            const btnR = e.target.closest('[data-hist-recibo]');
            if (btnR) {
                HistorialView.modalRecibo(btnR.dataset.histRecibo);
            }
        });
    },
    modalRecibo(pagoId) {
        const p = db.find('pagos', pagoId);
        if (!p)
            return;
        const html = docs.recibo(pagoId);
        UI.openModal({
            title: `Recibo Interno ${p.reciboNumero || ''}`,
            subtitle: 'Comprobante digital emitido por Academia PLUSTWENTY',
            icon: 'fa-receipt',
            body: html,
            footer: `
          <button type="button" class="btn btn-secondary" data-close>Cerrar</button>
          <button type="button" class="btn btn-primary" data-print-recibo="${p.id}">
            <i class="fa-solid fa-print"></i> Imprimir / Descargar PDF
          </button>
        `,
            size: 'md'
        });
    }
};
export { HistorialView };
