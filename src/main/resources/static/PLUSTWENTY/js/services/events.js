import { http } from './api.js';
import { db } from './store.js';
import { nowISO } from '../utils/format.js';
export const audit = async (action, module, reason = '') => http.must('POST', '/api/auditoria', { accion: action, modulo: module, motivo: reason }, 'No se pudo registrar la auditoría.');
export const notify = async (userId, { titulo, mensaje, tipo = 'info', link = '', ref = '' }) => db.insert('notificaciones', { userId, titulo, mensaje, tipo, fecha: nowISO(), leida: false, link, ref }, 'ntf');
