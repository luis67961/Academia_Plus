import { db, paymentReview } from '../services/store.js';
import { UI } from '../ui/ui.js';
import { Cargando } from '../ui/loading.js';
import * as fmt from '../utils/format.js';
import { updatePendingBadge, moraChip } from './context.js';
const Actions = {
    async aprobarPago(pagoId) {
        const pg = db.find('pagos', pagoId);
        if (!pg)
            return;
        const est = db.find('estudiantes', pg.estudianteId);
        const ok = await UI.confirm({
            title: '¿Aprobar pago reportado?',
            html: `Se validará el abono de <b>${fmt.money(pg.monto)}</b> por método <b>${pg.metodo}</b> (Op. ${pg.numeroOperacion}) para <b>${fmt.esc(est?.nombres || '')} ${fmt.esc(est?.apellidos || '')}</b>.${moraChip(pg) ? `<br><br>${moraChip(pg)}` : ''}<br><br>Se emitirá el recibo interno y se actualizará el saldo de la obligación.`,
            confirmText: 'Sí, aprobar pago',
            icon: 'question'
        });
        if (!ok)
            return;
        const saved = await Cargando.ejecutar(() => paymentReview.approve(pagoId), 'Aprobando pago…');
        UI.toast(`Pago aprobado. Recibo generado: ${saved.reciboNumero}`, 'success');
        updatePendingBadge();
    },
    async rechazarPago(pagoId) {
        const pg = db.find('pagos', pagoId);
        if (!pg)
            return;
        const r = await UI.reason({
            title: 'Rechazar Pago Reportado',
            text: `Indique detalladamente el motivo del rechazo del comprobante de ${fmt.money(pg.monto)} (Op: ${pg.numeroOperacion}). Este mensaje llegará al estudiante/apoderado:`,
            placeholder: 'Ejemplo: El número de operación no coincide con el voucher o el monto transferido es menor al reportado...',
            confirmText: 'Rechazar comprobante',
            danger: true,
            icon: 'warning'
        });
        if (!r || !r.motivo)
            return;
        await Cargando.ejecutar(() => paymentReview.reject(pagoId, r.motivo), 'Rechazando pago…');
        UI.toast('Pago rechazado y notificado al estudiante', 'info');
        updatePendingBadge();
    }
};
export { Actions };
