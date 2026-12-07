import { parseDate } from '../utils/format.js';
export const RULES = Object.freeze({
    edadMin: 12,
    edadMax: 70,
    diasPagoAtras: 30,
    mora: Object.freeze({ activa: true, diasGracia: 0, tasaDiaria: 0.01, topePct: 0.20 }),
    descuentos: false,
    ciclo: Object.freeze({ mesesAnticipacionMax: 18, duracionMinDias: 14, duracionMaxDias: 366 })
});
export const validators = Object.freeze({
    dni: value => /^\d{8}$/.test(String(value || '').trim()) && !/^(\d)\1{7}$/.test(String(value || '').trim()),
    email: value => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value || '').trim()),
    phone: value => /^9\d{8}$/.test(String(value || '').replace(/\s/g, '')),
    username: value => /^[a-z0-9._]{3,24}$/.test(String(value || '')),
    operacion: value => /^\d{6}$/.test(String(value || '').trim()),
    birthdate: value => {
        const birthdate = parseDate(value);
        if (!birthdate || Number.isNaN(birthdate.getTime()))
            return false;
        const currentDate = new Date();
        currentDate.setHours(0, 0, 0, 0);
        if (birthdate >= currentDate)
            return false;
        let age = currentDate.getFullYear() - birthdate.getFullYear();
        const monthDifference = currentDate.getMonth() - birthdate.getMonth();
        if (monthDifference < 0 || (monthDifference === 0 && currentDate.getDate() < birthdate.getDate()))
            age--;
        return age >= RULES.edadMin && age <= RULES.edadMax;
    }
});
