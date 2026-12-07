import { db } from '../../services/store.js';
import { finance } from '../../core/finance.js';
import { UI } from '../../ui/ui.js';
import { Shell } from '../../ui/shell.js';
import { docs } from '../../export/documents.js';
import * as fmt from '../../utils/format.js';
import { Actions } from '../payment-actions.js';
const DashboardView = {
    title: 'Dashboard General',
    subtitle: 'Resumen financiero, métricas académicas y operaciones en curso',
    render() {
        const estudiantes = db.all('estudiantes');
        const matriculas = db.all('matriculas');
        const matriculasActivas = matriculas.filter(m => m.estado === 'Activa').length;
        const pagos = db.all('pagos');
        const pensiones = db.all('pensiones').filter(p => !p.anulada);
        const totalIngresos = fmt.sum(pagos.filter(p => p.estado === 'Aprobado'), p => p.monto);
        const pagosPendientes = pagos.filter(p => p.estado === 'Pendiente');
        const totalEnRevision = fmt.sum(pagosPendientes, p => p.monto);
        const saldoTotalPendiente = fmt.sum(pensiones, p => {
            const inf = finance.info(p, pagos);
            return inf.saldo + inf.mora;
        });
        const moraTotal = fmt.sum(pensiones, p => finance.info(p, pagos).mora);
        const vencidas = pensiones.map(p => finance.info(p, pagos)).filter(p => p.estado === 'Vencida');
        const montoVencido = fmt.sum(vencidas, p => p.saldo + p.mora);
        const topVencidas = vencidas.slice().sort((a, b) => (b.saldo + b.mora) - (a.saldo + a.mora)).slice(0, 6);
        return `
        <div class="stagger space-y-6">

          <div class="kpi-grid">
            ${UI.kpi({ icon: 'fa-user-graduate', label: 'Estudiantes Registrados', value: estudiantes.length, hint: `${estudiantes.filter(e => e.activo).length} activos`, tone: 'navy' })}
            ${UI.kpi({ icon: 'fa-id-card-clip', label: 'Matrículas Activas', value: matriculasActivas, hint: `de ${matriculas.length} registradas`, tone: 'blue' })}
            ${UI.kpi({ icon: 'fa-circle-dollar-to-slot', label: 'Ingresos Confirmados', value: fmt.money(totalIngresos), hint: 'Pagos aprobados en caja/bancos', tone: 'green' })}
            ${UI.kpi({ icon: 'fa-hand-holding-dollar', label: 'Saldo por Cobrar', value: fmt.money(saldoTotalPendiente), hint: `${vencidas.length} cuotas vencidas (${fmt.money(montoVencido)})${moraTotal > 0 ? ` · incl. mora ${fmt.money(moraTotal)}` : ''}`, tone: 'amber' })}
          </div>

          ${pagosPendientes.length > 0 ? `
            <div class="alert alert-warning flex items-center justify-between">
              <div class="flex items-center gap-3">
                <i class="fa-solid fa-bell text-amber-600 text-xl"></i>
                <div>
                  <p class="font-bold">Hay ${pagosPendientes.length} pago(s) reportados por Yape/Plin pendientes de revisión (${fmt.money(totalEnRevision)})</p>
                  <p class="text-xs text-amber-800">Recuerde que no reducen la deuda ni ingresan a finanzas hasta ser aprobados.</p>
                </div>
              </div>
              <button class="btn btn-primary btn-sm" data-go="pagos">Revisar ahora</button>
            </div>
          ` : ''}


          <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div class="card lg:col-span-2">
              <div class="card-head">
                <div>
                  <h3 class="card-title"><i class="fa-solid fa-chart-column"></i> Recaudación por Programa Académico</h3>
                  <p class="card-sub">Comparación entre ingresos cobrados vs saldo pendiente</p>
                </div>
              </div>
              <div class="relative h-72">
                <canvas id="chart-programas"></canvas>
              </div>
            </div>

            <div class="card">
              <div class="card-head">
                <div>
                  <h3 class="card-title"><i class="fa-solid fa-chart-pie"></i> Estado de Pensiones</h3>
                  <p class="card-sub">Distribución del cronograma 2026</p>
                </div>
              </div>
              <div class="relative h-72 flex items-center justify-center">
                <canvas id="chart-estados"></canvas>
              </div>
            </div>
          </div>


          <div class="card">
            <div class="card-head">
              <div>
                <h3 class="card-title"><i class="fa-solid fa-triangle-exclamation"></i> Cuotas Vencidas por Cobrar</h3>
                <p class="card-sub">Las ${topVencidas.length || 6} mayores deudas vencidas (saldo + mora) para dar seguimiento</p>
              </div>
              <button class="btn btn-secondary btn-sm" data-go="reportes">Ver reporte de morosidad</button>
            </div>
            ${topVencidas.length === 0 ? UI.empty('No hay cuotas vencidas. Todo al día.', 'fa-circle-check') : UI.table({
            cols: [
                { label: 'Estudiante' },
                { label: 'Concepto' },
                { label: 'Vencimiento' },
                { label: 'Días de atraso', cls: 'num' },
                { label: 'Saldo', cls: 'num' },
                { label: 'Mora', cls: 'num' },
                { label: 'Total a cobrar', cls: 'num' },
                { label: 'Acción', cls: 'nowrap text-right' }
            ],
            rows: topVencidas.map(p => {
                const est = db.find('estudiantes', p.estudianteId);
                return [
                    `<div><p class="font-bold text-slate-800">${fmt.esc(est ? `${est.nombres} ${est.apellidos}` : '—')}</p><p class="text-xs text-slate-400">DNI ${est?.dni || ''}</p></div>`,
                    `<span class="text-xs font-semibold">${fmt.esc(p.concepto)}</span>`,
                    `<span class="text-xs font-semibold">${fmt.date(p.fechaVencimiento)}</span>`,
                    `<span class="font-bold text-red-600">${p.diasAtraso} ${p.diasAtraso === 1 ? 'día' : 'días'}</span>`,
                    fmt.money(p.saldo),
                    p.mora > 0 ? `<span class="text-amber-600 font-semibold">${fmt.money(p.mora)}</span>` : '—',
                    `<span class="font-extrabold text-slate-800">${fmt.money(p.saldo + p.mora)}</span>`,
                    `<div class="actions"><button class="btn btn-secondary btn-sm" data-dash-student="${p.estudianteId}" title="Ver expediente del estudiante"><i class="fa-solid fa-eye"></i></button></div>`
                ];
            })
        })}
          </div>
        </div>
      `;
    },
    mount(_params, root) {
        const programas = db.all('programas');
        const matriculas = db.all('matriculas');
        const pensiones = db.all('pensiones').filter(p => !p.anulada);
        const pagos = db.all('pagos');
        const labels = [];
        const dataCobrado = [];
        const dataPendiente = [];
        programas.forEach(prg => {
            labels.push(prg.siglas || prg.nombre);
            const matsPrg = matriculas.filter(m => m.programaId === prg.id).map(m => m.id);
            const pensPrg = pensiones.filter(p => matsPrg.includes(p.matriculaId));
            let cobrado = 0;
            let pendiente = 0;
            pensPrg.forEach(pen => {
                const inf = finance.info(pen, pagos);
                cobrado += inf.abonado;
                pendiente += inf.saldo;
            });
            dataCobrado.push(cobrado);
            dataPendiente.push(pendiente);
        });
        Shell.chart('chart-programas', {
            type: 'bar',
            data: {
                labels,
                datasets: [
                    { label: 'Cobrado (Aprobado)', data: dataCobrado, backgroundColor: '#10B981', borderRadius: 8 },
                    { label: 'Saldo Pendiente', data: dataPendiente, backgroundColor: '#3B82F6', borderRadius: 8 }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } },
                scales: {
                    x: { grid: { display: false } },
                    y: { ticks: { callback: v => 'S/ ' + v } }
                }
            }
        });
        const todasInfo = pensiones.map(p => finance.info(p, pagos));
        const nPagadas = todasInfo.filter(p => p.estado === 'Pagada').length;
        const nParciales = todasInfo.filter(p => p.estado === 'Parcial').length;
        const nPendientes = todasInfo.filter(p => p.estado === 'Pendiente').length;
        const nVencidas = todasInfo.filter(p => p.estado === 'Vencida').length;
        Shell.chart('chart-estados', {
            type: 'doughnut',
            data: {
                labels: ['Pagadas', 'Parciales', 'Pendientes', 'Vencidas'],
                datasets: [{
                        data: [nPagadas, nParciales, nPendientes, nVencidas],
                        backgroundColor: ['#10B981', '#3B82F6', '#F59E0B', '#EF4444'],
                        borderWidth: 2,
                        borderColor: '#fff'
                    }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } },
                cutout: '68%'
            }
        });
        root.addEventListener('click', async (e) => {
            const btnE = e.target.closest('[data-dash-student]');
            if (btnE) {
                Shell.go('estudiantes', { id: btnE.dataset.dashStudent });
                return;
            }
            const btnV = e.target.closest('[data-preview-voucher]');
            if (btnV) {
                const pg = db.find('pagos', btnV.dataset.previewVoucher);
                if (pg?.comprobante)
                    UI.viewImage(pg.comprobante, `Comprobante Op. ${pg.numeroOperacion}`);
                return;
            }
            const btnA = e.target.closest('[data-quick-approve]');
            if (btnA) {
                await Actions.aprobarPago(btnA.dataset.quickApprove);
                Shell.refresh();
                return;
            }
            const btnR = e.target.closest('[data-quick-reject]');
            if (btnR) {
                await Actions.rechazarPago(btnR.dataset.quickReject);
                Shell.refresh();
                return;
            }
            const btnP = e.target.closest('[data-print-recibo]');
            if (btnP) {
                docs.printRecibo(btnP.dataset.printRecibo);
            }
        });
    }
};
export { DashboardView };
