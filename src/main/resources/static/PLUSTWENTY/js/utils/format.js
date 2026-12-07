import { MESES } from '../config/constants.js';
export const pad = (value, length = 2) => String(value).padStart(length, '0');
export const toISO = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const parseDate = value => {
    if (!value)
        return null;
    if (value instanceof Date)
        return new Date(value.getTime());
    return String(value).length === 10 ? new Date(`${value}T00:00:00`) : new Date(value);
};
export const today = () => toISO(new Date());
export const nowISO = () => new Date().toISOString();
export const addDays = (iso, amount) => {
    const date = parseDate(iso);
    date.setDate(date.getDate() + amount);
    return toISO(date);
};
export const daysBetween = (start, end) => Math.round((parseDate(end) - parseDate(start)) / 86400000);
export const uid = (prefix = 'id') => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
export const round2 = value => Math.round((Number(value) || 0) * 100) / 100;
export const sum = (items, selector = item => item) => round2(items.reduce((total, item) => total + (Number(selector(item)) || 0), 0));
const moneyFormatter = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 2 });
export const money = value => moneyFormatter.format(Number(value) || 0);
export const date = value => {
    const parsed = parseDate(value);
    return parsed && !Number.isNaN(parsed.getTime()) ? parsed.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
};
export const dateTime = value => {
    const parsed = parseDate(value);
    return parsed && !Number.isNaN(parsed.getTime()) ? parsed.toLocaleString('es-PE', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
};
export const timeAgo = value => {
    const parsed = parseDate(value);
    if (!parsed)
        return '';
    const seconds = Math.floor((Date.now() - parsed.getTime()) / 1000);
    if (seconds < 0)
        return date(value);
    if (seconds < 60)
        return 'hace un momento';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60)
        return `hace ${minutes} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24)
        return `hace ${hours} h`;
    const days = Math.floor(hours / 24);
    if (days < 30)
        return `hace ${days} día${days > 1 ? 's' : ''}`;
    return date(value);
};
export const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
export const initials = name => (name || '?').split(' ').filter(Boolean).slice(0, 2).map(word => word[0]).join('').toUpperCase();
export const norm = value => String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const debounce = (callback, delay = 200) => {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => callback(...args), delay);
    };
};
export const randomPassword = (length = 8) => {
    const characters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    return Array.from({ length }, () => characters[Math.floor(Math.random() * characters.length)]).join('');
};
export const fechaHaceAnios = years => {
    const value = new Date();
    value.setFullYear(value.getFullYear() - years);
    return toISO(value);
};
export const fmt = Object.freeze({ money, date, dateTime, timeAgo, esc, initials, today, nowISO, addDays, daysBetween, round2, sum, parseDate, toISO, pad, norm, debounce, uid, randomPassword, MESES, fechaHaceAnios });
