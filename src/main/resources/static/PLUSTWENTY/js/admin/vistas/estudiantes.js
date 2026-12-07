import { db, studentRegistration } from '../../services/store.js';
import { audit } from '../../services/events.js';
import { finance } from '../../core/finance.js';
import { RULES, validators } from '../../core/rules.js';
import { UI } from '../../ui/ui.js';
import { Shell } from '../../ui/shell.js';
import * as fmt from '../../utils/format.js';
import { Buscador } from '../search.js';
import { Cargando } from '../../ui/loading.js';
const EstudiantesView = {
    title: 'Gestión de Estudiantes',
    subtitle: 'Padrón general de alumnos, expedientes académicos y resumen financiero 360°',
    render(params) {
        const estudiantes = db.all('estudiantes');
        const busqueda = (params.q || '').toLowerCase();
        const prgFilter = params.prg || '';
        const estadoFilter = params.estado || '';
        const filtrados = estudiantes.filter(e => {
            if (prgFilter && e.programaId !== prgFilter)
                return false;
            if (estadoFilter === 'activo' && !e.activo)
                return false;
            if (estadoFilter === 'inactivo' && e.activo)
                return false;
            if (busqueda) {
                const t = `${e.dni} ${e.nombres} ${e.apellidos} ${e.email} ${e.telefono} ${e.apoderado?.nombre || ''}`.toLowerCase();
                if (!t.includes(busqueda))
                    return false;
            }
            return true;
        });
        filtrados.sort((a, b) => {
            const da = a.fechaRegistro ? new Date(a.fechaRegistro).getTime() : 0;
            const dbTime = b.fechaRegistro ? new Date(b.fechaRegistro).getTime() : 0;
            if (dbTime !== da) {
                return dbTime - da;
            }
            return String(b.codigo || '').localeCompare(String(a.codigo || ''));
        });
        return `
        <div class="card space-y-4">
          <div class="page-head">
            <div>
              <h3 class="page-title">Padrón de Estudiantes</h3>
              <p class="page-desc">Total registrados: ${estudiantes.length} | Activos: ${estudiantes.filter(e => e.activo).length}</p>
            </div>
            <div class="page-actions">
              <button class="btn btn-primary" id="btn-nuevo-est">
                <i class="fa-solid fa-user-plus"></i> Registrar Estudiante
              </button>
            </div>
          </div>


          <div class="filters" style="--fcols:2">
            <div class="input-icon">
              <i class="fa-solid fa-magnifying-glass"></i>
              <input type="search" id="filtro-est-q" class="input" placeholder="Buscar por DNI, nombres, apellidos o apoderado..." value="${fmt.esc(params.q || '')}">
            </div>
            ${Buscador.html({ tipo: 'programa', name: 'prg', id: 'filtro-est-prg', filtro: true, valor: prgFilter, placeholder: 'Todos los programas (escriba nombre o siglas)' })}
            <select id="filtro-est-activo" class="select">
              <option value="">Todos los estados</option>
              <option value="activo" ${estadoFilter === 'activo' ? 'selected' : ''}>Activos</option>
              <option value="inactivo" ${estadoFilter === 'inactivo' ? 'selected' : ''}>Inactivos</option>
            </select>
          </div>


          ${filtrados.length === 0 ? UI.empty('No se encontraron estudiantes.') : UI.table({
            cols: [
                { label: 'DNI / Código' },
                { label: 'Estudiante' },
                { label: 'Programa Actual' },
                { label: 'Contacto' },
                { label: 'Apoderado' },
                { label: 'Estado' },
                { label: 'Acciones', cls: 'nowrap text-right' }
            ],
            rows: filtrados.map(e => {
                const prg = db.find('programas', e.programaId);
                const cic = db.find('ciclos', e.cicloId);
                return [
                    `<div>
                  <span class="font-extrabold text-navy font-mono">${fmt.esc(e.dni)}</span>
                  <p class="text-xs text-slate-400">${fmt.esc(e.codigo || '')}</p>
                </div>`,
                    `<div>
                  <button type="button" class="font-bold text-slate-800 hover:text-brand text-left" data-view-student="${e.id}">${fmt.esc(e.nombres)} ${fmt.esc(e.apellidos)}</button>
                  <p class="text-xs text-slate-400">${fmt.esc(e.colegio || 'Sin colegio registrado')}</p>
                </div>`,
                    `<div>
                  <span class="font-semibold text-slate-800">${fmt.esc(prg?.nombre || '—')}</span>
                  <p class="text-xs text-slate-500">${fmt.esc(cic?.nombre || 'Sin ciclo asignado')}</p>
                </div>`,
                    `<div>
                  <p class="text-xs font-semibold text-slate-700"><i class="fa-solid fa-phone text-slate-400 mr-1"></i>${fmt.esc(e.telefono || '—')}</p>
                  <p class="text-xs text-slate-500 truncate max-w-[180px]">${fmt.esc(e.email || '—')}</p>
                </div>`,
                    `<div>
                  <p class="text-xs font-semibold text-slate-800">${fmt.esc(e.apoderado?.nombre || '—')}</p>
                  <p class="text-[11px] text-slate-400">${fmt.esc(e.apoderado?.parentesco || 'Apoderado')} · Tel: ${fmt.esc(e.apoderado?.telefono || '—')}</p>
                </div>`,
                    UI.badge(e.activo ? 'Activo' : 'Inactivo'),
                    `<div class="actions">
                  <button class="btn btn-secondary btn-sm" data-view-student="${e.id}" title="Ver expediente y resumen financiero"><i class="fa-solid fa-folder-open"></i></button>
                  <button class="btn btn-secondary btn-sm" data-edit-student="${e.id}" title="Editar estudiante"><i class="fa-solid fa-user-pen"></i></button>
                </div>`
                ];
            })
        })}
        </div>
      `;
    },
    mount(params, root) {
        if (params.id) {
            setTimeout(() => EstudiantesView.modalExpediente(params.id), 100);
        }
        const applyFilters = () => {
            Shell.go('estudiantes', {
                q: document.getElementById('filtro-est-q').value.trim(),
                prg: document.getElementById('filtro-est-prg').value,
                estado: document.getElementById('filtro-est-activo').value
            });
        };
        document.getElementById('filtro-est-q').addEventListener('input', fmt.debounce(applyFilters, 300));
        document.getElementById('filtro-est-prg').addEventListener('change', applyFilters);
        document.getElementById('filtro-est-activo').addEventListener('change', applyFilters);
        document.getElementById('btn-nuevo-est')?.addEventListener('click', () => EstudiantesView.modalFormulario());
        root.addEventListener('click', async (e) => {
            const btnView = e.target.closest('[data-view-student]');
            if (btnView) {
                EstudiantesView.modalExpediente(btnView.dataset.viewStudent);
                return;
            }
            const btnEdit = e.target.closest('[data-edit-student]');
            if (btnEdit) {
                EstudiantesView.modalFormulario(btnEdit.dataset.editStudent);
                return;
            }
        });
    },
    modalFormulario(estId = null) {
        const esEdicion = !!estId;
        const est = esEdicion ? db.find('estudiantes', estId) : null;
        const fechaHace = anios => { const d = new Date(); d.setFullYear(d.getFullYear() - anios); return fmt.toISO(d); };
        const maxNac = fechaHace(RULES.edadMin), minNac = fechaHace(RULES.edadMax);
        const html = `
        <form id="form-estudiante" class="space-y-4">
          <div class="section-label">Datos Personales del Estudiante</div>
          ${esEdicion ? `
            <div class="alert alert-info text-xs py-2 px-3">
              <i class="fa-solid fa-lock text-brand"></i>
              <span>Por integridad académica, el DNI, nombres completos, apellidos y fecha de nacimiento no son editables tras el registro inicial.</span>
            </div>
          ` : ''}
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div class="field">
              <label class="label">DNI (8 dígitos) ${esEdicion ? '<span class="text-xs text-slate-400 font-normal">(No editable)</span>' : '<span class="text-red-500">*</span>'}</label>
              <input type="text" name="dni" maxlength="8" class="input font-mono" value="${fmt.esc(est?.dni || '')}" ${esEdicion ? 'readonly tabindex="-1"' : 'required'} placeholder="72345678">
            </div>
            <div class="field sm:col-span-2">
              <label class="label">Nombres Completos ${esEdicion ? '<span class="text-xs text-slate-400 font-normal">(No editable)</span>' : '<span class="text-red-500">*</span>'}</label>
              <input type="text" name="nombres" data-v="persona" class="input" value="${fmt.esc(est?.nombres || '')}" ${esEdicion ? 'readonly tabindex="-1"' : 'required'} placeholder="Ej: Valeria Nicole">
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="field">
              <label class="label">Apellidos ${esEdicion ? '<span class="text-xs text-slate-400 font-normal">(No editable)</span>' : '<span class="text-red-500">*</span>'}</label>
              <input type="text" name="apellidos" data-v="persona" class="input" value="${fmt.esc(est?.apellidos || '')}" ${esEdicion ? 'readonly tabindex="-1"' : 'required'} placeholder="Ej: Quispe Huamán">
            </div>
            <div class="field">
              <label class="label">Fecha de Nacimiento ${esEdicion ? '<span class="text-xs text-slate-400 font-normal">(No editable)</span>' : '<span class="text-red-500">*</span>'}</label>
              <input type="date" name="fechaNacimiento" class="input" value="${est?.fechaNacimiento || ''}" min="${minNac}" max="${maxNac}" ${esEdicion ? 'readonly tabindex="-1" style="pointer-events: none;"' : 'required'}>
              ${esEdicion ? '' : `<span class="hint">Edad permitida: de ${RULES.edadMin} a ${RULES.edadMax} años.</span>`}
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="field">
              <label class="label">Teléfono / Celular <span class="text-red-500">*</span></label>
              <input type="tel" inputmode="numeric" maxlength="9" pattern="\\d{9}" name="telefono" class="input" value="${fmt.esc(est?.telefono || '')}" required placeholder="987654321">
            </div>
            <div class="field">
              <label class="label">Correo Electrónico <span class="text-red-500">*</span></label>
              <input type="email" name="email" class="input" value="${fmt.esc(est?.email || '')}" required placeholder="ejemplo@gmail.com">
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="field">
              <label class="label">Dirección de Residencia</label>
              <input type="text" name="direccion" data-v="direccion" minlength="5" maxlength="120" class="input" value="${fmt.esc(est?.direccion || '')}" placeholder="Av. Universitaria 123">
            </div>
            <div class="field">
              <label class="label">Colegio de Procedencia</label>
              <input type="text" name="colegio" data-v="direccion" minlength="3" maxlength="80" class="input" value="${fmt.esc(est?.colegio || '')}" placeholder="I.E. / Colegio">
            </div>
          </div>

          <div class="section-label mt-4">Datos del Apoderado Responsable</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="field">
              <label class="label">Nombre del Apoderado <span class="text-red-500">*</span></label>
              <input type="text" name="apo_nombre" data-v="persona" class="input" value="${fmt.esc(est?.apoderado?.nombre || '')}" required placeholder="Nombre completo">
            </div>
            <div class="field">
              <label class="label">DNI Apoderado</label>
              <input type="text" name="apo_dni" maxlength="8" data-differs="dni" data-differs-msg="El DNI del apoderado no puede ser igual al del estudiante." class="input font-mono" value="${fmt.esc(est?.apoderado?.dni || '')}" placeholder="8 dígitos">
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="field">
              <label class="label">Teléfono Apoderado <span class="text-red-500">*</span></label>
              <input type="tel" inputmode="numeric" maxlength="9" pattern="\\d{9}" name="apo_telefono" class="input" value="${fmt.esc(est?.apoderado?.telefono || '')}" required placeholder="987654321">
            </div>
            <div class="field">
              <label class="label">Parentesco</label>
              <select name="apo_parentesco" class="select">
                <option value="Madre" ${est?.apoderado?.parentesco === 'Madre' ? 'selected' : ''}>Madre</option>
                <option value="Padre" ${est?.apoderado?.parentesco === 'Padre' ? 'selected' : ''}>Padre</option>
                <option value="Tutor Legal" ${est?.apoderado?.parentesco === 'Tutor Legal' ? 'selected' : ''}>Tutor Legal</option>
                <option value="Hermano(a)" ${est?.apoderado?.parentesco === 'Hermano(a)' ? 'selected' : ''}>Hermano(a)</option>
              </select>
            </div>
          </div>

          <div class="modal-footer -mx-6 -mb-6 mt-6">
            <button type="button" class="btn btn-secondary" data-close>Cancelar</button>
            <button type="submit" class="btn btn-primary"><i class="fa-solid fa-save"></i> ${esEdicion ? 'Actualizar Estudiante' : 'Guardar y Registrar'}</button>
          </div>
        </form>
      `;
        UI.openModal({
            title: esEdicion ? `Editar Estudiante: ${est.nombres} ${est.apellidos}` : 'Registrar Nuevo Estudiante',
            subtitle: 'Validación de identidad por DNI único de 8 dígitos',
            icon: esEdicion ? 'fa-user-pen' : 'fa-user-plus',
            body: html,
            size: 'lg'
        });
        const formEst = document.getElementById('form-estudiante');
        formEst?.querySelectorAll('input[name="telefono"], input[name="apo_telefono"]').forEach(inp => {
            inp.addEventListener('input', e => {
                e.target.value = e.target.value.replace(/\D/g, '').slice(0, 9);
            });
        });
        document.getElementById('form-estudiante').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const dni = fd.get('dni').trim();
            if (!validators.dni(dni)) {
                return UI.toast('El DNI debe tener exactamente 8 dígitos numéricos.', 'error');
            }
            if (!esEdicion) {
                const existe = db.all('estudiantes').some(x => x.dni === dni);
                if (existe) {
                    return UI.alert('DNI Duplicado', `Ya existe un estudiante registrado con el DNI ${dni}.`, 'error');
                }
            }
            const data = {
                nombres: esEdicion ? est.nombres : fd.get('nombres').trim(),
                apellidos: esEdicion ? est.apellidos : fd.get('apellidos').trim(),
                fechaNacimiento: esEdicion ? est.fechaNacimiento : fd.get('fechaNacimiento'),
                telefono: fd.get('telefono').trim(),
                email: fd.get('email').trim(),
                direccion: fd.get('direccion').trim(),
                colegio: fd.get('colegio').trim(),
                apoderado: {
                    nombre: fd.get('apo_nombre').trim(),
                    dni: fd.get('apo_dni').trim(),
                    telefono: fd.get('apo_telefono').trim(),
                    parentesco: fd.get('apo_parentesco')
                }
            };
            if (!validators.phone(data.telefono) || !validators.phone(data.apoderado.telefono)) {
                return UI.alert('Teléfono inválido', 'El teléfono debe tener 9 dígitos y empezar con 9 (celular peruano).', 'error');
            }
            if (!validators.email(data.email)) {
                return UI.alert('Correo inválido', 'Ingresa un correo electrónico válido (debe incluir @ y un dominio, ej. nombre@gmail.com).', 'error');
            }
            if (data.apoderado.dni && !validators.dni(data.apoderado.dni)) {
                return UI.alert('DNI del apoderado inválido', 'El DNI del apoderado debe tener exactamente 8 dígitos numéricos.', 'error');
            }
            if (!esEdicion && !validators.birthdate(data.fechaNacimiento)) {
                return UI.alert('Fecha de nacimiento inválida', `La fecha no puede ser de hoy ni futura, y el estudiante debe tener entre ${RULES.edadMin} y ${RULES.edadMax} años.`, 'error');
            }
            await Cargando.ejecutar(async () => {
                if (esEdicion) {
                    await db.update('estudiantes', est.id, data);
                    const userEst = db.all('users').find(u => u.estudianteId === est.id);
                    if (userEst && userEst.email !== data.email) {
                        await db.update('users', userEst.id, { email: data.email });
                    }
                    await audit(`Actualizó datos de estudiante DNI ${est.dni}`, 'Gestión de Estudiantes');
                }
                else {
                    await studentRegistration.register({ ...data, dni });
                }
            }, esEdicion ? 'Actualizando estudiante…' : 'Registrando estudiante…');
            UI.toast(esEdicion ? 'Estudiante actualizado exitosamente' : `Estudiante registrado. Usuario de portal creado: ${dni}`);
            UI.closeModal();
            Shell.refresh();
        });
    },
    modalExpediente(estId) {
        const est = db.find('estudiantes', estId);
        if (!est)
            return;
        const res = finance.resumen(est.id);
        const prg = db.find('programas', est.programaId);
        const cic = db.find('ciclos', est.cicloId);
        const html = `
        <div class="space-y-6">

          <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div class="flex items-center gap-4">
              <div class="avatar avatar-lg">${fmt.initials(est.nombres + ' ' + est.apellidos)}</div>
              <div>
                <h4 class="text-xl font-extrabold text-navy">${fmt.esc(est.nombres)} ${fmt.esc(est.apellidos)}</h4>
                <p class="text-xs text-slate-500 font-mono">DNI: <b>${est.dni}</b> | Código: <b>${est.codigo}</b></p>
                <p class="text-xs text-brand font-semibold mt-1">
                  <i class="fa-solid fa-graduation-cap"></i> ${fmt.esc(prg?.nombre || 'Sin programa')} · ${fmt.esc(cic?.nombre || 'Sin ciclo')}
                </p>
              </div>
            </div>
            <div>
              ${UI.badge(est.activo ? 'Activo' : 'Inactivo')}
            </div>
          </div>


          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div class="mini-stat"><p class="ms-label">Total Exigible</p><p class="ms-value text-slate-800">${fmt.money(res.exigible)}</p></div>
            <div class="mini-stat"><p class="ms-label">Total Pagado</p><p class="ms-value text-emerald-600">${fmt.money(res.totalPagado)}</p></div>
            <div class="mini-stat"><p class="ms-label">Saldo Pendiente</p><p class="ms-value ${res.saldoTotal > 0 ? 'text-amber-600' : 'text-slate-600'}">${fmt.money(res.saldoTotal)}</p>${res.mora > 0 ? `<p class="mora-tag">incl. mora ${fmt.money(res.mora)}</p>` : ''}</div>
            <div class="mini-stat"><p class="ms-label">En Revisión</p><p class="ms-value text-blue-600">${fmt.money(res.enRevision)}</p></div>
          </div>


          <div>
            <h5 class="text-sm font-bold text-navy mb-3"><i class="fa-solid fa-calendar-days text-brand"></i> Cronograma de Pensiones y Matrículas</h5>
            ${res.pensiones.length === 0 ? UI.empty('No tiene obligaciones registradas.') : UI.table({
            cols: [
                { label: 'Concepto' },
                { label: 'Vencimiento' },
                { label: 'Importe', cls: 'num' },
                { label: 'Abonado', cls: 'num' },
                { label: 'Saldo', cls: 'num' },
                { label: 'Estado' }
            ],
            rows: res.pensiones.map(p => [
                `<span class="font-bold text-slate-800">${fmt.esc(p.concepto)}</span>`,
                `<span class="text-xs ${p.estado === 'Vencida' ? 'text-red-600 font-bold' : ''}">${fmt.date(p.fechaVencimiento)}</span>`,
                fmt.money(p.importe),
                `<span class="text-emerald-700 font-bold">${fmt.money(p.abonado)}</span>`,
                UI.saldoMora(p),
                UI.badge(p.estado)
            ])
        })}
          </div>


          <div>
            <h5 class="text-sm font-bold text-navy mb-3"><i class="fa-solid fa-receipt text-emerald-600"></i> Pagos Registrados / Recibos Emitidos</h5>
            ${res.pagos.length === 0 ? UI.empty('No hay pagos registrados.') : UI.table({
            cols: [
                { label: 'Fecha' },
                { label: 'Método' },
                { label: 'N° Operación' },
                { label: 'Monto', cls: 'num' },
                { label: 'Estado' },
                { label: 'Recibo' }
            ],
            rows: res.pagos.map(p => [
                fmt.date(p.fechaPago),
                UI.method(p.metodo),
                `<code class="text-xs">${fmt.esc(p.numeroOperacion)}</code>`,
                `<span class="font-bold">${fmt.money(p.monto)}</span>`,
                UI.badge(p.estado),
                p.estado === 'Aprobado' ? `<button type="button" class="btn btn-secondary btn-sm" data-print-recibo="${p.id}"><i class="fa-solid fa-print"></i> ${p.reciboNumero}</button>` : '—'
            ])
        })}
          </div>
        </div>
      `;
        UI.openModal({
            title: 'Expediente Académico-Financiero 360°',
            subtitle: `Estudiante: ${est.nombres} ${est.apellidos}`,
            icon: 'fa-id-card',
            body: html,
            size: 'lg'
        });
    }
};
export { EstudiantesView };
