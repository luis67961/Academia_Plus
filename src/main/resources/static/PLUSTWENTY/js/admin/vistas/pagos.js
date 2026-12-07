import { db, paymentReview } from '../../services/store.js';
import { finance } from '../../core/finance.js';
import { RULES } from '../../core/rules.js';
import { Pila, Cola } from '../../utils/structures.js';
import { UI } from '../../ui/ui.js';
import { Shell } from '../../ui/shell.js';
import { docs } from '../../export/documents.js';
import * as fmt from '../../utils/format.js';
import { moraChip } from '../context.js';
import { Buscador } from '../search.js';
import { Actions } from '../payment-actions.js';
import { Cargando } from '../../ui/loading.js';
const PagosView = {
    title: 'Verificación de Pagos',
    subtitle: 'Auditoría y conciliación de pagos reportados vía Yape, Plin y registro en efectivo',
    POR_PAGINA: 10,
    leer(params) {
        return {
            tab: ['Pendiente', 'Aprobado', 'Rechazado', 'todos'].includes(params.tab) ? params.tab : 'Pendiente',
            q: params.q || '',
            metodo: params.metodo || '',
            desde: params.desde || '',
            hasta: params.hasta || '',
            page: Math.max(1, parseInt(params.page, 10) || 1)
        };
    },
    guardarUrl(st) {
        const q = new URLSearchParams();
        if (st.tab !== 'Pendiente')
            q.set('tab', st.tab);
        ['q', 'metodo', 'desde', 'hasta'].forEach(k => {
            if (st[k])
                q.set(k, st[k]);
        });
        if (st.page > 1)
            q.set('page', st.page);
        const qs = q.toString();
        history.replaceState(null, '', '#pagos' + (qs ? '?' + qs : ''));
    },
    hayFiltros: st => !!(st.q || st.metodo || st.desde || st.hasta),
    fechaDe: p => p.fechaPago || String(p.fechaReporte || '').slice(0, 10),
    base(st) {
        const tokens = fmt.norm(st.q).split(/\s+/).filter(Boolean);
        return db.all('pagos').slice()
            .sort((x, y) => x.fechaReporte.localeCompare(y.fechaReporte))
            .filter(p => {
            if (st.metodo && p.metodo !== st.metodo)
                return false;
            const f = PagosView.fechaDe(p);
            if (st.desde && f < st.desde)
                return false;
            if (st.hasta && f > st.hasta)
                return false;
            if (tokens.length) {
                const est = db.find('estudiantes', p.estudianteId);
                const pen = db.find('pensiones', p.pensionId);
                const hay = fmt.norm(`${est?.nombres || ''} ${est?.apellidos || ''} ${est?.dni || ''} ${p.numeroOperacion || ''} ${pen?.concepto || ''} ${p.reciboNumero || ''} ${p.metodo || ''}`);
                if (!tokens.every(t => hay.includes(t)))
                    return false;
            }
            return true;
        });
    },
    fila(p) {
        const est = db.find('estudiantes', p.estudianteId);
        const pen = db.find('pensiones', p.pensionId);
        const isPend = p.estado === 'Pendiente';
        return [
            `<div>
          <span class="text-xs font-bold text-slate-800">${fmt.date(p.fechaPago)}</span>
          <p class="text-[11px] text-slate-400">${fmt.timeAgo(p.fechaReporte)}</p>
        </div>`,
            `<div>
          <a href="#estudiantes?id=${p.estudianteId}" class="font-bold text-slate-800 hover:text-brand">${fmt.esc(est ? `${est.nombres} ${est.apellidos}` : '—')}</a>
          <p class="text-xs text-slate-400">DNI ${est?.dni || '—'}</p>
        </div>`,
            `<span class="font-semibold text-slate-700">${fmt.esc(pen?.concepto || 'Cuota')}</span>`,
            UI.method(p.metodo),
            `<div><code class="text-xs bg-slate-100 px-2 py-1 rounded font-bold">${fmt.esc(p.numeroOperacion)}</code>${moraChip(p) ? `<div>${moraChip(p)}</div>` : ''}</div>`,
            p.comprobante ? `
          <button class="flex items-center gap-2 text-xs font-semibold text-brand hover:underline" data-view-voucher="${p.id}">
            <img src="${p.comprobante}" class="w-8 h-8 rounded object-cover border" alt="Voucher">
            <span>Ver voucher</span>
          </button>
        ` : '<span class="text-xs text-slate-400">Sin voucher (Efectivo)</span>',
            `<span class="font-extrabold text-base ${p.estado === 'Aprobado' ? 'text-emerald-600' : 'text-slate-900'}">${fmt.money(p.monto)}</span>`,
            `<div>
          ${UI.badge(p.estado)}
          ${p.motivoRechazo ? `<p class="text-[11px] text-red-500 mt-1 max-w-[160px] truncate" title="${fmt.esc(p.motivoRechazo)}">${fmt.esc(p.motivoRechazo)}</p>` : ''}
        </div>`,
            `<div class="actions">
          ${isPend ? `
            <button class="btn btn-success btn-sm" data-approve="${p.id}">
              <i class="fa-solid fa-check"></i> Aprobar
            </button>
            <button class="btn btn-danger btn-sm" data-reject="${p.id}">
              <i class="fa-solid fa-xmark"></i> Rechazar
            </button>
          ` : ''}
          ${p.estado === 'Aprobado' ? `
            <button class="btn btn-secondary btn-sm" data-print-recibo="${p.id}">
              <i class="fa-solid fa-print"></i> Recibo ${p.reciboNumero || ''}
            </button>
          ` : ''}
        </div>`
        ];
    },
    resultado(st) {
        const base = PagosView.base(st);
        const cuenta = e => base.filter(p => p.estado === e).length;
        const delEstado = st.tab === 'todos' ? base : base.filter(p => p.estado === st.tab);
        const esCola = st.tab === 'Pendiente';
        const filtrados = (esCola ? Cola.desde(delEstado) : Pila.desde(delEstado)).toArray();
        const total = filtrados.length;
        const paginas = Math.max(1, Math.ceil(total / PagosView.POR_PAGINA));
        st.page = Math.min(st.page, paginas);
        const ini = (st.page - 1) * PagosView.POR_PAGINA;
        const visibles = filtrados.slice(ini, ini + PagosView.POR_PAGINA);
        const montoTotal = fmt.sum(filtrados, p => p.monto);
        const montoAprob = fmt.sum(filtrados.filter(p => p.estado === 'Aprobado'), p => p.monto);
        const nums = [];
        for (let i = 1; i <= paginas; i++) {
            if (i === 1 || i === paginas || Math.abs(i - st.page) <= 1)
                nums.push(i);
            else if (nums[nums.length - 1] !== '…')
                nums.push('…');
        }
        const paginacion = paginas > 1 ? `
        <div class="flex items-center justify-between flex-wrap gap-3 pt-1">
          <p class="text-xs text-slate-500">Mostrando <b>${ini + 1}–${ini + visibles.length}</b> de <b>${total}</b> pagos</p>
          <div class="flex items-center gap-1 flex-wrap">
            <button class="btn btn-secondary btn-sm" data-page="${st.page - 1}" ${st.page === 1 ? 'disabled' : ''}><i class="fa-solid fa-chevron-left"></i> Anterior</button>
            ${nums.map(n => n === '…'
            ? '<span class="px-1 text-slate-400">…</span>'
            : `<button class="btn ${n === st.page ? 'btn-primary' : 'btn-secondary'} btn-sm" data-page="${n}">${n}</button>`).join('')}
            <button class="btn btn-secondary btn-sm" data-page="${st.page + 1}" ${st.page === paginas ? 'disabled' : ''}>Siguiente <i class="fa-solid fa-chevron-right"></i></button>
          </div>
        </div>` : '';
        return `

        <div class="tabs">
          <button class="tab ${st.tab === 'Pendiente' ? 'active' : ''}" data-tab="Pendiente">
            <i class="fa-solid fa-clock"></i> Pendientes de Revisión <span class="count">${cuenta('Pendiente')}</span>
          </button>
          <button class="tab ${st.tab === 'Aprobado' ? 'active' : ''}" data-tab="Aprobado">
            <i class="fa-solid fa-circle-check"></i> Aprobados <span class="count">${cuenta('Aprobado')}</span>
          </button>
          <button class="tab ${st.tab === 'Rechazado' ? 'active' : ''}" data-tab="Rechazado">
            <i class="fa-solid fa-circle-xmark"></i> Rechazados <span class="count">${cuenta('Rechazado')}</span>
          </button>
          <button class="tab ${st.tab === 'todos' ? 'active' : ''}" data-tab="todos">
            Todos los Pagos <span class="count">${base.length}</span>
          </button>
        </div>

        ${st.tab === 'Pendiente' && cuenta('Pendiente') > 0 ? `
          <div class="alert alert-info">
            <i class="fa-solid fa-circle-info ai"></i>
            <div>
              <b>Regla de Negocio:</b> Los pagos en estado <i>Pendiente</i> NO reducen la deuda del estudiante ni se computan como ingresos confirmados hasta que usted presione <b>Aprobar</b>.
              <br><span class="text-xs"><i class="fa-solid fa-people-line"></i> <b>Cola de verificación (FIFO):</b> se atiende primero el pago reportado hace más tiempo.</span>
            </div>
          </div>
        ` : ''}

        ${total > 0 ? `
          <div class="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
            <p><b class="text-slate-800">${total}</b> ${total === 1 ? 'pago' : 'pagos'}${PagosView.hayFiltros(st) ? ' con los filtros aplicados' : ''}
              · Total <b class="text-slate-800">${fmt.money(montoTotal)}</b>
              ${st.tab === 'todos' ? `· Aprobado <b class="text-emerald-600">${fmt.money(montoAprob)}</b>` : ''}</p>
            <span class="chip ${esCola ? 'chip-info' : ''}" title="${esCola ? 'Cola (FIFO): el primero que reportó es el primero en atenderse' : 'Pila (LIFO): el último pago aparece primero'}">
              <i class="fa-solid ${esCola ? 'fa-people-line' : 'fa-layer-group'}"></i> ${esCola ? 'Cola · más antiguos primero' : 'Pila · más recientes primero'}
            </span>
          </div>` : ''}

        ${total === 0
            ? UI.empty(PagosView.hayFiltros(st) ? 'No se encontraron pagos con los filtros aplicados.' : 'No hay pagos en esta categoría.', PagosView.hayFiltros(st) ? 'fa-magnifying-glass' : 'fa-circle-check', PagosView.hayFiltros(st) ? '<button class="btn btn-secondary btn-sm" data-limpiar-pagos><i class="fa-solid fa-eraser"></i> Limpiar filtros</button>' : '')
            : UI.table({
                cls: 'no-auto-page',
                cols: [
                    { label: 'Fecha Reporte' },
                    { label: 'Estudiante' },
                    { label: 'Concepto / Cuota' },
                    { label: 'Método' },
                    { label: 'N° Operación' },
                    { label: 'Comprobante' },
                    { label: 'Monto Abono', cls: 'num' },
                    { label: 'Estado' },
                    { label: 'Acciones de Verificación', cls: 'nowrap text-right' }
                ],
                rows: visibles.map(p => PagosView.fila(p))
            })}

        ${paginacion}
      `;
    },
    render(params) {
        const st = PagosView.leer(params);
        const metodos = ['Yape', 'Plin', 'Efectivo', 'Transferencia'];
        return `
        <div class="card space-y-5">
          <div class="page-head">
            <div>
              <h3 class="page-title">Módulo de Verificación de Pagos</h3>
              <p class="page-desc">Valide o rechace transferencias digitales reportadas antes de su impacto financiero.</p>
            </div>
            <div class="page-actions">
              <button class="btn btn-success" id="btn-pago-efectivo">
                <i class="fa-solid fa-cash-register"></i> Registrar Pago en Efectivo (Caja)
              </button>
            </div>
          </div>


          <div class="space-y-3">
            <div class="grid grid-cols-1 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-3">
              <div class="input-icon">
                <i class="fa-solid fa-magnifying-glass"></i>
                <input type="search" id="filtro-pag-q" class="input" autocomplete="off"
                       placeholder="Buscar por estudiante, DNI, N° operación, concepto o recibo..." value="${fmt.esc(st.q)}">
              </div>
              <select id="filtro-pag-met" class="select" aria-label="Método de pago">
                <option value="">Todos los métodos</option>
                ${metodos.map(m => `<option value="${m}" ${st.metodo === m ? 'selected' : ''}>${m}</option>`).join('')}
              </select>
              <input type="date" id="filtro-pag-desde" class="input" title="Desde" aria-label="Fecha desde" value="${st.desde}">
              <input type="date" id="filtro-pag-hasta" class="input" title="Hasta" aria-label="Fecha hasta" value="${st.hasta}">
            </div>
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <span class="text-slate-500 font-semibold">Fecha:</span>
              <button type="button" class="btn btn-secondary btn-sm" data-rango="hoy">Hoy</button>
              <button type="button" class="btn btn-secondary btn-sm" data-rango="7d">Últimos 7 días</button>
              <button type="button" class="btn btn-secondary btn-sm" data-rango="mes">Este mes</button>
              <button type="button" class="btn btn-soft-danger btn-sm" id="btn-limpiar-pagos" data-limpiar-pagos ${PagosView.hayFiltros(st) ? '' : 'hidden'}>
                <i class="fa-solid fa-eraser"></i> Limpiar filtros
              </button>
            </div>
          </div>

          <div id="pagos-resultado" class="space-y-5">${PagosView.resultado(st)}</div>
        </div>
      `;
    },
    mount(params, root) {
        const st = PagosView.leer(params);
        const q = document.getElementById('filtro-pag-q');
        const met = document.getElementById('filtro-pag-met');
        const desde = document.getElementById('filtro-pag-desde');
        const hasta = document.getElementById('filtro-pag-hasta');
        const btnLimpiar = document.getElementById('btn-limpiar-pagos');
        const pintar = (irArriba = false) => {
            document.getElementById('pagos-resultado').innerHTML = PagosView.resultado(st);
            btnLimpiar.hidden = !PagosView.hayFiltros(st);
            PagosView.guardarUrl(st);
            if (irArriba) {
                const y = document.getElementById('pagos-resultado').getBoundingClientRect().top + window.scrollY - 90;
                window.scrollTo({ top: Math.max(0, y) });
            }
        };
        const leerControles = () => {
            st.q = q.value.trim();
            st.metodo = met.value;
            st.desde = desde.value;
            st.hasta = hasta.value;
            if (st.desde && st.hasta && st.desde > st.hasta) {
                [st.desde, st.hasta] = [st.hasta, st.desde];
                desde.value = st.desde;
                hasta.value = st.hasta;
            }
            st.page = 1;
            pintar();
        };
        q.addEventListener('input', fmt.debounce(leerControles, 250));
        [met, desde, hasta].forEach(el => el.addEventListener('change', leerControles));
        root.addEventListener('click', e => {
            const tab = e.target.closest('[data-tab]');
            if (tab) {
                st.tab = tab.dataset.tab;
                st.page = 1;
                pintar();
                return;
            }
            const pag = e.target.closest('[data-page]');
            if (pag && !pag.disabled) {
                st.page = parseInt(pag.dataset.page, 10) || 1;
                pintar(true);
                return;
            }
            const rango = e.target.closest('[data-rango]');
            if (rango) {
                const hoy = fmt.today();
                if (rango.dataset.rango === 'hoy') {
                    desde.value = hoy;
                    hasta.value = hoy;
                }
                else if (rango.dataset.rango === '7d') {
                    desde.value = fmt.addDays(hoy, -6);
                    hasta.value = hoy;
                }
                else {
                    desde.value = hoy.slice(0, 8) + '01';
                    hasta.value = hoy;
                }
                leerControles();
                return;
            }
            if (e.target.closest('[data-limpiar-pagos]')) {
                q.value = '';
                met.value = '';
                desde.value = '';
                hasta.value = '';
                leerControles();
            }
        });
        document.getElementById('btn-pago-efectivo')?.addEventListener('click', () => PagosView.modalPagoEfectivo());
        root.addEventListener('click', async (e) => {
            const btnV = e.target.closest('[data-view-voucher]');
            if (btnV) {
                const pg = db.find('pagos', btnV.dataset.viewVoucher);
                if (pg?.comprobante)
                    UI.viewImage(pg.comprobante, `Voucher de Operación ${pg.numeroOperacion}`);
                return;
            }
            const btnA = e.target.closest('[data-approve]');
            if (btnA) {
                await Actions.aprobarPago(btnA.dataset.approve);
                Shell.refresh();
                return;
            }
            const btnR = e.target.closest('[data-reject]');
            if (btnR) {
                await Actions.rechazarPago(btnR.dataset.reject);
                Shell.refresh();
                return;
            }
            const btnP = e.target.closest('[data-print-recibo]');
            if (btnP) {
                docs.printRecibo(btnP.dataset.printRecibo);
            }
        });
    },
    modalPagoEfectivo() {
        const pagosAll = db.all('pagos');
        const html = `
        <form id="form-pago-efectivo" class="space-y-4">
          <div class="field">
            <label class="label">Estudiante <span class="text-red-500">*</span></label>
            ${Buscador.html({ id: 'ef-estudiante' })}
          </div>

          <div class="field">
            <label class="label">Pensión u Obligación a Pagar <span class="text-red-500">*</span></label>
            <select name="pensionId" id="ef-pension" class="select" required>
              <option value="">Primero seleccione estudiante...</option>
            </select>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="field">
              <label class="label">Monto a Cobrar en Efectivo (S/) <span class="text-red-500">*</span></label>
              <input type="number" step="0.01" min="0.01" name="monto" id="ef-monto" class="input font-bold bg-slate-50 cursor-not-allowed" placeholder="Elija la cuota" readonly required>
              <span class="hint" id="ef-monto-hint">Se cobra el total de la cuota; no se aceptan pagos parciales.</span>
            </div>
            <div class="field">
              <label class="label">Fecha de Cobro</label>
              <input type="date" name="fechaPago" class="input" value="${fmt.today()}" min="${fmt.addDays(fmt.today(), -RULES.diasPagoAtras)}" max="${fmt.today()}" required>
            </div>
          </div>

          <div class="modal-footer -mx-6 -mb-6 mt-6">
            <button type="button" class="btn btn-secondary" data-close>Cancelar</button>
            <button type="submit" class="btn btn-success"><i class="fa-solid fa-receipt"></i> Cobrar y Emitir Recibo</button>
          </div>
        </form>
      `;
        UI.openModal({
            title: 'Cobro en Efectivo (Caja Academia)',
            subtitle: 'El pago se aprueba y contabiliza de inmediato emitiendo el recibo interno',
            icon: 'fa-cash-register',
            body: html,
            size: 'md'
        });
        UI.initSearchSelect();
        const selE = document.getElementById('ef-estudiante');
        const selP = document.getElementById('ef-pension');
        const inM = document.getElementById('ef-monto');
        selE.addEventListener('change', () => {
            const estId = selE.value;
            inM.value = '';
            inM.removeAttribute('max');
            if (!estId) {
                selP.innerHTML = '<option value="">Primero seleccione estudiante...</option>';
                return;
            }
            const pens = finance.pensionesDe(estId, pagosAll).filter(p => !p.anulada && p.saldo > 0);
            if (pens.length === 0) {
                selP.innerHTML = '<option value="">El estudiante no tiene saldos pendientes.</option>';
                return;
            }
            const hab = finance.habilitadas(estId, pagosAll);
            const opcion = p => {
                const enRevision = p.disponible <= 0;
                const bloqueada = !enRevision && !hab.ids.has(p.id);
                const total = `Total: S/ ${(p.saldo + p.mora).toFixed(2)}${p.mora > 0 ? ` (incl. mora S/ ${p.mora.toFixed(2)})` : ''}`;
                const marca = enRevision ? ' · pago en revisión' : bloqueada ? ' · pague primero la cuota anterior' : '';
                return `<option value="${p.id}" ${enRevision || bloqueada ? 'disabled' : ''}>${bloqueada ? '🔒 ' : ''}${fmt.esc(p.concepto)} - ${total}${marca}</option>`;
            };
            const grupos = new Map();
            pens.forEach(p => {
                const k = p.matriculaId || p.cicloId || 'individual';
                if (!grupos.has(k))
                    grupos.set(k, []);
                grupos.get(k).push(p);
            });
            const etiqueta = (k, lista) => {
                const m = db.find('matriculas', k);
                const c = db.find('ciclos', m ? m.cicloId : lista[0].cicloId);
                const prg = c ? db.find('programas', c.programaId) : null;
                return `${prg ? (prg.siglas || prg.nombre) : ''}${c ? ' · ' + c.nombre : ''}${m ? '' : ' · Obligaciones individuales'}`.replace(/^ · /, '');
            };
            selP.innerHTML = '<option value="">Seleccione cuota...</option>' +
                [...grupos.entries()].map(([k, lista]) => {
                    lista.sort((a, b) => (b.tipo === 'Matrícula') - (a.tipo === 'Matrícula'));
                    return `<optgroup label="${fmt.esc(etiqueta(k, lista))}">${lista.map(opcion).join('')}</optgroup>`;
                }).join('');
        });
        const fechaCobro = () => { const f = document.querySelector('#form-pago-efectivo [name=fechaPago]')?.value; return f && f <= fmt.today() ? f : fmt.today(); };
        const actualizarMax = () => {
            const pen = selP.value ? db.find('pensiones', selP.value) : null;
            const hint = document.getElementById('ef-monto-hint');
            if (!pen) {
                inM.value = '';
                inM.removeAttribute('max');
                hint.textContent = 'Se cobra el total de la cuota; no se aceptan pagos parciales.';
                return;
            }
            const inf = finance.info(pen, db.all('pagos'));
            const f = fechaCobro();
            const mora = inf.moraFija ? inf.mora : finance.moraA(inf, f);
            const max = finance.disponibleA(inf, f);
            inM.value = max.toFixed(2);
            inM.max = max.toFixed(2);
            hint.innerHTML = `Se cobra el total de la cuota: S/ ${max.toFixed(2)} (saldo${mora > 0 ? ` + mora de S/ ${mora.toFixed(2)}` : ''}). No se aceptan pagos parciales.` +
                (mora > 0 ? ` <button type="button" class="mora-eye" data-mora="${inf.id}" data-mora-fecha="${f}" title="Ver detalle de la mora"><i class="fa-solid fa-eye"></i></button>` : '');
        };
        selP.addEventListener('change', () => actualizarMax());
        document.querySelector('#form-pago-efectivo [name=fechaPago]')?.addEventListener('change', () => actualizarMax());
        document.getElementById('form-pago-efectivo').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const estId = fd.get('estudianteId');
            const pensionId = fd.get('pensionId');
            const fechaPago = fd.get('fechaPago');
            const est = db.find('estudiantes', estId);
            const pen = db.find('pensiones', pensionId);
            if (!est)
                return UI.toast('Seleccione un estudiante de la lista');
            if (!pen)
                return UI.toast('Seleccione la pensión u obligación a pagar');
            const hab = finance.habilitadas(estId, db.all('pagos'));
            if (!hab.ids.has(pen.id))
                return UI.toast('Esta cuota está bloqueada: primero debe cancelarse la cuota anterior (la matrícula va primero).', 'warning');
            const monto = finance.disponibleA(finance.info(pen, db.all('pagos')), fechaPago);
            if (!(monto > 0))
                return UI.toast('Esta cuota no tiene monto por cobrar (pago en revisión o ya cancelada).', 'warning');
            const saved = await Cargando.ejecutar(() => paymentReview.registerCash({
                estudianteId: estId,
                pensionId,
                monto,
                fechaPago
            }), 'Registrando pago…');
            UI.closeModal();
            UI.toast(`Pago registrado con Recibo ${saved.reciboNumero}`);
            docs.printRecibo(saved.id);
            Shell.refresh();
        });
    }
};
export { PagosView };
