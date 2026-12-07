import { today, daysBetween, round2, sum } from '../utils/format.js';
import { RULES } from './rules.js';
import { db } from '../services/store.js';
const finance = {
    info(p, pagosAll) {
        const pagos = (pagosAll || db.all('pagos')).filter(x => x.pensionId === p.id);
        const abonado = sum(pagos.filter(x => x.estado === 'Aprobado'), x => x.monto);
        const enRevision = sum(pagos.filter(x => x.estado === 'Pendiente'), x => x.monto);
        const descuento = RULES.descuentos ? round2(p.descuento || 0) : 0;
        const exigible = round2(Math.max(0, p.importe - descuento));
        const saldo = round2(Math.max(0, p.importe - (abonado + descuento)));
        let estado;
        if (p.anulada)
            estado = 'Anulada';
        else if (saldo <= 0)
            estado = 'Pagada';
        else if (p.fechaVencimiento < today())
            estado = 'Vencida';
        else if (abonado > 0)
            estado = 'Parcial';
        else
            estado = 'Pendiente';
        const diasAtraso = estado === 'Vencida' ? daysBetween(p.fechaVencimiento, today()) : 0;
        const base = { ...p, abonado, enRevision, descuento, exigible, saldo, estado, diasAtraso, nPagos: pagos.length };
        let mora = 0, moraFija = false;
        if (estado === 'Vencida') {
            if (enRevision >= saldo && enRevision > 0) {
                mora = round2(Math.max(0, enRevision - saldo));
                moraFija = true;
            }
            else
                mora = finance.moraA(base, today());
        }
        const moraCobrada = round2(Math.max(0, abonado - exigible));
        const disponible = p.anulada ? 0 : round2(Math.max(0, saldo + mora - enRevision));
        return { ...base, mora, moraFija, moraCobrada, totalPagar: round2(saldo + mora), disponible };
    },
    moraA(inf, fecha) {
        const R = RULES.mora;
        if (!R.activa || inf.anulada || !(inf.saldo > 0) || !fecha || fecha <= inf.fechaVencimiento)
            return 0;
        const dias = Math.max(0, daysBetween(inf.fechaVencimiento, fecha) - R.diasGracia);
        const bruta = inf.saldo * R.tasaDiaria * dias;
        return round2(R.topePct == null ? bruta : Math.min(bruta, inf.exigible * R.topePct));
    },
    moraDetalle(inf, fecha) {
        const R = RULES.mora;
        const f = fecha || today();
        const diasAtraso = Math.max(0, daysBetween(inf.fechaVencimiento, f));
        const diasMora = Math.max(0, diasAtraso - R.diasGracia);
        const bruta = round2(inf.saldo * R.tasaDiaria * diasMora);
        const hayTope = R.topePct != null;
        const tope = hayTope ? round2(inf.exigible * R.topePct) : null;
        return { fecha: f, diasAtraso, diasGracia: R.diasGracia, diasMora, tasa: R.tasaDiaria, topePct: R.topePct, bruta, tope, topeAplicado: hayTope && bruta > tope, mora: finance.moraA(inf, f) };
    },
    disponibleA(inf, fecha) {
        if (inf.anulada)
            return 0;
        const mora = (inf.moraFija ? inf.mora : finance.moraA(inf, fecha));
        return round2(Math.max(0, inf.saldo + mora - inf.enRevision));
    },
    pensionesDe(estId, pagosAll) {
        const pagos = pagosAll || db.all('pagos');
        return db.where('pensiones', p => p.estudianteId === estId)
            .map(p => finance.info(p, pagos))
            .sort((a, b) => a.fechaVencimiento.localeCompare(b.fechaVencimiento) || (a.numeroCuota || 0) - (b.numeroCuota || 0));
    },
    habilitadas(estId, pagosAll) {
        const elegida = new Map();
        const orden = finance.pensionesDe(estId, pagosAll).filter(p => !p.anulada && p.disponible > 0);
        orden.forEach(p => {
            const k = p.matriculaId || p.cicloId || 'sin-matricula';
            const actual = elegida.get(k);
            if (!actual || (p.tipo === 'Matrícula' && actual.tipo !== 'Matrícula'))
                elegida.set(k, p);
        });
        const ids = new Set([...elegida.values()].map(p => p.id));
        const primera = orden.find(p => ids.has(p.id)) || null;
        return { ids, primera };
    },
    resumen(estId) {
        const pagosAll = db.all('pagos');
        const pens = finance.pensionesDe(estId, pagosAll).filter(p => !p.anulada);
        const pagos = pagosAll.filter(p => p.estudianteId === estId);
        const t = today();
        const mats = db.where('matriculas', m => m.estudianteId === estId).sort((a, b) => b.fecha.localeCompare(a.fecha));
        return {
            pensiones: pens,
            pagos,
            totalPagado: sum(pagos.filter(p => p.estado === 'Aprobado'), p => p.monto),
            enRevision: sum(pagos.filter(p => p.estado === 'Pendiente'), p => p.monto),
            exigible: sum(pens, p => p.exigible),
            saldo: sum(pens, p => p.saldo),
            mora: sum(pens, p => p.mora),
            saldoTotal: sum(pens, p => p.saldo + p.mora),
            vencidas: pens.filter(p => p.estado === 'Vencida'),
            montoVencido: sum(pens.filter(p => p.estado === 'Vencida'), p => p.saldo + p.mora),
            proximo: pens.filter(p => p.saldo > 0 && p.fechaVencimiento >= t)[0] || null,
            cuotasPagadas: pens.filter(p => p.estado === 'Pagada').length,
            cuotasTotal: pens.length,
            matriculaActiva: mats.find(m => m.estado === 'Activa') || null,
            matriculas: mats
        };
    }
};
export { finance };
