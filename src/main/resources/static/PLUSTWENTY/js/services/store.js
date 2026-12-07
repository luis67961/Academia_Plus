import { http } from './api.js';
import { uid } from '../utils/format.js';
const COLLECTIONS = ['programas', 'ciclos', 'estudiantes', 'users', 'matriculas', 'pensiones', 'pagos', 'notificaciones', 'auditoria'];
const cache = Object.create(null);
const notificationCache = [];
let unreadCount = 0;
export const session = { user: null };
const setCollection = (name, values) => {
    cache[name] = Array.isArray(values) ? values : [];
};
const upsert = (collection, value) => {
    const values = db.all(collection).slice();
    const index = values.findIndex(item => item.id === value.id);
    if (index >= 0)
        values[index] = value;
    else
        values.push(value);
    setCollection(collection, values);
    return value;
};
export const hydrate = async () => {
    const response = await http.request('GET', '/api/bootstrap');
    const payload = response.ok && response.data ? response.data : { me: null, data: {} };
    session.user = payload.me || null;
    unreadCount = payload.unreadCount || 0;
    for (const collection of COLLECTIONS)
        setCollection(collection, payload.data?.[collection] || []);
    return response.ok;
};
export const db = Object.freeze({
    all(collection) {
        if (!cache[collection])
            cache[collection] = [];
        return cache[collection];
    },
    find(collection, id) {
        return this.all(collection).find(item => item.id === id) || null;
    },
    where(collection, predicate) {
        return this.all(collection).filter(predicate);
    },
    async insert(collection, value, prefix) {
        const item = { id: value.id || uid(prefix || collection.slice(0, 3)), ...value };
        return upsert(collection, await http.must('POST', `/api/data/${collection}`, item, 'No se pudo guardar el registro.'));
    },
    async update(collection, id, patch) {
        if (!this.find(collection, id))
            return null;
        return upsert(collection, await http.must('PATCH', `/api/data/${collection}/${encodeURIComponent(id)}`, patch, 'No se pudo actualizar el registro.'));
    },
    reload: hydrate
});
export const notifications = Object.freeze({
    cachedCount: () => unreadCount,
    cachedList: () => notificationCache.slice(),
    async refreshCount() {
        const response = await http.request('GET', '/api/notificaciones/unread-count');
        if (response.ok && response.data)
            unreadCount = response.data.count || 0;
        return unreadCount;
    },
    async refreshList(page = 0, size = 20) {
        const response = await http.request('GET', `/api/notificaciones?page=${page}&size=${size}`);
        notificationCache.splice(0, notificationCache.length, ...(response.ok && Array.isArray(response.data) ? response.data : []));
        return this.cachedList();
    },
    async markRead(id) {
        await http.must('PATCH', `/api/data/notificaciones/${encodeURIComponent(id)}`, { leida: true }, 'No se pudo marcar la notificación.');
        const item = notificationCache.find(notification => notification.id === id);
        if (item && !item.leida) {
            item.leida = true;
            unreadCount = Math.max(0, unreadCount - 1);
        }
        return unreadCount;
    },
    async markAllRead() {
        await http.must('POST', '/api/notificaciones/mark-all-read', {}, 'No se pudieron marcar las notificaciones.');
        notificationCache.forEach(notification => { notification.leida = true; });
        unreadCount = 0;
        return unreadCount;
    }
});
export const paymentReview = Object.freeze({
    async approve(id) {
        return upsert('pagos', await http.must('POST', `/api/pagos/${encodeURIComponent(id)}/aprobar`, {}, 'No se pudo aprobar el pago.'));
    },
    async reject(id, reason) {
        return upsert('pagos', await http.must('POST', `/api/pagos/${encodeURIComponent(id)}/rechazar`, { motivo: reason }, 'No se pudo rechazar el pago.'));
    },
    async registerCash(data) {
        return upsert('pagos', await http.must('POST', '/api/pagos/registrar-caja', data, 'No se pudo registrar el pago en caja.'));
    }
});
export const enrollmentRegistration = Object.freeze({
    async register(data) {
        const saved = await http.must('POST', '/api/matriculas/registrar', data, 'No se pudo registrar la matrícula.');
        await hydrate();
        return saved;
    }
});
export const studentRegistration = Object.freeze({
    async register(data) {
        const saved = await http.must('POST', '/api/estudiantes/registrar', data, 'No se pudo registrar el estudiante.');
        await hydrate();
        return saved;
    }
});
