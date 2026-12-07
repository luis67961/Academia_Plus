import { db } from '../../services/store.js';
import { finance } from '../../core/finance.js';
import { ACADEMIA, MESES } from '../../config/constants.js';
import { UI } from '../../ui/ui.js';
import { Shell } from '../../ui/shell.js';
import { Pager } from '../../ui/pager.js';
import { excel } from '../../export/spreadsheet.js';
import * as fmt from '../../utils/format.js';
import { admin } from '../context.js';
const ReportesView = {
    title: 'Reportes y Estadísticas',
    subtitle: 'Generación de reportes de ingresos, morosidad y padrón con exportación a Excel y PDF',
    render(params) {
        const tipo = params.tipo || 'ingresos';
        const pagos = db.all('pagos');
        const pensiones = db.all('pensiones').filter(p => !p.anulada);
        const matriculas = db.all('matriculas');
        const aniosSet = new Set();
        pagos.forEach(p => p.fechaPago && aniosSet.add(p.fechaPago.slice(0, 4)));
        pensiones.forEach(p => p.fechaVencimiento && aniosSet.add(p.fechaVencimiento.slice(0, 4)));
        matriculas.forEach(m => m.fecha && aniosSet.add(m.fecha.slice(0, 4)));
        const anioActual = String(new Date().getFullYear());
        aniosSet.add(anioActual);
        const anios = Array.from(aniosSet).sort().reverse();
        return `
        <div class="card space-y-5">
          <div class="page-head">
            <div>
              <h3 class="page-title">Centro de Reportes Financieros</h3>
              <p class="page-desc">Consulte métricas para auditoría contable y gestión de cobranzas</p>
            </div>
            <div class="page-actions">
              <button class="btn btn-secondary" id="btn-export-excel" disabled>
                <i class="fa-solid fa-file-excel text-emerald-600"></i> Exportar a Excel (.xlsx)
              </button>
              <button class="btn btn-primary" id="btn-print-report" disabled>
                <i class="fa-solid fa-print"></i> Imprimir / Exportar a PDF
              </button>
            </div>
          </div>

          <div class="tabs">
            <button class="tab ${tipo === 'ingresos' ? 'active' : ''}" data-tipo="ingresos">
              <i class="fa-solid fa-hand-holding-dollar"></i> Recaudación e Ingresos
            </button>
            <button class="tab ${tipo === 'morosidad' ? 'active' : ''}" data-tipo="morosidad">
              <i class="fa-solid fa-triangle-exclamation"></i> Morosidad y Saldos Vencidos
            </button>
            <button class="tab ${tipo === 'matriculas' ? 'active' : ''}" data-tipo="matriculas">
              <i class="fa-solid fa-address-book"></i> Padrón de Matrículas
            </button>
          </div>


          <div class="filters" style="--fcols:3">
            <select id="filtro-rep-mes" class="select">
              <option value="">Todos los meses</option>
              ${MESES.map((m, idx) => `<option value="${fmt.pad(idx + 1, 2)}">${m}</option>`).join('')}
            </select>
            <select id="filtro-rep-anio" class="select">
              ${anios.map(a => `<option value="${a}" ${a === anioActual ? 'selected' : ''}>${a}</option>`).join('')}
            </select>
            <button class="btn btn-primary" id="btn-generar-reporte">
              <i class="fa-solid fa-arrow-rotate-right"></i> Generar reporte
            </button>
          </div>

          <div id="report-printable-area">
            ${UI.empty('Seleccione el periodo y pulse Generar reporte', 'fa-calendar-days')}
          </div>
        </div>
      `;
    },
    mount(params, root) {
        const tipo = params.tipo || 'ingresos';
        const btnExcel = document.getElementById('btn-export-excel');
        const btnPrint = document.getElementById('btn-print-report');
        const btnGenerar = document.getElementById('btn-generar-reporte');
        const selMes = document.getElementById('filtro-rep-mes');
        const selAnio = document.getElementById('filtro-rep-anio');
        const area = document.getElementById('report-printable-area');
        let reporteGenerado = null;
        root.querySelectorAll('.tab').forEach(t => {
            t.addEventListener('click', () => {
                Shell.go('reportes', { tipo: t.dataset.tipo });
            });
        });
        const resetReporte = () => {
            if (btnExcel)
                btnExcel.disabled = true;
            if (btnPrint)
                btnPrint.disabled = true;
            reporteGenerado = null;
            if (area)
                area.innerHTML = UI.empty('Seleccione el periodo y pulse Generar reporte', 'fa-calendar-days');
        };
        selMes?.addEventListener('change', resetReporte);
        selAnio?.addEventListener('change', resetReporte);
        btnGenerar?.addEventListener('click', () => {
            const mes = selMes.value;
            const anio = selAnio.value;
            const prefix = mes ? `${anio}-${mes}` : `${anio}-`;
            const periodCode = mes ? `${anio}-${mes}` : anio;
            const periodLabel = mes ? `${MESES[parseInt(mes, 10) - 1]} ${anio}` : `Año ${anio}`;
            const pagos = db.all('pagos');
            const pensiones = db.all('pensiones').filter(p => !p.anulada);
            const matriculas = db.all('matriculas');
            if (tipo === 'ingresos') {
                const pagosAprobados = pagos.filter(p => p.estado === 'Aprobado' && p.fechaPago && p.fechaPago.startsWith(prefix))
                    .slice().sort((a, b) => b.fechaPago.localeCompare(a.fechaPago));
                if (pagosAprobados.length === 0) {
                    area.innerHTML = UI.empty('No se encontraron registros para el periodo seleccionado.', 'fa-inbox');
                    btnExcel.disabled = true;
                    btnPrint.disabled = true;
                    reporteGenerado = null;
                    return;
                }
                const total = fmt.sum(pagosAprobados, p => p.monto);
                area.innerHTML = `
            <div class="space-y-4">
              <div class="flex items-center justify-between">
                <div>
                  <h4 class="font-extrabold text-navy text-lg">Reporte de Recaudación e Ingresos Confirmados</h4>
                  <p class="text-xs text-slate-500">Periodo: <b>${periodLabel}</b> · Monto total verificado: <b>${fmt.money(total)}</b> (${pagosAprobados.length} pagos)</p>
                </div>
              </div>
              ${UI.table({
                    cols: [
                        { label: 'Recibo N°' },
                        { label: 'Fecha' },
                        { label: 'Estudiante / DNI' },
                        { label: 'Concepto' },
                        { label: 'Método' },
                        { label: 'N° Operación' },
                        { label: 'Importe Cobrado', cls: 'num' }
                    ],
                    rows: pagosAprobados.map(p => {
                        const est = db.find('estudiantes', p.estudianteId);
                        const pen = db.find('pensiones', p.pensionId);
                        return [
                            `<b>${p.reciboNumero || '—'}</b>`,
                            fmt.date(p.fechaPago),
                            `${fmt.esc(est ? `${est.nombres} ${est.apellidos}` : '—')} (DNI ${est?.dni || ''})`,
                            fmt.esc(pen?.concepto || 'Cuota'),
                            p.metodo,
                            fmt.esc(p.numeroOperacion),
                            `<span class="font-bold text-emerald-700">${fmt.money(p.monto)}</span>`
                        ];
                    }),
                    foot: `<tfoot><tr><td colspan="6" class="text-right">TOTAL GENERAL COBRADO (${periodLabel}):</td><td class="num font-extrabold text-emerald-700">${fmt.money(total)}</td></tr></tfoot>`
                })}
            </div>
          `;
                btnExcel.disabled = false;
                btnPrint.disabled = false;
                reporteGenerado = { tipo, periodCode, periodLabel, items: pagosAprobados };
            }
            else if (tipo === 'morosidad') {
                const todasVencidas = pensiones.map(p => finance.info(p, pagos)).filter(p => p.estado === 'Vencida');
                const vencidas = todasVencidas.filter(p => p.fechaVencimiento && p.fechaVencimiento.startsWith(prefix));
                if (vencidas.length === 0) {
                    area.innerHTML = UI.empty('No se encontraron registros para el periodo seleccionado.', 'fa-circle-check');
                    btnExcel.disabled = true;
                    btnPrint.disabled = true;
                    reporteGenerado = null;
                    return;
                }
                const deudaTotal = fmt.sum(vencidas, p => p.saldo + p.mora);
                const moraTotalRep = fmt.sum(vencidas, p => p.mora);
                area.innerHTML = `
            <div class="space-y-4">
              <div class="flex items-center justify-between">
                <div>
                  <h4 class="font-extrabold text-red-600 text-lg">Reporte de Morosidad y Pensiones Vencidas</h4>
                  <p class="text-xs text-slate-500">Periodo: <b>${periodLabel}</b> · Deuda total vencida: <b>${fmt.money(deudaTotal)}</b> (incluye mora de <b>${fmt.money(moraTotalRep)}</b>) en ${vencidas.length} cuotas</p>
                </div>
              </div>
              ${UI.table({
                    cols: [
                        { label: 'Estudiante' },
                        { label: 'DNI' },
                        { label: 'Apoderado / Teléfono' },
                        { label: 'Concepto' },
                        { label: 'Fecha Vence' },
                        { label: 'Días Atraso', cls: 'num' },
                        { label: 'Saldo', cls: 'num' },
                        { label: 'Mora', cls: 'num' },
                        { label: 'Total a Pagar', cls: 'num' }
                    ],
                    rows: vencidas.map(p => {
                        const est = db.find('estudiantes', p.estudianteId);
                        return [
                            `<b>${fmt.esc(est ? `${est.nombres} ${est.apellidos}` : '—')}</b>`,
                            est?.dni || '—',
                            `${fmt.esc(est?.apoderado?.nombre || '—')} (Tel: ${est?.apoderado?.telefono || '—'})`,
                            fmt.esc(p.concepto),
                            fmt.date(p.fechaVencimiento),
                            `<span class="font-bold text-red-600">${p.diasAtraso} días</span>`,
                            `<span class="font-bold text-slate-700">${fmt.money(p.saldo)}</span>`,
                            p.mora > 0 ? `<span class="font-bold text-amber-600">+ ${fmt.money(p.mora)}</span> <button type="button" class="mora-eye" data-mora="${p.id}" title="Ver cómo se calculó la mora"><i class="fa-solid fa-eye"></i></button>` : '—',
                            `<span class="font-extrabold text-red-600">${fmt.money(p.saldo + p.mora)}</span>`
                        ];
                    }),
                    foot: `<tfoot><tr><td colspan="6" class="text-right">TOTAL DEUDA VENCIDA (${periodLabel}):</td><td class="num font-bold">${fmt.money(fmt.sum(vencidas, p => p.saldo))}</td><td class="num font-bold text-amber-600">${fmt.money(moraTotalRep)}</td><td class="num font-extrabold text-red-600">${fmt.money(deudaTotal)}</td></tr></tfoot>`
                })}
            </div>
          `;
                btnExcel.disabled = false;
                btnPrint.disabled = false;
                reporteGenerado = { tipo, periodCode, periodLabel, items: vencidas };
            }
            else {
                const matriculasFiltradas = matriculas.filter(m => m.fecha && m.fecha.startsWith(prefix));
                if (matriculasFiltradas.length === 0) {
                    area.innerHTML = UI.empty('No se encontraron registros para el periodo seleccionado.', 'fa-inbox');
                    btnExcel.disabled = true;
                    btnPrint.disabled = true;
                    reporteGenerado = null;
                    return;
                }
                area.innerHTML = `
            <div class="space-y-4">
              <div class="flex items-center justify-between">
                <div>
                  <h4 class="font-extrabold text-navy text-lg">Reporte de Matrículas por Ciclo</h4>
                  <p class="text-xs text-slate-500">Periodo: <b>${periodLabel}</b> · Total matriculados: <b>${matriculasFiltradas.length}</b></p>
                </div>
              </div>
              ${UI.table({
                    cols: [
                        { label: 'Código' },
                        { label: 'Estudiante' },
                        { label: 'DNI' },
                        { label: 'Programa' },
                        { label: 'Ciclo' },
                        { label: 'Fecha' },
                        { label: 'Estado' }
                    ],
                    rows: matriculasFiltradas.map(m => {
                        const est = db.find('estudiantes', m.estudianteId);
                        const prg = db.find('programas', m.programaId);
                        const cic = db.find('ciclos', m.cicloId);
                        return [
                            m.codigo,
                            fmt.esc(est ? `${est.nombres} ${est.apellidos}` : '—'),
                            est?.dni || '—',
                            fmt.esc(prg?.nombre || '—'),
                            fmt.esc(cic?.nombre || '—'),
                            fmt.date(m.fecha),
                            UI.badge(m.estado)
                        ];
                    })
                })}
            </div>
          `;
                btnExcel.disabled = false;
                btnPrint.disabled = false;
                reporteGenerado = { tipo, periodCode, periodLabel, items: matriculasFiltradas };
            }
        });
        btnExcel?.addEventListener('click', async () => {
            if (!reporteGenerado)
                return;
            const xl = excel;
            if (!xl.disponible()) {
                return UI.alert('Excel no disponible', 'No se pudo cargar el generador de Excel. Verifique su conexión a internet y recargue la página.', 'warning');
            }
            const { tipo: tp, periodCode, periodLabel, items } = reporteGenerado;
            const nombre = est => (est ? `${est.nombres} ${est.apellidos}` : '—');
            let cfg;
            if (tp === 'ingresos') {
                const total = fmt.sum(items, p => p.monto);
                const porMetodo = {};
                items.forEach(p => { const m = porMetodo[p.metodo] || (porMetodo[p.metodo] = { n: 0, t: 0 }); m.n++; m.t = fmt.round2(m.t + Number(p.monto)); });
                const filasRes = Object.entries(porMetodo).sort((a, b) => b[1].t - a[1].t).map(([m, v]) => [m, v.n, v.t]);
                filasRes.push(['TOTAL', items.length, total]);
                cfg = {
                    hoja: 'Ingresos', archivo: 'Reporte_Ingresos', titulo: 'REPORTE DE RECAUDACIÓN E INGRESOS CONFIRMADOS',
                    columnas: [
                        { titulo: 'Recibo N°', ancho: 14, tipo: 'codigo' }, { titulo: 'Fecha', ancho: 13, tipo: 'fecha' },
                        { titulo: 'Estudiante', ancho: 32, tipo: 'texto' }, { titulo: 'DNI', ancho: 12, tipo: 'codigo' },
                        { titulo: 'Concepto', ancho: 30, tipo: 'texto' }, { titulo: 'Método', ancho: 14, tipo: 'texto' },
                        { titulo: 'N° Operación', ancho: 15, tipo: 'codigo' }, { titulo: 'Importe Cobrado', ancho: 17, tipo: 'dinero' }
                    ],
                    filas: items.map(p => {
                        const est = db.find('estudiantes', p.estudianteId), pen = db.find('pensiones', p.pensionId);
                        return [p.reciboNumero || '—', xl.fecha(p.fechaPago), nombre(est), est?.dni || '', pen?.concepto || 'Cuota', p.metodo, String(p.numeroOperacion || ''), Number(p.monto)];
                    }),
                    totales: { etiqueta: `TOTAL GENERAL COBRADO (${periodLabel}):`, columnas: [{ idx: 8, tipo: 'suma', valor: total }] },
                    resumen: { titulo: 'Resumen de ingresos por método de pago', encabezados: ['Método de pago', 'N° de pagos', 'Total cobrado'], tipos: ['texto', 'entero', 'dinero'], filas: filasRes, ultimaEsTotal: true }
                };
            }
            else if (tp === 'morosidad') {
                const total = fmt.sum(items, p => p.saldo + p.mora);
                const totalSaldo = fmt.sum(items, p => p.saldo);
                const totalMora = fmt.sum(items, p => p.mora);
                const tramos = [['De 1 a 30 días', 1, 30], ['De 31 a 60 días', 31, 60], ['De 61 a 90 días', 61, 90], ['Más de 90 días', 91, Infinity]];
                const filasRes = tramos.map(([l, a, b]) => {
                    const g = items.filter(p => p.diasAtraso >= a && p.diasAtraso <= b);
                    return [l, g.length, fmt.sum(g, p => p.saldo + p.mora)];
                });
                filasRes.push(['TOTAL', items.length, total]);
                cfg = {
                    hoja: 'Morosidad', archivo: 'Reporte_Morosidad', titulo: 'REPORTE DE MOROSIDAD Y PENSIONES VENCIDAS',
                    columnas: [
                        { titulo: 'Estudiante', ancho: 32, tipo: 'texto' }, { titulo: 'DNI', ancho: 12, tipo: 'codigo' },
                        { titulo: 'Apoderado', ancho: 28, tipo: 'texto' }, { titulo: 'Teléfono Apoderado', ancho: 17, tipo: 'codigo' },
                        { titulo: 'Concepto', ancho: 28, tipo: 'texto' }, { titulo: 'Vencimiento', ancho: 14, tipo: 'fecha' },
                        { titulo: 'Días de Atraso', ancho: 13, tipo: 'entero' }, { titulo: 'Saldo (sin mora)', ancho: 17, tipo: 'dinero' },
                        { titulo: 'Mora', ancho: 14, tipo: 'dinero' }, { titulo: 'Total a Pagar', ancho: 17, tipo: 'dinero' }
                    ],
                    filas: items.map(p => {
                        const est = db.find('estudiantes', p.estudianteId);
                        return [nombre(est), est?.dni || '', est?.apoderado?.nombre || '—', est?.apoderado?.telefono || '—', p.concepto, xl.fecha(p.fechaVencimiento), Number(p.diasAtraso), Number(p.saldo), Number(p.mora), Number(fmt.round2(p.saldo + p.mora))];
                    }),
                    totales: { etiqueta: `TOTAL DEUDA VENCIDA (${periodLabel}):`, columnas: [{ idx: 8, tipo: 'suma', valor: totalSaldo }, { idx: 9, tipo: 'suma', valor: totalMora }, { idx: 10, tipo: 'suma', valor: total }] },
                    resumen: { titulo: 'Antigüedad de la deuda vencida', encabezados: ['Antigüedad de la deuda', 'N° de cuotas', 'Deuda vencida (con mora)'], tipos: ['texto', 'entero', 'dinero'], filas: filasRes, ultimaEsTotal: true }
                };
            }
            else {
                const total = fmt.sum(items, m => m.montoMatricula);
                const porPrg = {};
                items.forEach(m => {
                    const nom = db.find('programas', m.programaId)?.nombre || '—';
                    const g = porPrg[nom] || (porPrg[nom] = { n: 0, a: 0, t: 0 });
                    g.n++;
                    if (m.estado === 'Activa')
                        g.a++;
                    g.t = fmt.round2(g.t + Number(m.montoMatricula || 0));
                });
                const filasRes = Object.entries(porPrg).sort((a, b) => b[1].n - a[1].n).map(([n, g]) => [n, g.n, g.a, g.t]);
                filasRes.push(['TOTAL', items.length, items.filter(m => m.estado === 'Activa').length, total]);
                cfg = {
                    hoja: 'Matrículas', archivo: 'Reporte_Matriculas', titulo: 'REPORTE DE MATRÍCULAS POR CICLO',
                    columnas: [
                        { titulo: 'Código', ancho: 16, tipo: 'codigo' }, { titulo: 'Estudiante', ancho: 32, tipo: 'texto' },
                        { titulo: 'DNI', ancho: 12, tipo: 'codigo' }, { titulo: 'Programa', ancho: 30, tipo: 'texto' },
                        { titulo: 'Ciclo', ancho: 12, tipo: 'codigo' }, { titulo: 'Fecha', ancho: 13, tipo: 'fecha' },
                        { titulo: 'Estado', ancho: 12, tipo: 'codigo' }, { titulo: 'Monto Matrícula', ancho: 17, tipo: 'dinero' }
                    ],
                    filas: items.map(m => {
                        const est = db.find('estudiantes', m.estudianteId), prg = db.find('programas', m.programaId), cic = db.find('ciclos', m.cicloId);
                        return [m.codigo, nombre(est), est?.dni || '', prg?.nombre || '—', cic?.nombre || '—', xl.fecha(m.fecha), m.estado, Number(m.montoMatricula || 0)];
                    }),
                    totales: { etiqueta: `TOTAL: ${items.length} MATRÍCULAS (${periodLabel}):`, columnas: [{ idx: 8, tipo: 'suma', valor: total }] },
                    resumen: { titulo: 'Matrículas por programa académico', encabezados: ['Programa', 'Matrículas', 'Activas', 'Monto total'], tipos: ['texto', 'entero', 'entero', 'dinero'], filas: filasRes, ultimaEsTotal: true }
                };
            }
            btnExcel.disabled = true;
            try {
                const blob = await xl.generar({ ...cfg, periodo: periodLabel, usuario: admin.nombre });
                UI.download(`${cfg.archivo}_${periodCode}.xlsx`, blob, blob.type);
                UI.toast('Archivo Excel (.xlsx) descargado');
            }
            catch (err) {
                console.error(err);
                UI.alert('No se pudo generar el Excel', 'Ocurrió un problema al crear el archivo. Intente nuevamente.', 'error');
            }
            finally {
                btnExcel.disabled = false;
            }
        });
        btnPrint?.addEventListener('click', () => {
            if (!reporteGenerado)
                return;
            const contenidoArea = Pager.sinPaginar(area);
            const titulos = { ingresos: 'Recaudación e Ingresos', morosidad: 'Morosidad y Saldos Vencidos', matriculas: 'Padrón de Matrículas' };
            const nomReporte = titulos[reporteGenerado.tipo] || 'Reporte Financiero';
            const html = `
          <div class="report-head">
            <div>
              <h2 class="text-2xl font-extrabold text-navy">PLUSTWENTY ACADEMIA PREUNIVERSITARIA</h2>
              <p class="text-xs text-slate-500">RUC ${ACADEMIA.ruc} · ${ACADEMIA.direccion}</p>
              <p class="text-sm font-bold text-slate-700 mt-1">Periodo: ${reporteGenerado.periodLabel}</p>
            </div>
            <div class="text-right">
              <p class="text-xs font-bold text-slate-600">Fecha de emisión: ${fmt.today()}</p>
              <p class="text-xs text-slate-400">Generado por: ${admin.nombre}</p>
            </div>
          </div>
          ${contenidoArea}
        `;
            UI.printHTML(`Reporte de ${nomReporte} (${reporteGenerado.periodLabel}) · PLUSTWENTY`, html);
        });
    }
};
export { ReportesView };
