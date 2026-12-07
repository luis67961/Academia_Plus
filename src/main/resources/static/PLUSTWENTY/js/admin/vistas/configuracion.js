import { db } from '../../services/store.js';
import { audit } from '../../services/events.js';
import { UI } from '../../ui/ui.js';
import { Shell } from '../../ui/shell.js';
import { Forms } from '../../ui/forms.js';
import { Cargando } from '../../ui/loading.js';
import { RULES } from '../../core/rules.js';
import * as fmt from '../../utils/format.js';
import { Buscador } from '../search.js';
const ConfiguracionView = {
    title: 'Configuración Académica',
    subtitle: 'Administración de la oferta formativa, programas preuniversitarios, ciclos y tarifas',
    render() {
        const programas = db.all('programas');
        const ciclos = db.all('ciclos');
        return `
        <div class="space-y-6">

          <div class="card space-y-4">
            <div class="card-head">
              <div>
                <h3 class="card-title"><i class="fa-solid fa-graduation-cap"></i> Programas Académicos</h3>
                <p class="card-sub">Universidades de destino y áreas de preparación</p>
              </div>
              <button class="btn btn-primary btn-sm" id="btn-nuevo-prg">
                <i class="fa-solid fa-plus"></i> Nuevo Programa
              </button>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              ${programas.map(p => `
                <div class="prog-card" style="--pc:${p.color || '#1E3A8A'}">
                  <div class="flex items-center justify-between mb-2">
                    <span class="font-extrabold text-base text-slate-800">${fmt.esc(p.nombre)}</span>
                    <span class="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">${fmt.esc(p.siglas)}</span>
                  </div>
                  <p class="text-xs text-slate-500 line-clamp-2 mb-3">${fmt.esc(p.descripcion || '')}</p>
                  <div class="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                    ${UI.badge(p.activo ? 'Activo' : 'Inactivo')}
                    <button class="btn btn-secondary btn-sm" data-edit-prg="${p.id}"><i class="fa-solid fa-pen"></i></button>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>


          <div class="card space-y-4">
            <div class="card-head">
              <div>
                <h3 class="card-title"><i class="fa-solid fa-calendar-week"></i> Ciclos y Tarifas</h3>
                <p class="card-sub">Costos de matrícula, cuotas de pensión y fechas de inicio/fin</p>
              </div>
              <button class="btn btn-primary btn-sm" id="btn-nuevo-cic">
                <i class="fa-solid fa-plus"></i> Nuevo Ciclo
              </button>
            </div>

            ${UI.table({
            cols: [
                { label: 'Programa' },
                { label: 'Ciclo' },
                { label: 'Modalidad' },
                { label: 'Duración' },
                { label: 'Tarifa Matrícula', cls: 'num' },
                { label: 'Pensión Mensual', cls: 'num' },
                { label: 'Cuotas', cls: 'num' },
                { label: 'Acciones', cls: 'nowrap text-right' }
            ],
            rows: ciclos.map(c => {
                const prg = db.find('programas', c.programaId);
                return [
                    `<b>${fmt.esc(prg?.nombre || '—')}</b>`,
                    `<span class="font-bold text-navy">${fmt.esc(c.nombre)}</span>`,
                    `<span class="badge badge-info">${fmt.esc(c.modalidad)}</span>`,
                    `<span class="text-xs">${fmt.date(c.fechaInicio)} al ${fmt.date(c.fechaFin)}</span>`,
                    `<span class="font-semibold">${fmt.money(c.matricula)}</span>`,
                    `<span class="font-bold text-emerald-700">${fmt.money(c.pension)}</span>`,
                    `<b>${c.cuotas} cuotas</b>`,
                    `<div class="actions">
                    <button class="btn btn-secondary btn-sm" data-edit-cic="${c.id}"><i class="fa-solid fa-pen"></i></button>
                  </div>`
                ];
            })
        })}
          </div>
        </div>
      `;
    },
    mount(_params, root) {
        document.getElementById('btn-nuevo-prg')?.addEventListener('click', () => ConfiguracionView.modalPrograma());
        document.getElementById('btn-nuevo-cic')?.addEventListener('click', () => ConfiguracionView.modalCiclo());
        root.addEventListener('click', e => {
            const btnP = e.target.closest('[data-edit-prg]');
            if (btnP)
                ConfiguracionView.modalPrograma(btnP.dataset.editPrg);
            const btnC = e.target.closest('[data-edit-cic]');
            if (btnC)
                ConfiguracionView.modalCiclo(btnC.dataset.editCic);
        });
    },
    modalPrograma(prgId = null) {
        const p = prgId ? db.find('programas', prgId) : null;
        const html = `
        <form id="form-prg" class="space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="field">
              <label class="label">Nombre del Programa <span class="text-red-500">*</span></label>
              <input type="text" name="nombre" data-v="titulo" class="input" value="${fmt.esc(p?.nombre || '')}" required placeholder="Ej: Universidad Nacional de Trujillo">
            </div>
            <div class="field">
              <label class="label">Siglas / Código <span class="text-red-500">*</span></label>
              <input type="text" name="siglas" data-v="siglas" class="input uppercase" value="${fmt.esc(p?.siglas || '')}" required placeholder="UNT">
            </div>
          </div>
          <div class="field">
            <label class="label">Descripción</label>
            <textarea name="descripcion" data-v="texto" maxlength="200" class="textarea" rows="2">${fmt.esc(p?.descripcion || '')}</textarea>
          </div>
          <div class="field">
            <label class="label">Color Distintivo</label>
            <input type="color" name="color" class="h-10 w-20 rounded cursor-pointer" value="${p?.color || '#1E3A8A'}">
          </div>
          <div class="modal-footer -mx-6 -mb-6 mt-6">
            <button type="button" class="btn btn-secondary" data-close>Cancelar</button>
            <button type="submit" class="btn btn-primary"><i class="fa-solid fa-save"></i> Guardar</button>
          </div>
        </form>
      `;
        UI.openModal({
            title: p ? `Editar Programa ${p.nombre}` : 'Nuevo Programa Académico',
            icon: 'fa-graduation-cap',
            body: html,
            size: 'md'
        });
        document.getElementById('form-prg').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const data = {
                nombre: fd.get('nombre').trim(),
                siglas: fd.get('siglas').trim().toUpperCase(),
                descripcion: fd.get('descripcion').trim(),
                color: fd.get('color'),
                activo: true
            };
            await Cargando.ejecutar(async () => {
                if (p) {
                    await db.update('programas', p.id, data);
                    await audit(`Actualizó programa académico ${data.nombre}`, 'Configuración Académica');
                }
                else {
                    await db.insert('programas', data, 'prg');
                    await audit(`Creó nuevo programa académico ${data.nombre}`, 'Configuración Académica');
                }
            }, 'Guardando programa…');
            UI.closeModal();
            UI.toast('Programa guardado');
            Shell.refresh();
        });
    },
    modalCiclo(cicId = null) {
        const c = cicId ? db.find('ciclos', cicId) : null;
        const RC = RULES.ciclo;
        const hoy = fmt.today();
        const mesSiguiente = n => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() + n, 1); };
        const iniDefecto = fmt.toISO(mesSiguiente(1));
        const finDefecto = fmt.toISO(new Date(mesSiguiente(1).getFullYear(), mesSiguiente(1).getMonth() + 4, 15));
        const nombreDefecto = `${iniDefecto.slice(0, 4)}-${Number(iniDefecto.slice(5, 7)) <= 6 ? 'I' : 'II'}`;
        const minInicio = c ? (c.fechaInicio < hoy ? c.fechaInicio : hoy) : hoy;
        const minFin = c ? (c.fechaFin < hoy ? c.fechaFin : hoy) : hoy;
        const maxInicio = fmt.addDays(hoy, Math.round(RC.mesesAnticipacionMax * 30.4));
        const maxFin = fmt.addDays(maxInicio, RC.duracionMaxDias);
        const orig = c ? { programaId: c.programaId, nombre: c.nombre, fechaInicio: c.fechaInicio, fechaFin: c.fechaFin, cuotas: String(c.cuotas) } : null;
        const sinCambios = (form, campos) => !!orig && campos.every(k => String(form.elements[k].value) === String(orig[k]));
        const V = Forms.validadores;
        V['ciclo-nombre'] = (el, form) => {
            if (sinCambios(form, ['programaId', 'nombre', 'fechaInicio']))
                return '';
            const anio = (/^(\d{4})/.exec(el.value) || [])[1];
            const inicio = form.elements.fechaInicio.value;
            if (anio && inicio && anio !== inicio.slice(0, 4))
                return `El nombre indica el año ${anio}, pero el ciclo inicia en ${inicio.slice(0, 4)}.`;
            const repetido = db.all('ciclos').some(x => x.id !== cicId && x.programaId === form.elements.programaId.value && String(x.nombre).toUpperCase() === el.value.toUpperCase());
            return repetido ? `Ya existe un ciclo "${el.value.toUpperCase()}" para este programa.` : '';
        };
        V['ciclo-fin'] = (el, form) => {
            if (sinCambios(form, ['fechaInicio', 'fechaFin', 'cuotas']))
                return '';
            const inicio = form.elements.fechaInicio.value;
            if (!inicio)
                return '';
            const dias = fmt.daysBetween(inicio, el.value);
            if (dias < RC.duracionMinDias)
                return `Un ciclo debe durar al menos ${RC.duracionMinDias} días.`;
            if (dias > RC.duracionMaxDias)
                return 'Un ciclo no puede durar más de 12 meses. Revise la fecha de fin.';
            const n = parseInt(form.elements.cuotas.value, 10) || 0;
            if (n >= 1) {
                const di = fmt.parseDate(inicio);
                const ultima = fmt.toISO(new Date(di.getFullYear(), di.getMonth() + n - 1, 15));
                if (el.value < ultima)
                    return `Con ${n} ${n === 1 ? 'pensión' : 'pensiones'}, la última vence el ${Forms.esFecha(ultima)}: el ciclo no puede terminar antes. Amplíe la fecha de fin o reduzca las pensiones.`;
            }
            return '';
        };
        const html = `
        <form id="form-cic" class="space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="field">
              <label class="label">Programa Académico <span class="text-red-500">*</span></label>
                           ${Buscador.html({ tipo: 'programa', name: 'programaId', id: 'cic-modal-prg', valor: c?.programaId || '' })}
            </div>
            <div class="field">
              <label class="label">Nombre del Ciclo <span class="text-red-500">*</span></label>
              <input type="text" name="nombre" data-v="ciclo" data-validar="ciclo-nombre" class="input uppercase" value="${fmt.esc(c?.nombre || nombreDefecto)}" required placeholder="${nombreDefecto}">
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div class="field">
              <label class="label">Modalidad</label>
              <select name="modalidad" class="select">
                <option value="Regular" ${c?.modalidad === 'Regular' ? 'selected' : ''}>Regular</option>
                <option value="Intensivo" ${c?.modalidad === 'Intensivo' ? 'selected' : ''}>Intensivo</option>
                <option value="Repaso" ${c?.modalidad === 'Repaso' ? 'selected' : ''}>Repaso</option>
                <option value="Verano" ${c?.modalidad === 'Verano' ? 'selected' : ''}>Verano</option>
              </select>
            </div>
            <div class="field">
              <label class="label">Fecha Inicio</label>
              <input type="date" name="fechaInicio" class="input" value="${c?.fechaInicio || iniDefecto}" min="${minInicio}" max="${maxInicio}"
                data-min-msg="${c ? 'No se puede adelantar el inicio a una fecha anterior a la ya registrada.' : 'No se puede crear un ciclo que ya empezó: el inicio debe ser hoy o una fecha futura.'}"
                data-max-msg="Un ciclo no puede crearse con más de ${RC.mesesAnticipacionMax} meses de anticipación." required>
            </div>
            <div class="field">
              <label class="label">Fecha Fin</label>
              <input type="date" name="fechaFin" data-after="fechaInicio" data-after-msg="La fecha de fin debe ser posterior a la fecha de inicio." data-validar="ciclo-fin" class="input" value="${c?.fechaFin || finDefecto}" min="${minFin}" max="${maxFin}"
                data-min-msg="La fecha de fin no puede ser anterior a hoy." required>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div class="field">
              <label class="label">Costo Matrícula (S/)</label>
              <input type="number" step="0.01" min="0" max="500" name="matricula" class="input" value="${c?.matricula ?? 150}" required>
            </div>
            <div class="field">
              <label class="label">Pensión Mensual (S/)</label>
              <input type="number" step="0.01" min="1" max="500" name="pension" class="input" value="${c?.pension ?? 400}" required>
            </div>
            <div class="field">
              <label class="label">N° de Pensiones</label>
              <input type="number" step="1" min="1" max="10" name="cuotas" class="input" value="${c?.cuotas ?? 4}" required>
            </div>
          </div>

          <div class="modal-footer -mx-6 -mb-6 mt-6">
            <button type="button" class="btn btn-secondary" data-close>Cancelar</button>
            <button type="submit" class="btn btn-primary"><i class="fa-solid fa-save"></i> Guardar Ciclo</button>
          </div>
        </form>
      `;
        UI.openModal({
            title: c ? `Editar Ciclo ${c.nombre}` : 'Nuevo Ciclo Académico y Tarifas',
            icon: 'fa-calendar-plus',
            body: html,
            size: 'lg'
        });
        document.getElementById('form-cic').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const data = {
                programaId: fd.get('programaId'),
                nombre: fd.get('nombre').trim(),
                modalidad: fd.get('modalidad'),
                fechaInicio: fd.get('fechaInicio'),
                fechaFin: fd.get('fechaFin'),
                matricula: parseFloat(fd.get('matricula')) || 0,
                pension: parseFloat(fd.get('pension')) || 0,
                cuotas: parseInt(fd.get('cuotas')) || 4,
                activo: true
            };
            await Cargando.ejecutar(async () => {
                if (c) {
                    await db.update('ciclos', c.id, data);
                    await audit(`Actualizó ciclo ${data.nombre}`, 'Configuración Académica');
                }
                else {
                    await db.insert('ciclos', data, 'cic');
                    await audit(`Creó nuevo ciclo ${data.nombre}`, 'Configuración Académica');
                }
            }, 'Guardando ciclo…');
            UI.closeModal();
            UI.toast('Ciclo guardado exitosamente');
            Shell.refresh();
        });
    }
};
export { ConfiguracionView };
