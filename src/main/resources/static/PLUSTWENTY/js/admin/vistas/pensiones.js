import { db } from '../../services/store.js';
import { audit } from '../../services/events.js';
import { finance } from '../../core/finance.js';
import { UI } from '../../ui/ui.js';
import { Shell } from '../../ui/shell.js';
import * as fmt from '../../utils/format.js';
import { Buscador } from '../search.js';
import { Cargando } from '../../ui/loading.js';
const PensionesView = {
    title: 'Gestión de Pensiones',
    subtitle: 'Cronogramas de pago, cuotas individuales y vencimientos',
    render(params) {
        const ciclos = db.all('ciclos');
        const pensiones = db.all('pensiones').filter(p => !p.anulada);
        const pagos = db.all('pagos');
        const cicFiltro = params.cic || '';
        const estadoFiltro = params.estado || '';
        const busqueda = (params.q || '').toLowerCase();
        const pensionesCalculadas = pensiones.map(p => {
            const inf = finance.info(p, pagos);
            const est = db.find('estudiantes', p.estudianteId);
            const cic = db.find('ciclos', p.cicloId);
            return { ...inf, est, cic };
        });
        const filtradas = pensionesCalculadas.filter(p => {
            if (cicFiltro && p.cicloId !== cicFiltro)
                return false;
            if (estadoFiltro && p.estado !== estadoFiltro)
                return false;
            if (busqueda) {
                const t = `${p.concepto} ${p.est?.nombres} ${p.est?.apellidos} ${p.est?.dni}`.toLowerCase();
                if (!t.includes(busqueda))
                    return false;
            }
            return true;
        });
        return `
        <div class="card space-y-4">
          <div class="page-head">
            <div>
              <h3 class="page-title">Cronograma de Pensiones</h3>
              <p class="page-desc">Obligaciones activas: ${pensiones.length} | Vencidas: ${filtradas.filter(p => p.estado === 'Vencida').length}</p>
            </div>
            <div class="page-actions">
              <button class="btn btn-primary" id="btn-nueva-obligacion">
                <i class="fa-solid fa-plus"></i> Nueva Cuota Individual
              </button>
            </div>
          </div>


          <div class="filters" style="--fcols:2">
            <div class="input-icon">
              <i class="fa-solid fa-magnifying-glass"></i>
              <input type="search" id="filtro-pen-q" class="input" placeholder="Buscar por alumno, DNI o concepto..." value="${fmt.esc(params.q || '')}">
            </div>
            <select id="filtro-pen-cic" class="select">
              <option value="">Todos los ciclos</option>
              ${ciclos.map(c => { const pr = db.find('programas', c.programaId); return `<option value="${c.id}" ${cicFiltro === c.id ? 'selected' : ''}>${fmt.esc((pr ? (pr.siglas || pr.nombre) + ' · ' : '') + c.nombre)}</option>`; }).join('')}
            </select>
            <select id="filtro-pen-est" class="select">
              <option value="">Todos los estados</option>
              <option value="Pendiente" ${estadoFiltro === 'Pendiente' ? 'selected' : ''}>Pendiente</option>
              <option value="Parcial" ${estadoFiltro === 'Parcial' ? 'selected' : ''}>Parcial</option>
              <option value="Pagada" ${estadoFiltro === 'Pagada' ? 'selected' : ''}>Pagada</option>
              <option value="Vencida" ${estadoFiltro === 'Vencida' ? 'selected' : ''}>Vencida</option>
            </select>
          </div>


          ${filtradas.length === 0 ? UI.empty('No hay pensiones que coincidan con la búsqueda.') : UI.table({
            cols: [
                { label: 'Estudiante' },
                { label: 'Ciclo' },
                { label: 'Concepto' },
                { label: 'Vencimiento' },
                { label: 'Importe', cls: 'num' },
                { label: 'Abonado', cls: 'num' },
                { label: 'Saldo', cls: 'num' },
                { label: 'Estado' },
                { label: 'Acciones', cls: 'nowrap text-right' }
            ],
            rows: filtradas.map(p => [
                `<div>
                <a href="#estudiantes?id=${p.estudianteId}" class="font-bold text-slate-800 hover:text-brand">${fmt.esc(p.est ? `${p.est.nombres} ${p.est.apellidos}` : '—')}</a>
                <p class="text-xs text-slate-400">DNI ${p.est?.dni || '—'}</p>
              </div>`,
                `<span class="text-xs font-semibold">${fmt.esc(p.cic?.nombre || '—')}</span>`,
                `<span class="font-semibold text-slate-800">${fmt.esc(p.concepto)}</span>`,
                `<div>
                <span class="text-xs font-semibold ${p.estado === 'Vencida' ? 'text-red-600 font-bold' : 'text-slate-600'}">${fmt.date(p.fechaVencimiento)}</span>
                ${p.diasAtraso > 0 ? `<p class="text-[10px] text-red-500 font-bold">${p.diasAtraso} días atraso</p>` : ''}
              </div>`,
                fmt.money(p.importe),
                `<span class="font-bold text-emerald-700">${fmt.money(p.abonado)}</span>`,
                UI.saldoMora(p),
                UI.badge(p.estado),
                `<div class="actions">
                <button class="btn btn-secondary btn-sm" data-pen-ajuste="${p.id}" title="Ajustar fecha o importe"><i class="fa-solid fa-calendar-pen"></i></button>
              </div>`
            ])
        })}
        </div>
      `;
    },
    mount(_params, root) {
        const applyFilters = () => {
            Shell.go('pensiones', {
                q: document.getElementById('filtro-pen-q').value.trim(),
                cic: document.getElementById('filtro-pen-cic').value,
                estado: document.getElementById('filtro-pen-est').value
            });
        };
        document.getElementById('filtro-pen-q').addEventListener('input', fmt.debounce(applyFilters, 300));
        document.getElementById('filtro-pen-cic').addEventListener('change', applyFilters);
        document.getElementById('filtro-pen-est').addEventListener('change', applyFilters);
        document.getElementById('btn-nueva-obligacion')?.addEventListener('click', () => PensionesView.modalNuevaObligacion());
        root.addEventListener('click', async (e) => {
            const btnA = e.target.closest('[data-pen-ajuste]');
            if (btnA) {
                PensionesView.modalAjuste(btnA.dataset.penAjuste);
            }
        });
    },
    modalNuevaObligacion() {
        const html = `
        <form id="form-nueva-obl" class="space-y-4">
          <div class="field">
            <label class="label">Estudiante <span class="text-red-500">*</span></label>
            ${Buscador.html({})}
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="field">
              <label class="label">Ciclo Asociado <span class="text-red-500">*</span></label>
              ${Buscador.html({ tipo: 'ciclo', name: 'cicloId' })}
            </div>
            <div class="field">
              <label class="label">Tipo de Obligación</label>
              <select name="tipo" class="select">
                <option value="Materiales">Materiales / Separatas</option>
                <option value="Simulacro Especial">Simulacro Especial</option>
              </select>
            </div>
          </div>

          <div class="field">
            <label class="label">Concepto Descriptivo <span class="text-red-500">*</span></label>
            <input type="text" name="concepto" data-v="texto" minlength="3" maxlength="80" class="input" placeholder="Ej: Separata de Álgebra / Simulacro especial de Ciencias" required>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="field">
              <label class="label">Importe Exigible (S/) <span class="text-red-500">*</span></label>
              <input type="number" step="0.01" min="1" max="200" name="importe" class="input" placeholder="0.00" required>
            </div>
            <div class="field">
              <label class="label">Fecha de Vencimiento <span class="text-red-500">*</span></label>
              <input type="date" name="fechaVencimiento" class="input" value="${fmt.addDays(fmt.today(), 15)}" min="${fmt.today()}" max="${fmt.addDays(fmt.today(), 730)}" required>
            </div>
          </div>

          <div class="modal-footer -mx-6 -mb-6 mt-6">
            <button type="button" class="btn btn-secondary" data-close>Cancelar</button>
            <button type="submit" class="btn btn-primary"><i class="fa-solid fa-save"></i> Crear Obligación</button>
          </div>
        </form>
      `;
        UI.openModal({
            title: 'Crear Cuota u Obligación Individual',
            subtitle: 'Generación puntual de conceptos de pago',
            icon: 'fa-receipt',
            body: html,
            size: 'md'
        });
        UI.initSearchSelect();
        document.getElementById('form-nueva-obl').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const estId = fd.get('estudianteId');
            const cicloId = fd.get('cicloId');
            const est = db.find('estudiantes', estId);
            if (!est)
                return UI.toast('Seleccione un estudiante de la lista');
            if (!db.find('ciclos', cicloId))
                return UI.toast('Seleccione un ciclo de la lista');
            const nueva = await Cargando.ejecutar(() => db.insert('pensiones', {
                matriculaId: null,
                estudianteId: estId,
                cicloId,
                tipo: fd.get('tipo'),
                concepto: fd.get('concepto').trim(),
                numeroCuota: 99,
                importe: parseFloat(fd.get('importe')) || 0,
                descuento: 0,
                motivoDescuento: '',
                fechaVencimiento: fd.get('fechaVencimiento'),
                fechaCreacion: fmt.nowISO(),
                anulada: false
            }, 'pen'), 'Creando obligación…');
            await audit(`Creó obligación individual "${nueva.concepto}" para DNI ${est?.dni}`, 'Gestión de Pensiones', `Monto: S/ ${nueva.importe}`);
            UI.closeModal();
            UI.toast('Obligación creada exitosamente');
            Shell.refresh();
        });
    },
    modalAjuste(penId) {
        const pen = db.find('pensiones', penId);
        if (!pen)
            return;
        const html = `
        <form id="form-ajuste" class="space-y-4">
          <div class="field">
            <label class="label">Concepto</label>
            <input type="text" name="concepto" data-v="texto" minlength="3" maxlength="80" class="input" value="${fmt.esc(pen.concepto)}" required>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="field">
              <label class="label">Importe Base (S/)</label>
              <input type="number" step="0.01" min="1" max="${['Materiales', 'Simulacro Especial'].includes(pen.tipo) ? 200 : 500}" name="importe" class="input" value="${pen.importe}" required>
            </div>
            <div class="field">
              <label class="label">Fecha de Vencimiento</label>
              <input type="date" name="fechaVencimiento" class="input" value="${pen.fechaVencimiento}" min="${fmt.addDays(fmt.today(), -1095)}" max="${fmt.addDays(fmt.today(), 1095)}" required>
            </div>
          </div>
          <div class="modal-footer -mx-6 -mb-6 mt-6">
            <button type="button" class="btn btn-secondary" data-close>Cancelar</button>
            <button type="submit" class="btn btn-primary"><i class="fa-solid fa-save"></i> Guardar Ajuste</button>
          </div>
        </form>
      `;
        UI.openModal({
            title: 'Ajuste de Obligación',
            icon: 'fa-calendar-pen',
            body: html,
            size: 'md'
        });
        document.getElementById('form-ajuste').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            await Cargando.ejecutar(async () => {
                await db.update('pensiones', pen.id, {
                    concepto: fd.get('concepto'),
                    importe: parseFloat(fd.get('importe')) || pen.importe,
                    fechaVencimiento: fd.get('fechaVencimiento')
                });
                await audit(`Ajustó fecha/monto de pensión ${pen.id}`, 'Gestión de Pensiones');
            }, 'Guardando obligación…');
            UI.closeModal();
            UI.toast('Obligación ajustada');
            Shell.refresh();
        });
    }
};
export { PensionesView };
