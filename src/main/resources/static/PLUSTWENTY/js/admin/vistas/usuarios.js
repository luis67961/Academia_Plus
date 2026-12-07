import { db } from '../../services/store.js';
import { audit } from '../../services/events.js';
import { UI } from '../../ui/ui.js';
import { Shell } from '../../ui/shell.js';
import { Cargando } from '../../ui/loading.js';
import * as fmt from '../../utils/format.js';
import { admin } from '../context.js';
import { Buscador } from '../search.js';
const UsuariosView = {
    title: 'Gestión de Usuarios y Roles',
    subtitle: 'Administración de accesos, roles de sistema y reseteo de claves',
    render(params = {}) {
        const users = db.all('users');
        const busqueda = (params.q || '').toLowerCase();
        const rolFiltro = params.rol || '';
        const filtrados = users.filter(u => {
            if (rolFiltro && u.rol !== rolFiltro)
                return false;
            if (busqueda) {
                const t = `${u.username || ''} ${u.nombre || ''} ${u.email || ''}`.toLowerCase();
                if (!t.includes(busqueda))
                    return false;
            }
            return true;
        });
        return `
        <div class="card space-y-4">
          <div class="page-head">
            <div>
              <h3 class="page-title">Cuentas de Acceso al Sistema</h3>
              <p class="page-desc">Total cuentas: ${users.length} | Administradores: ${users.filter(u => u.rol === 'admin').length} | Estudiantes/Apoderados: ${users.filter(u => u.rol === 'user').length}</p>
            </div>
            <div class="page-actions">
              <button class="btn btn-primary" id="btn-nuevo-usuario">
                <i class="fa-solid fa-user-plus"></i> Nueva Cuenta de Usuario
              </button>
            </div>
          </div>


          <div class="filters" style="--fcols:2">
            <div class="input-icon">
              <i class="fa-solid fa-magnifying-glass"></i>
              <input type="search" id="filtro-usr-q" class="input" placeholder="Buscar por usuario, nombre o correo..." value="${fmt.esc(params.q || '')}">
            </div>
            <select id="filtro-usr-rol" class="select">
              <option value="">Todos los roles</option>
              <option value="admin" ${rolFiltro === 'admin' ? 'selected' : ''}>Administradores</option>
              <option value="user" ${rolFiltro === 'user' ? 'selected' : ''}>Estudiantes / Apoderados</option>
            </select>
          </div>

          ${filtrados.length === 0 ? UI.empty('No se encontraron cuentas con los filtros aplicados.') : UI.table({
            cols: [
                { label: 'Usuario / Login' },
                { label: 'Nombre Completo' },
                { label: 'Correo' },
                { label: 'Rol' },
                { label: 'Vinculación' },
                { label: 'Estado' },
                { label: 'Acciones', cls: 'nowrap text-right' }
            ],
            rows: filtrados.map(u => {
                const est = u.estudianteId ? db.find('estudiantes', u.estudianteId) : null;
                const isMe = u.id === admin.id;
                return [
                    `<code class="font-bold text-navy bg-blue-50 px-2 py-1 rounded">${fmt.esc(u.username)}</code>`,
                    `<b>${fmt.esc(u.nombre)}</b>`,
                    `<span class="text-xs text-slate-500">${fmt.esc(u.email || '—')}</span>`,
                    UI.badge(u.rol === 'admin' ? 'Administrador' : (u.tipo || 'Estudiante')),
                    est ? `<a href="#estudiantes?id=${est.id}" class="text-xs text-brand hover:underline font-semibold">DNI ${est.dni} (${est.nombres.split(' ')[0]})</a>` : '<span class="text-xs text-slate-400">Cuenta Admin</span>',
                    UI.badge(u.activo ? 'Activo' : 'Inactivo'),
                    `<div class="actions">
                  <button class="btn btn-secondary btn-sm" data-reset-pass="${u.id}" title="Resetear contraseña"><i class="fa-solid fa-key"></i></button>
                  ${!isMe ? `
                    <button class="btn ${u.activo ? 'btn-soft-danger' : 'btn-soft-success'} btn-sm" data-toggle-user="${u.id}" title="${u.activo ? 'Desactivar acceso' : 'Activar acceso'}">
                      <i class="fa-solid ${u.activo ? 'fa-ban' : 'fa-check'}"></i>
                    </button>
                  ` : ''}
                </div>`
                ];
            })
        })}
        </div>
      `;
    },
    mount(_params, root) {
        const applyFilters = () => {
            Shell.go('usuarios', {
                q: document.getElementById('filtro-usr-q').value.trim(),
                rol: document.getElementById('filtro-usr-rol').value
            });
        };
        document.getElementById('filtro-usr-q')?.addEventListener('input', fmt.debounce(applyFilters, 300));
        document.getElementById('filtro-usr-rol')?.addEventListener('change', applyFilters);
        document.getElementById('btn-nuevo-usuario')?.addEventListener('click', () => UsuariosView.modalCrear());
        root.addEventListener('click', async (e) => {
            const btnR = e.target.closest('[data-reset-pass]');
            if (btnR) {
                UsuariosView.modalReset(btnR.dataset.resetPass);
                return;
            }
            const btnT = e.target.closest('[data-toggle-user]');
            if (btnT) {
                const u = db.find('users', btnT.dataset.toggleUser);
                if (!u)
                    return;
                const nuevo = !u.activo;
                await Cargando.ejecutar(async () => {
                    await db.update('users', u.id, { activo: nuevo });
                    await audit(`Cambió estado de usuario "${u.username}" a ${nuevo ? 'Activo' : 'Inactivo'}`, 'Gestión de Usuarios y Roles');
                    UI.toast(`Usuario ${nuevo ? 'activado' : 'desactivado'}`);
                    Shell.refresh();
                }, 'Actualizando usuario…');
            }
        });
    },
    modalCrear() {
        const html = `
        <form id="form-nuevo-user" class="space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="field">
              <label class="label">Rol de Acceso <span class="text-red-500">*</span></label>
              <select name="rol" id="u-rol" class="select" required>
                <option value="admin">Administrador / Personal de Caja</option>
                <option value="user" selected>Estudiante / Apoderado</option>
              </select>
            </div>
            <div class="field" id="wrap-estudiante">
              <label class="label">Vincular a Estudiante</label>
              ${Buscador.html({ requerido: false })}
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="field">
              <label class="label">Nombre Completo <span class="text-red-500">*</span></label>
              <input type="text" name="nombre" data-v="persona" class="input" required placeholder="Ej: Mario Vargas Llosa">
            </div>
            <div class="field">
              <label class="label">Correo Electrónico <span class="text-red-500">*</span></label>
              <input type="email" name="email" class="input" required placeholder="correo@academia.com">
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="field">
              <label class="label">Nombre de Usuario (Login) <span class="text-red-500">*</span></label>
              <input type="text" name="username" class="input" required placeholder="usuario.login">
            </div>
            <div class="field">
              <label class="label">Contraseña Inicial <span class="text-red-500">*</span></label>
              <input type="password" name="password" data-v="password" minlength="6" class="input" required value="123456">
            </div>
          </div>

          <div class="modal-footer -mx-6 -mb-6 mt-6">
            <button type="button" class="btn btn-secondary" data-close>Cancelar</button>
            <button type="submit" class="btn btn-primary"><i class="fa-solid fa-save"></i> Crear Cuenta</button>
          </div>
        </form>
      `;
        UI.openModal({
            title: 'Crear Nueva Cuenta de Usuario',
            icon: 'fa-user-gear',
            body: html,
            size: 'md'
        });
        UI.initSearchSelect();
        document.getElementById('form-nuevo-user').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const username = fd.get('username').trim().toLowerCase();
            const rol = fd.get('rol');
            const existe = db.all('users').some(x => x.username.toLowerCase() === username);
            if (existe)
                return UI.alert('Usuario ya existe', 'El nombre de usuario ya está en uso. Elija otro.', 'error');
            await Cargando.ejecutar(async () => {
                await db.insert('users', {
                    username,
                    password: fd.get('password'),
                    rol,
                    tipo: rol === 'admin' ? 'Administrador' : 'Estudiante',
                    nombre: fd.get('nombre').trim(),
                    email: fd.get('email').trim(),
                    estudianteId: rol === 'admin' ? null : (fd.get('estudianteId') || null),
                    activo: true,
                    fechaCreacion: fmt.nowISO()
                }, 'usr');
                await audit(`Creó cuenta de usuario "${username}" con rol ${rol}`, 'Gestión de Usuarios y Roles');
            }, 'Creando usuario…');
            UI.closeModal();
            UI.toast('Usuario creado exitosamente');
            Shell.refresh();
        });
    },
    async modalReset(userId) {
        const u = db.find('users', userId);
        if (!u)
            return;
        const passSugerida = fmt.randomPassword(8);
        const r = await UI.reason({
            title: `Resetear Contraseña de ${u.nombre}`,
            text: `Ingrese la nueva contraseña para el usuario <b>${u.username}</b> (Sugerencia generada: <code>${passSugerida}</code>):`,
            placeholder: passSugerida,
            confirmText: 'Actualizar Contraseña'
        });
        if (!r || !r.motivo)
            return;
        if (r.motivo.length < 6 || /\s/.test(r.motivo)) {
            return UI.alert('Contraseña no válida', 'La contraseña debe tener al menos 6 caracteres y no puede contener espacios.', 'warning');
        }
        await Cargando.ejecutar(async () => {
            await db.update('users', u.id, { password: r.motivo });
            await audit(`Reseteó contraseña del usuario "${u.username}"`, 'Gestión de Usuarios y Roles');
        }, 'Actualizando contraseña…');
        UI.alert('Contraseña Actualizada', '', 'success', `<p>La nueva contraseña para <b>${fmt.esc(u.username)}</b> es:</p><p style="margin-top:.8rem"><span class="text-xl font-mono font-extrabold text-navy">${fmt.esc(r.motivo)}</span></p>`);
    }
};
export { UsuariosView };
