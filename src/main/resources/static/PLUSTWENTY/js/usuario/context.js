import { auth } from '../services/auth.js';
import { db, notifications } from '../services/store.js';
export const user = auth.require('user');
export const estudiante = user?.estudianteId ? db.find('estudiantes', user.estudianteId) : null;
export const updateNotifBadges = () => {
    const unread = notifications.cachedCount();
    const value = unread > 0 ? String(unread) : '';
    const navigationBadge = document.getElementById('nav-badge-notif');
    const topbarBadge = document.getElementById('top-badge-notif');
    if (navigationBadge)
        navigationBadge.textContent = value;
    if (topbarBadge)
        topbarBadge.textContent = value;
};
