import { db } from '../../services/store.js';
import { finance } from '../../core/finance.js';
import { UI } from '../../ui/ui.js';
import { Shell } from '../../ui/shell.js';
import * as fmt from '../../utils/format.js';
import { estudiante } from '../context.js';
const PensionesView = {
    title: 'Mis Pensiones y Obligaciones',
    subtitle: 'Cronograma de pagos, fechas límite de vencimiento y abonos',
    render() {
        const res = finance.resumen(estudiante.id);
        const habilitadas = finance.habilitadas(estudiante.id, db.all('pagos'));
        return `
        <div class="card space-y-5">
          <div class="page-head">
            <div>
              <h3 class="page-title">Cronograma Financiero de Cuotas</h3>
              <p class="page-desc">Consulte sus cuotas y reporte los comprobantes de pago de forma oportuna</p>
            </div>
            <div class="page-actions">
              <button class="btn btn-primary" data-go="reportar">
                <i class="fa-solid fa-plus"></i> Reportar Nuevo Pago
              </button>
            </div>
          </div>

          ${habilitadas.primera && res.pensiones.some(p => p.disponible > 0 && !habilitadas.ids.has(p.id)) ? `
            <div class="alert alert-info text-sm">
              <i class="fa-solid fa-list-ol ai"></i>
              <div><b>Las cuotas se pagan en orden.</b> Ahora corresponde pagar <b>${fmt.esc(habilitadas.primera.concepto)}</b>; las siguientes se habilitan al cancelar la anterior.</div>
            </div>` : ''}
          ${res.pensiones.length === 0 ? UI.empty('No se encontraron obligaciones registradas.') : UI.table({
            cols: [
                { label: 'Concepto de Pago' },
                { label: 'Fecha Vence' },
                { label: 'Importe Base', cls: 'num' },
                { label: 'Abonado', cls: 'num' },
                { label: 'Saldo Pendiente', cls: 'num' },
                { label: 'Estado' },
                { label: 'Acción', cls: 'nowrap text-right' }
            ],
            rows: res.pensiones.map(p => {
                const hasSaldo = p.saldo > 0;
                const puedePagar = p.disponible > 0 && habilitadas.ids.has(p.id);
                const bloqueada = p.disponible > 0 && !habilitadas.ids.has(p.id);
                return [
                    `<div>
                  <span class="font-bold text-slate-800">${fmt.esc(p.concepto)}</span>
                  ${p.enRevision > 0 ? `<p class="text-[11px] text-blue-600 font-semibold"><i class="fa-solid fa-hourglass-half"></i> ${fmt.money(p.enRevision)} en revisión</p>` : ''}
                </div>`,
                    `<div>
                  <span class="text-xs font-semibold ${p.estado === 'Vencida' ? 'text-red-600 font-bold' : ''}">${fmt.date(p.fechaVencimiento)}</span>
                  ${p.diasAtraso > 0 ? `<p class="text-[10px] text-red-500 font-bold">${p.diasAtraso} días atraso</p>` : ''}
                </div>`,
                    fmt.money(p.importe),
                    `<span class="font-bold text-emerald-700">${fmt.money(p.abonado)}</span>`,
                    UI.saldoMora(p),
                    UI.badge(p.estado),
                    `<div class="actions">
                  ${puedePagar ? `
                    <button class="btn btn-primary btn-sm" data-pay-pen="${p.id}">
                      <i class="fa-solid fa-credit-card"></i> Pagar
                    </button>
                  ` : bloqueada ? `
                    <button class="btn btn-secondary btn-sm" disabled aria-disabled="true"
                      title="Primero debe pagar la cuota más antigua: ${fmt.esc(habilitadas.primera ? habilitadas.primera.concepto : '')}">
                      <i class="fa-solid fa-lock"></i> Pagar
                    </button>
                  ` : hasSaldo ? `
                    <span class="text-xs text-blue-600 font-bold"><i class="fa-solid fa-hourglass-half"></i> En revisión</span>
                  ` : `
                    <span class="text-xs text-emerald-600 font-bold"><i class="fa-solid fa-check-double"></i> Cancelado</span>
                  `}
                </div>`
                ];
            }),
            foot: `<tfoot><tr><td colspan="5" class="text-right">SALDO TOTAL PENDIENTE${res.mora > 0 ? ` <span class="mora-tag">(incl. mora ${fmt.money(res.mora)})</span>` : ''}:</td><td class="num font-extrabold text-red-600">${fmt.money(res.saldoTotal)}</td><td colspan="2"></td></tr></tfoot>`
        })}
        </div>
      `;
    },
    mount(_params, root) {
        root.addEventListener('click', e => {
            const btnP = e.target.closest('[data-pay-pen]');
            if (btnP) {
                Shell.go('reportar', { penId: btnP.dataset.payPen });
            }
        });
    }
};
export { PensionesView };
