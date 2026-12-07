import { db } from '../../services/store.js';
import { UI } from '../../ui/ui.js';
import * as fmt from '../../utils/format.js';
import { estudiante } from '../context.js';
const MatriculasView = {
    title: 'Mis Matrículas',
    subtitle: 'Historial académico de matrículas registradas en la academia',
    render() {
        const matriculas = db.where('matriculas', m => m.estudianteId === estudiante.id).slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
        return `
        <div class="card space-y-4">
          <div class="page-head">
            <div>
              <h3 class="page-title">Padrón de Mis Matrículas</h3>
              <p class="page-desc">Información oficial de tus ciclos cursados en PLUSTWENTY</p>
            </div>
          </div>

          ${matriculas.length === 0 ? UI.empty('No tienes matrículas registradas.') : UI.table({
            cols: [
                { label: 'Código de Matrícula' },
                { label: 'Programa Académico' },
                { label: 'Ciclo' },
                { label: 'Fecha de Registro' },
                { label: 'Monto Matrícula', cls: 'num' },
                { label: 'Estado' },
                { label: 'Observación' }
            ],
            rows: matriculas.map(m => {
                const prg = db.find('programas', m.programaId);
                const cic = db.find('ciclos', m.cicloId);
                return [
                    `<span class="font-extrabold text-navy font-mono">${fmt.esc(m.codigo)}</span>`,
                    `<b>${fmt.esc(prg?.nombre || '—')}</b> (${fmt.esc(prg?.siglas || '')})`,
                    `<span class="badge badge-info">${fmt.esc(cic?.nombre || '—')} (${fmt.esc(cic?.modalidad || '')})</span>`,
                    fmt.date(m.fecha),
                    `<span class="font-bold">${fmt.money(m.montoMatricula)}</span>`,
                    UI.badge(m.estado),
                    `<span class="text-xs text-slate-500">${fmt.esc(m.observacion || 'Conforme')}</span>`
                ];
            })
        })}
        </div>
      `;
    }
};
export { MatriculasView };
