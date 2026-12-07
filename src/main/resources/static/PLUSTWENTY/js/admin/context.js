import { auth } from '../services/auth.js';
import { db } from '../services/store.js';
export const admin = auth.require('admin');
export const updatePendingBadge = () => {
    const pending = db.where('pagos', payment => payment.estado === 'Pendiente').length;
    const value = pending > 0 ? String(pending) : '';
    const sidebarBadge = document.getElementById('nav-badge-pagos');
    const topbarBadge = document.getElementById('top-badge-pagos');
    if (sidebarBadge)
        sidebarBadge.textContent = value;
    if (topbarBadge)
        topbarBadge.textContent = value;
};
export const moraChip = payment => {
    const match = String(payment?.observacion || '').match(/Incluye mora de (S\/\s?[\d.,]+)/);
    return match ? `<span class="ocr-chip mora-chip" title="El monto incluye recargo por pago atrasado"><i class="fa-solid fa-clock"></i> incl. mora ${match[1]}</span>` : '';
};
