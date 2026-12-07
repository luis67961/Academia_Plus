import { db, notifications } from '../../services/store.js';
import { finance } from '../../core/finance.js';
import { UI } from '../../ui/ui.js';
import * as fmt from '../../utils/format.js';
import { estudiante } from '../context.js';
const InicioView = {
    title: 'Mi Portal Académico',
    subtitle: `Bienvenido(a), ${estudiante.nombres}`,
    render() {
        const res = finance.resumen(estudiante.id);
        const hab = finance.habilitadas(estudiante.id, db.all('pagos'));
        const irPagar = hab.primera ? `reportar?penId=${hab.primera.id}` : 'reportar';
        const prg = db.find('programas', estudiante.programaId);
        const cic = db.find('ciclos', estudiante.cicloId);
        const ultimasNotifs = notifications.cachedList().slice(0, 3);
        return `
        <div class="stagger space-y-6">

          <div class="hero">
            <div class="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div>
                <span class="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs text-blue-100 font-semibold mb-3 border border-white/20">
                  <span class="w-2 h-2 rounded-full bg-emerald-400"></span> Alumno(a) Activo(a)
                </span>
                <h3 class="text-2xl md:text-3xl font-extrabold tracking-tight">${fmt.esc(estudiante.nombres)} ${fmt.esc(estudiante.apellidos)}</h3>
                <p class="text-blue-100 text-sm mt-1">
                  <i class="fa-solid fa-graduation-cap"></i> ${fmt.esc(prg?.nombre || 'Programa General')} · Ciclo ${fmt.esc(cic?.nombre || '2026-II')} (${fmt.esc(cic?.modalidad || 'Regular')})
                </p>
                <p class="text-xs text-blue-200 mt-2 font-mono">DNI: ${estudiante.dni} | Código: ${estudiante.codigo || '—'}</p>
              </div>

              <div class="flex items-center gap-3">
                <button class="btn btn-success btn-lg shadow-xl" data-go="reportar">
                  <i class="fa-solid fa-money-bill-transfer"></i>
                  <span>Reportar Pago con Yape / Plin</span>
                </button>
              </div>
            </div>
          </div>


          ${res.montoVencido > 0 ? `
            <div class="alert alert-danger flex items-center justify-between">
              <div class="flex items-center gap-3">
                <i class="fa-solid fa-triangle-exclamation text-2xl text-red-600"></i>
                <div>
                  <p class="font-extrabold text-base">Presenta ${res.vencidas.length} cuota(s) vencida(s) por un total de ${fmt.money(res.montoVencido)}${res.mora > 0 ? ` <span class="font-semibold">(incluye mora de ${fmt.money(res.mora)})</span>` : ''}</p>
                  <p class="text-xs text-red-700">Por favor regularice su pago a la brevedad para no perjudicar su acceso a simulacros y plataforma.</p>
                </div>
              </div>
              <button class="btn btn-danger btn-sm" data-go="${irPagar}">Pagar Ahora</button>
            </div>
          ` : (res.proximo ? `
            <div class="alert alert-info flex items-center justify-between">
              <div class="flex items-center gap-3">
                <i class="fa-solid fa-calendar-check text-2xl text-brand"></i>
                <div>
                  <p class="font-bold">Próximo vencimiento: ${fmt.esc(res.proximo.concepto)} (${fmt.money(res.proximo.saldo)})</p>
                  <p class="text-xs text-blue-700">Vence el ${fmt.date(res.proximo.fechaVencimiento)}.</p>
                </div>
              </div>
              <button class="btn btn-primary btn-sm" data-go="${irPagar}">Pagar Cuota</button>
            </div>
          ` : `
            <div class="alert alert-success">
              <i class="fa-solid fa-circle-check ai"></i>
              <div><b>¡Al día!</b> No presenta cuotas pendientes de pago en este momento.</div>
            </div>
          `)}


          <div class="kpi-grid">
            ${UI.kpi({ icon: 'fa-id-card', label: 'Estado de Matrícula', value: res.matriculaActiva ? 'Activa' : 'Inactiva', hint: res.matriculaActiva?.codigo || 'Sin matrícula', tone: 'navy' })}
            ${UI.kpi({ icon: 'fa-circle-check', label: 'Total Pagado Aprobado', value: fmt.money(res.totalPagado), hint: `${res.cuotasPagadas} de ${res.cuotasTotal} cuotas canceladas`, tone: 'green' })}
            ${UI.kpi({ icon: 'fa-clock', label: 'Saldo Pendiente', value: fmt.money(res.saldoTotal), hint: [res.mora > 0 ? `incl. mora ${fmt.money(res.mora)}` : '', res.enRevision > 0 ? `(${fmt.money(res.enRevision)} en revisión)` : (res.mora > 0 ? '' : 'Sin pagos en cola')].filter(Boolean).join(' · '), tone: res.saldoTotal > 0 ? 'amber' : 'blue' })}
            ${UI.kpi({ icon: 'fa-calendar-days', label: 'Próxima Cuota', value: res.proximo ? fmt.date(res.proximo.fechaVencimiento) : 'Completado', hint: res.proximo?.concepto || 'Todo cancelado', tone: 'blue' })}
          </div>


          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">

            <div class="card">
              <div class="card-head">
                <h4 class="card-title"><i class="fa-solid fa-bell"></i> Avisos y Notificaciones</h4>
                <a href="#notificaciones" class="btn btn-secondary btn-sm" data-go="notificaciones">Ver todas</a>
              </div>
              ${ultimasNotifs.length === 0 ? UI.empty('No tienes notificaciones recientes.') : `
                <div class="space-y-3">
                  ${ultimasNotifs.map(n => `
                    <div class="notif ${n.leida ? '' : 'unread'}">
                      <div class="icon-bubble ${n.tipo === 'success' ? 'ib-success' : n.tipo === 'danger' ? 'ib-danger' : 'ib-info'}">
                        <i class="fa-solid ${n.tipo === 'success' ? 'fa-check' : n.tipo === 'danger' ? 'fa-xmark' : 'fa-bell'}"></i>
                      </div>
                      <div class="min-w-0 flex-1">
                        <div class="flex items-center justify-between gap-2">
                          <p class="font-bold text-sm text-slate-800">${fmt.esc(n.titulo)}</p>
                          <span class="text-[11px] text-slate-400 whitespace-nowrap">${fmt.timeAgo(n.fecha)}</span>
                        </div>
                        <p class="text-xs text-slate-600 mt-1 leading-relaxed">${fmt.esc(n.mensaje)}</p>
                      </div>
                    </div>
                  `).join('')}
                </div>
              `}
            </div>


            <div class="card space-y-4">
              <div class="card-head">
                <h4 class="card-title"><i class="fa-solid fa-chart-line"></i> Progreso de Pago del Ciclo</h4>
                <a href="#pensiones" class="btn btn-secondary btn-sm" data-go="pensiones">Ver detalle</a>
              </div>
              <p class="text-xs text-slate-500">Avance de abonos sobre el total exigible de este ciclo:</p>
              ${(() => {
            const pct = res.exigible > 0 ? (res.totalPagado / res.exigible) * 100 : 100;
            return `
                  <div>
                    <div class="flex items-center justify-between text-xs font-bold mb-2">
                      <span>Progreso: ${Math.round(pct)}%</span>
                      <span>${fmt.money(res.totalPagado)} de ${fmt.money(res.exigible)}</span>
                    </div>
                    ${UI.progress(pct)}
                  </div>
                `;
        })()}

              <div class="grid grid-cols-2 gap-3 pt-2">
                <div class="mini-stat">
                  <p class="ms-label">Cuotas Canceladas</p>
                  <p class="ms-value text-emerald-600">${res.cuotasPagadas} / ${res.cuotasTotal}</p>
                </div>
                <div class="mini-stat">
                  <p class="ms-label">Pagos en Verificación</p>
                  <p class="ms-value text-blue-600">${fmt.money(res.enRevision)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    }
};
export { InicioView };
