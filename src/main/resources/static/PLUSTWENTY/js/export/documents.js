import { ACADEMIA } from '../config/constants.js';
import { money, date as fmtDate, dateTime as fmtDateTime, esc } from '../utils/format.js';
import { db } from '../services/store.js';
import { UI } from '../ui/ui.js';
import { LOGO_SVG } from '../ui/logo.js';
const docs = {
    recibo(pagoId) {
        const pg = db.find('pagos', pagoId);
        if (!pg)
            return '';
        const pen = db.find('pensiones', pg.pensionId);
        const est = db.find('estudiantes', pg.estudianteId);
        const c = pen && db.find('ciclos', pen.cicloId);
        const pr = c && db.find('programas', c.programaId);
        const row = (k, v) => `<div class="receipt-row"><span>${k}</span><span>${v}</span></div>`;
        return `<div class="receipt">
        <div class="receipt-head">
          <div class="flex items-center gap-3">${LOGO_SVG(44, 'rcp')}<div><p class="font-extrabold text-lg leading-tight">PLUSTWENTY</p><p class="text-xs opacity-80">${esc(ACADEMIA.direccion)}</p></div></div>
          <div class="text-right"><p class="text-[11px] uppercase tracking-widest opacity-80">Recibo interno</p><p class="font-extrabold text-xl">${esc(pg.reciboNumero || '—')}</p></div>
        </div>
        <div class="receipt-body">
          <div class="flex items-start justify-between gap-4 mb-4">
            <div><p class="text-xs uppercase tracking-wider text-slate-500 font-bold">Recibido de</p><p class="font-bold text-base">${esc(est ? `${est.nombres} ${est.apellidos}` : '—')}</p><p class="text-sm text-slate-500">DNI ${esc(est?.dni || '—')} · ${esc(est?.codigo || '')}</p></div>
            <span class="stamp">PAGADO</span>
          </div>
          ${row('Programa / Ciclo', esc(pr ? `${pr.nombre} (${pr.siglas}) · ${c.nombre}` : '—'))}
          ${row('Concepto', esc(pen?.concepto || '—'))}
          ${row('Método de pago', esc(pg.metodo))}
          ${row('N° de operación', esc(pg.numeroOperacion))}
          ${row('Fecha de pago', fmtDate(pg.fechaPago))}
          ${row('Verificado por', esc(pg.revisadoPor || '—'))}
          ${row('Fecha de verificación', fmtDateTime(pg.fechaRevision))}
          <div class="receipt-total"><span>Total recibido</span><span>${money(pg.monto)}</span></div>
        </div>
        <div class="receipt-foot">Documento interno de control — <strong>no constituye comprobante de pago tributario</strong> (SUNAT).<br>${esc(ACADEMIA.nombre)} · RUC ${ACADEMIA.ruc} · ${esc(ACADEMIA.telefono)}</div>
      </div>`;
    },
    printRecibo(pagoId) {
        const pg = db.find('pagos', pagoId);
        UI.printHTML(`Recibo ${pg?.reciboNumero || ''}`, docs.recibo(pagoId));
    }
};
export { LOGO_SVG, docs };
