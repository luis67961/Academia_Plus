import { db, enrollmentRegistration } from '../../services/store.js';
import { audit } from '../../services/events.js';
import { UI } from '../../ui/ui.js';
import { Shell } from '../../ui/shell.js';
import * as fmt from '../../utils/format.js';
import { Buscador } from '../search.js';
import { Cargando } from '../../ui/loading.js';
const MatriculasView = {
    title: 'Gestión de Matrículas',
    subtitle: 'Registro de matrículas por ciclo, control de estado y generación de cronograma',
    render(params) {
        const ciclos = db.all('ciclos');
        const matriculas = db.all('matriculas').slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
        const estudiantes = db.all('estudiantes');
        const prgFiltro = params.prg || '';
        const cicFiltro = params.cic || '';
        const estFiltro = params.estado || '';
        const busqueda = (params.q || '').toLowerCase();
        const filtradas = matriculas.filter(m => {
            if (prgFiltro && m.programaId !== prgFiltro)
                return false;
            if (cicFiltro && m.cicloId !== cicFiltro)
                return false;
            if (estFiltro && m.estado !== estFiltro)
                return false;
            if (busqueda) {
                const est = estudiantes.find(e => e.id === m.estudianteId);
                const t = `${m.codigo} ${est?.nombres} ${est?.apellidos} ${est?.dni}`.toLowerCase();
                if (!t.includes(busqueda))
                    return false;
            }
            return true;
        });
        return `
        <div class="card space-y-4">
          <div class="page-head">
            <div>
              <h3 class="page-title">Padrón de Matrículas</h3>
              <p class="page-desc">Total registradas: ${matriculas.length} | Activas: ${matriculas.filter(m => m.estado === 'Activa').length}</p>
            </div>
            <div class="page-actions">
              <button class="btn btn-primary" id="btn-nueva-mat">
                <i class="fa-solid fa-plus"></i> Nueva Matrícula
              </button>
            </div>
          </div>


          <div class="filters" style="--fcols:3">
            <div class="input-icon">
              <i class="fa-solid fa-magnifying-glass"></i>
              <input type="search" id="filtro-mat-q" class="input" placeholder="Buscar por código, DNI o estudiante..." value="${fmt.esc(params.q || '')}">
            </div>
            ${Buscador.html({ tipo: 'programa', name: 'prg', id: 'filtro-mat-prg', filtro: true, valor: prgFiltro, placeholder: 'Todos los programas (escriba nombre o siglas)' })}
            <select id="filtro-mat-cic" class="select">
              <option value="">Todos los ciclos</option>
              ${ciclos.map(c => { const pr = db.find('programas', c.programaId); return `<option value="${c.id}" ${cicFiltro === c.id ? 'selected' : ''}>${fmt.esc((pr ? (pr.siglas || pr.nombre) + ' · ' : '') + c.nombre)}</option>`; }).join('')}
            </select>
            <select id="filtro-mat-est" class="select">
              <option value="">Todos los estados</option>
              <option value="Activa" ${estFiltro === 'Activa' ? 'selected' : ''}>Activas</option>
              <option value="Inactiva" ${estFiltro === 'Inactiva' ? 'selected' : ''}>Inactivas</option>
            </select>
          </div>


          ${filtradas.length === 0 ? UI.empty('No se encontraron matrículas con los filtros aplicados.') : UI.table({
            cols: [
                { label: 'Código Matrícula' },
                { label: 'Estudiante' },
                { label: 'Programa / Ciclo' },
                { label: 'Fecha' },
                { label: 'Costo Matrícula', cls: 'num' },
                { label: 'Estado' },
                { label: 'Acciones', cls: 'nowrap text-right' }
            ],
            rows: filtradas.map(m => {
                const est = db.find('estudiantes', m.estudianteId);
                const cic = db.find('ciclos', m.cicloId);
                const prg = db.find('programas', m.programaId);
                const isActive = m.estado === 'Activa';
                return [
                    `<span class="font-extrabold text-navy">${fmt.esc(m.codigo)}</span>`,
                    `<div>
                  <a href="#estudiantes?id=${m.estudianteId}" class="font-bold text-slate-800 hover:text-brand">${fmt.esc(est ? `${est.nombres} ${est.apellidos}` : '—')}</a>
                  <p class="text-xs text-slate-400">DNI ${est?.dni || '—'}</p>
                </div>`,
                    `<div>
                  <p class="font-semibold text-slate-800">${fmt.esc(prg?.nombre || '—')}</p>
                  <p class="text-xs text-slate-500">${fmt.esc(cic?.nombre || '—')} (${cic?.modalidad || ''})</p>
                </div>`,
                    `<span class="text-xs font-semibold">${fmt.date(m.fecha)}</span>`,
                    `<span class="font-bold">${fmt.money(m.montoMatricula)}</span>`,
                    UI.badge(m.estado),
                    `<div class="actions">
                  <button class="btn btn-secondary btn-sm" data-edit-mat="${m.id}" title="Editar matrícula"><i class="fa-solid fa-pen-to-square"></i></button>
                  <button class="btn ${isActive ? 'btn-soft-danger' : 'btn-soft-success'} btn-sm" data-toggle-mat="${m.id}" title="${isActive ? 'Desactivar matrícula' : 'Activar matrícula'}">
                    <i class="fa-solid ${isActive ? 'fa-ban' : 'fa-check'}"></i>
                    <span>${isActive ? 'Desactivar' : 'Activar'}</span>
                  </button>
                </div>`
                ];
            })
        })}
        </div>
      `;
    },
    mount(_params, root) {
        const applyFilters = () => {
            Shell.go('matriculas', {
                q: document.getElementById('filtro-mat-q').value.trim(),
                prg: document.getElementById('filtro-mat-prg').value,
                cic: document.getElementById('filtro-mat-cic').value,
                estado: document.getElementById('filtro-mat-est').value
            });
        };
        document.getElementById('filtro-mat-q').addEventListener('input', fmt.debounce(applyFilters, 300));
        document.getElementById('filtro-mat-prg').addEventListener('change', applyFilters);
        document.getElementById('filtro-mat-cic').addEventListener('change', applyFilters);
        document.getElementById('filtro-mat-est').addEventListener('change', applyFilters);
        document.getElementById('btn-nueva-mat')?.addEventListener('click', () => MatriculasView.modalCrear());
        root.addEventListener('click', async (e) => {
            const btnEdit = e.target.closest('[data-edit-mat]');
            if (btnEdit) {
                MatrasEdit(btnEdit.dataset.editMat);
                return;
            }
            const btnToggle = e.target.closest('[data-toggle-mat]');
            if (btnToggle) {
                const mat = db.find('matriculas', btnToggle.dataset.toggleMat);
                if (!mat)
                    return;
                const nuevoEstado = mat.estado === 'Activa' ? 'Inactiva' : 'Activa';
                const r = await UI.reason({
                    title: `¿${nuevoEstado === 'Inactiva' ? 'Desactivar' : 'Activar'} matrícula ${mat.codigo}?`,
                    text: `Regla de negocio: las matrículas no se eliminan para conservar la trazabilidad histórica. Ingrese el motivo de este cambio:`,
                    placeholder: 'Motivo del cambio de estado (ej: Retiro voluntario, cambio de sede, reincorporación)...',
                    danger: nuevoEstado === 'Inactiva',
                    confirmText: `Confirmar (${nuevoEstado})`
                });
                if (!r || !r.motivo)
                    return;
                await Cargando.ejecutar(async () => {
                    await db.update('matriculas', mat.id, {
                        estado: nuevoEstado,
                        observacion: r.motivo
                    });
                    await audit(`Cambió estado de matrícula ${mat.codigo} a ${nuevoEstado}`, 'Gestión de Matrículas', `Motivo: ${r.motivo}`);
                }, 'Actualizando matrícula…');
                UI.toast(`Matrícula marcada como ${nuevoEstado}`, 'success');
                Shell.refresh();
            }
        });
    },
    modalCrear() {
        const ciclos = db.all('ciclos').filter(c => c.activo);
        const html = `
        <form id="form-nueva-mat" class="space-y-4">
          <div class="field">
            <label class="label">Estudiante <span class="text-red-500">*</span></label>
            ${Buscador.html({})}
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="field">
              <label class="label">Programa Académico <span class="text-red-500">*</span></label>
              ${Buscador.html({ tipo: 'programa', name: 'programaId', id: 'mat-modal-prg' })}
            </div>
            <div class="field">
              <label class="label">Ciclo Académico <span class="text-red-500">*</span></label>
              <select name="cicloId" id="mat-modal-cic" class="select" required>
                <option value="">Primero elija programa...</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="field">
              <label class="label">Fecha de Matrícula</label>
              <input type="date" name="fecha" class="input" value="${fmt.today()}" min="${fmt.addDays(fmt.today(), -365)}" max="${fmt.addDays(fmt.today(), 365)}" required>
            </div>
            <div class="field">
              <label class="label">Monto de Matrícula (S/)</label>
              <input type="number" step="0.01" name="montoMatricula" id="mat-modal-monto" class="input font-bold bg-slate-50 cursor-not-allowed" placeholder="Elija el ciclo" readonly tabindex="-1" required>
              <p class="text-xs text-slate-400 mt-1">Monto fijo definido en la configuración del ciclo.</p>
            </div>
          </div>

          <div class="bg-blue-50 border border-blue-200 p-3 rounded-xl text-xs text-blue-800 space-y-1">
            <p class="font-bold"><i class="fa-solid fa-circle-info"></i> Generación automática de obligaciones:</p>
            <p>Al confirmar la matrícula se generará automáticamente el cargo de Matrícula y el cronograma de pensiones mensuales según las cuotas definidas para el ciclo.</p>
          </div>

          <div class="modal-footer -mx-6 -mb-6 mt-6">
            <button type="button" class="btn btn-secondary" data-close>Cancelar</button>
            <button type="submit" class="btn btn-primary"><i class="fa-solid fa-save"></i> Registrar Matrícula</button>
          </div>
        </form>
      `;
        UI.openModal({
            title: 'Nueva Matrícula de Estudiante',
            subtitle: 'Asignación de programa, ciclo y generación de pensiones',
            icon: 'fa-file-signature',
            body: html,
            size: 'md'
        });
        UI.initSearchSelect();
        const selPrg = document.getElementById('mat-modal-prg');
        const selCic = document.getElementById('mat-modal-cic');
        const inMonto = document.getElementById('mat-modal-monto');
        selPrg.addEventListener('change', () => {
            const prgId = selPrg.value;
            const cicDisponibles = ciclos.filter(c => c.programaId === prgId);
            selCic.innerHTML = '<option value="">Seleccione ciclo...</option>' +
                cicDisponibles.map(c => `<option value="${c.id}" data-mat="${c.matricula}" data-pen="${c.pension}">${fmt.esc(c.nombre)} (${c.modalidad}) - Matrícula: S/ ${c.matricula}</option>`).join('');
        });
        selCic.addEventListener('change', () => {
            const opt = selCic.selectedOptions[0];
            inMonto.value = (opt && opt.dataset.mat) ? opt.dataset.mat : '';
        });
        document.getElementById('form-nueva-mat').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const estId = fd.get('estudianteId');
            const cicloId = fd.get('cicloId');
            const programaId = fd.get('programaId');
            const fecha = fd.get('fecha');
            const ciclo = db.find('ciclos', cicloId);
            const est = db.find('estudiantes', estId);
            if (!est)
                return UI.toast('Seleccione un estudiante de la lista');
            if (!ciclo)
                return UI.toast('Seleccione el programa y el ciclo');
            const monto = Number(ciclo.matricula) || 0;
            const saved = await Cargando.ejecutar(() => enrollmentRegistration.register({
                estudianteId: estId,
                cicloId,
                programaId,
                fecha,
                montoMatricula: monto
            }), 'Registrando matrícula…');
            UI.closeModal();
            UI.toast(`Matrícula ${saved.codigo} creada exitosamente con sus pensiones`);
            Shell.refresh();
        });
    }
};
function MatrasEdit(matId) {
    const mat = db.find('matriculas', matId);
    if (!mat)
        return;
    const est = db.find('estudiantes', mat.estudianteId);
    const cic = db.find('ciclos', mat.cicloId);
    const html = `
      <form id="form-edit-mat" class="space-y-4">
        <div>
          <p class="text-sm font-bold text-slate-800">${fmt.esc(est?.nombres)} ${fmt.esc(est?.apellidos)}</p>
          <p class="text-xs text-slate-500">Matrícula: <b>${mat.codigo}</b> | Ciclo: <b>${cic?.nombre || ''}</b></p>
        </div>

        <div class="field">
          <label class="label">Fecha de Matrícula</label>
          <input type="date" name="fecha" class="input" value="${mat.fecha}" min="${fmt.addDays(fmt.today(), -1095)}" max="${fmt.addDays(fmt.today(), 365)}" required>
        </div>

        <div class="field">
          <label class="label">Observaciones / Anotaciones</label>
          <textarea name="observacion" data-v="texto" maxlength="200" class="textarea" rows="3">${fmt.esc(mat.observacion || '')}</textarea>
        </div>

        <div class="modal-footer -mx-6 -mb-6 mt-6">
          <button type="button" class="btn btn-secondary" data-close>Cancelar</button>
          <button type="submit" class="btn btn-primary"><i class="fa-solid fa-save"></i> Guardar Cambios</button>
        </div>
      </form>
    `;
    UI.openModal({
        title: `Editar Matrícula ${mat.codigo}`,
        icon: 'fa-pen-to-square',
        body: html,
        size: 'md'
    });
    document.getElementById('form-edit-mat').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        await Cargando.ejecutar(async () => {
            await db.update('matriculas', mat.id, {
                fecha: fd.get('fecha'),
                observacion: fd.get('observacion')
            });
            await audit(`Editó matrícula ${mat.codigo}`, 'Gestión de Matrículas');
        }, 'Guardando matrícula…');
        UI.closeModal();
        UI.toast('Matrícula actualizada');
        Shell.refresh();
    });
}
export { MatriculasView };
