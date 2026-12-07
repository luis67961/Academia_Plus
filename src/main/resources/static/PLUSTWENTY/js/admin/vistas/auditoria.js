import { db } from '../../services/store.js';
import { UI } from '../../ui/ui.js';
import { Shell } from '../../ui/shell.js';
import * as fmt from '../../utils/format.js';
const AuditoriaView = {
    title: 'Auditoría del Sistema',
    subtitle: 'Registro inmutable de acciones administrativas y cambios sensibles en el sistema',
    render(params) {
        const logs = db.all('auditoria').slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
        const busqueda = (params.q || '').toLowerCase();
        const modFiltro = params.mod || '';
        const modulos = Array.from(new Set(logs.map(l => l.modulo).filter(Boolean)));
        const filtrados = logs.filter(l => {
            if (modFiltro && l.modulo !== modFiltro)
                return false;
            if (busqueda) {
                const t = `${l.admin} ${l.accion} ${l.modulo} ${l.motivo}`.toLowerCase();
                if (!t.includes(busqueda))
                    return false;
            }
            return true;
        });
        return `
        <div class="card space-y-4">
          <div class="page-head">
            <div>
              <h3 class="page-title">Trazabilidad y Logs de Operación</h3>
              <p class="page-desc">Registros protegidos contra modificación directa: ${logs.length} eventos auditados</p>
            </div>
          </div>

          <div class="filters" style="--fcols:1">
            <div class="input-icon">
              <i class="fa-solid fa-magnifying-glass"></i>
              <input type="search" id="filtro-aud-q" class="input" placeholder="Buscar por administrador, acción o motivo..." value="${fmt.esc(params.q || '')}">
            </div>
            <select id="filtro-aud-mod" class="select">
              <option value="">Todos los módulos auditados</option>
              ${modulos.map(m => `<option value="${m}" ${modFiltro === m ? 'selected' : ''}>${fmt.esc(m)}</option>`).join('')}
            </select>
          </div>

          ${filtrados.length === 0 ? UI.empty('No se encontraron registros de auditoría.') : UI.table({
            cols: [
                { label: 'Fecha y Hora' },
                { label: 'Administrador' },
                { label: 'Módulo' },
                { label: 'Acción Ejecutada' },
                { label: 'Motivo / Detalle' }
            ],
            rows: filtrados.map(l => [
                `<span class="text-xs font-mono font-bold">${fmt.dateTime(l.fecha)}</span>`,
                `<b>${fmt.esc(l.admin)}</b>`,
                `<span class="badge badge-info">${fmt.esc(l.modulo)}</span>`,
                `<span class="font-semibold text-slate-800">${fmt.esc(l.accion)}</span>`,
                `<span class="text-xs text-slate-600">${fmt.esc(l.motivo || '—')}</span>`
            ])
        })}
        </div>
      `;
    },
    mount(_params, _root) {
        const applyFilters = () => {
            Shell.go('auditoria', {
                q: document.getElementById('filtro-aud-q').value.trim(),
                mod: document.getElementById('filtro-aud-mod').value
            });
        };
        document.getElementById('filtro-aud-q').addEventListener('input', fmt.debounce(applyFilters, 300));
        document.getElementById('filtro-aud-mod').addEventListener('change', applyFilters);
    }
};
export { AuditoriaView };
