import { db } from '../../services/store.js';
import { auth } from '../../services/auth.js';
import { validators } from '../../core/rules.js';
import { UI } from '../../ui/ui.js';
import * as fmt from '../../utils/format.js';
import { user, estudiante } from '../context.js';
import { Cargando } from '../../ui/loading.js';
const PerfilView = {
    title: 'Mi Perfil de Usuario',
    subtitle: 'Actualización de datos de contacto y seguridad de la cuenta',
    render() {
        const prg = db.find('programas', estudiante.programaId);
        const cic = db.find('ciclos', estudiante.cicloId);
        return `
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">

          <div class="card space-y-4">
            <div class="text-center pb-4 border-b">
              <div class="avatar avatar-lg mx-auto mb-3">${fmt.initials(estudiante.nombres + ' ' + estudiante.apellidos)}</div>
              <h4 class="font-extrabold text-lg text-navy">${fmt.esc(estudiante.nombres)} ${fmt.esc(estudiante.apellidos)}</h4>
              <p class="text-xs text-brand font-semibold mt-1">${fmt.esc(prg?.nombre || 'Academia')} · ${fmt.esc(cic?.nombre || '')}</p>
              <div class="mt-3">${UI.badge(estudiante.activo ? 'Activo' : 'Inactivo')}</div>
            </div>

            <div class="space-y-3 text-xs">
              <div class="flex justify-between py-1 border-b">
                <span class="text-slate-500">DNI (Identidad)</span>
                <span class="font-mono font-bold text-slate-800">${estudiante.dni}</span>
              </div>
              <div class="flex justify-between py-1 border-b">
                <span class="text-slate-500">Código de Alumno</span>
                <span class="font-mono font-bold text-slate-800">${estudiante.codigo || '—'}</span>
              </div>
              <div class="flex justify-between py-1 border-b">
                <span class="text-slate-500">Colegio de Procedencia</span>
                <span class="font-semibold text-slate-800">${fmt.esc(estudiante.colegio || '—')}</span>
              </div>
              <div class="flex justify-between py-1">
                <span class="text-slate-500">Usuario de Acceso</span>
                <span class="font-mono font-bold text-brand">${fmt.esc(user.username)}</span>
              </div>
            </div>

            <div class="alert alert-info text-xs">
              <i class="fa-solid fa-lock ai"></i>
              <div>Por política de seguridad académica, el DNI y los nombres no son editables directamente. Acérquese a secretaría para rectificaciones.</div>
            </div>
          </div>


          <div class="lg:col-span-2 space-y-6">

            <div class="card">
              <h4 class="card-title mb-4"><i class="fa-solid fa-address-book"></i> Actualizar Datos de Contacto</h4>
              <form id="form-perfil-contacto" class="space-y-4">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div class="field">
                    <label class="label">Teléfono / Celular <span class="text-red-500">*</span></label>
                    <input type="tel" inputmode="numeric" maxlength="9" pattern="\\d{9}" name="telefono" class="input" value="${fmt.esc(estudiante.telefono || '')}" required placeholder="987654321">
                  </div>
                  <div class="field">
                    <label class="label">Correo Electrónico <span class="text-red-500">*</span></label>
                    <input type="email" name="email" class="input" value="${fmt.esc(estudiante.email || '')}" required placeholder="correo@gmail.com">
                  </div>
                </div>

                <div class="field">
                  <label class="label">Dirección Domiciliaria</label>
                  <input type="text" name="direccion" data-v="direccion" minlength="5" maxlength="120" class="input" value="${fmt.esc(estudiante.direccion || '')}" placeholder="Av. Los Pinos 123">
                </div>

                <div class="section-label pt-2">Datos del Apoderado Responsable</div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div class="field">
                    <label class="label">Nombre del Apoderado</label>
                    <input type="text" class="input" value="${fmt.esc(estudiante.apoderado?.nombre || '')}" readonly>
                  </div>
                  <div class="field">
                    <label class="label">Teléfono del Apoderado</label>
                    <input type="tel" inputmode="numeric" maxlength="9" pattern="\\d{9}" name="apo_telefono" class="input" value="${fmt.esc(estudiante.apoderado?.telefono || '')}" required placeholder="987654321">
                  </div>
                </div>

                <div class="flex justify-end pt-2">
                  <button type="submit" class="btn btn-primary"><i class="fa-solid fa-save"></i> Guardar Cambios de Contacto</button>
                </div>
              </form>
            </div>


            <div class="card">
              <h4 class="card-title mb-4"><i class="fa-solid fa-key"></i> Cambiar Contraseña</h4>
              <form id="form-cambio-clave" class="space-y-4">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div class="field">
                    <label class="label">Contraseña Actual <span class="text-red-500">*</span></label>
                    <input type="password" name="actual" class="input" required maxlength="40" placeholder="••••••••">
                  </div>
                  <div class="field">
                    <label class="label">Nueva Contraseña (mín. 6 caracteres) <span class="text-red-500">*</span></label>
                    <input type="password" name="nueva" data-v="password" data-differs="actual" data-differs-msg="La nueva contraseña debe ser distinta a la actual." class="input" required minlength="6" placeholder="••••••••">
                  </div>
                </div>

                <div class="flex justify-end pt-2">
                  <button type="submit" class="btn btn-secondary"><i class="fa-solid fa-shield-halved"></i> Actualizar Contraseña</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      `;
    },
    mount(_params, root) {
        root.querySelectorAll('input[name="telefono"], input[name="apo_telefono"]').forEach(input => {
            input.addEventListener('input', e => {
                e.target.value = e.target.value.replace(/\D/g, '').slice(0, 9);
            });
        });
        document.getElementById('form-perfil-contacto')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const tel = fd.get('telefono').trim();
            const mail = fd.get('email').trim();
            const dir = fd.get('direccion').trim();
            const apoTel = fd.get('apo_telefono').trim();
            if (!validators.phone(tel) || !validators.phone(apoTel)) {
                return UI.alert('Teléfono inválido', 'El teléfono debe tener exactamente 9 dígitos numéricos.', 'error');
            }
            await Cargando.ejecutar(async () => {
                await db.update('estudiantes', estudiante.id, {
                    telefono: tel,
                    email: mail,
                    direccion: dir,
                    apoderado: {
                        ...estudiante.apoderado,
                        telefono: apoTel
                    }
                });
                await db.update('users', user.id, { email: mail });
            }, 'Actualizando perfil…');
            UI.toast('Datos de contacto actualizados correctamente');
        });
        document.getElementById('form-cambio-clave')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const act = fd.get('actual');
            const nue = fd.get('nueva');
            const cambio = await Cargando.ejecutar(() => auth.changePassword(act, nue), 'Actualizando contraseña…');
            if (!cambio.ok) {
                return UI.alert('Contraseña Incorrecta', cambio.error || 'La contraseña actual ingresada no coincide.', 'error');
            }
            UI.alert('Contraseña Cambiada', 'Tu contraseña ha sido actualizada con éxito.', 'success');
            e.target.reset();
        });
    }
};
export { PerfilView };
