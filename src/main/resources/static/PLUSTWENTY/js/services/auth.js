import { http } from './api.js';
import { session } from './store.js';
export const createAuthService = ({ client = http, sessionStore = session, locationRef = globalThis.location } = {}) => Object.freeze({
    async login(username, password, expectedRole) {
        try {
            const response = await client.request('POST', '/api/auth/login', { username, password, rol: expectedRole || null });
            if (response.ok && response.data?.ok) {
                sessionStore.user = response.data.user;
                return { ok: true, user: response.data.user };
            }
            return { ok: false, error: response.data?.error || response.data?.message || 'No se pudo iniciar sesión.' };
        }
        catch (error) {
            return { ok: false, error: error.message };
        }
    },
    async changePassword(currentPassword, newPassword) {
        try {
            const response = await client.request('POST', '/api/auth/change-password', { actual: currentPassword, nueva: newPassword });
            return response.ok && response.data?.ok
                ? { ok: true }
                : { ok: false, error: response.data?.error || response.data?.message || 'No se pudo cambiar la contraseña.' };
        }
        catch (error) {
            return { ok: false, error: error.message };
        }
    },
    current() {
        return sessionStore.user?.activo === false ? null : sessionStore.user;
    },
    async logout() {
        try {
            await client.request('POST', '/api/auth/logout');
        }
        catch {
        }
        sessionStore.user = null;
        locationRef?.replace?.('index.html');
    },
    async silentLogout() {
        try {
            await client.request('POST', '/api/auth/logout');
        }
        catch {
        }
        sessionStore.user = null;
    },
    home(user) {
        return user.rol === 'admin' ? 'admin.html' : 'usuario.html';
    },
    require(role) {
        const user = this.current();
        if (!user) {
            locationRef?.replace?.('index.html');
            return null;
        }
        if (user.rol !== role) {
            locationRef?.replace?.(this.home(user));
            return null;
        }
        return user;
    }
});
export const auth = createAuthService();
