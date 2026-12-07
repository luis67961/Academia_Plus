import { money, date as fmtDate, esc, round2, norm } from '../utils/format.js';
import { RULES } from '../core/rules.js';
import { db } from '../services/store.js';
import { finance } from '../core/finance.js';
const SWAL_CLASSES = { popup: 'pt-swal', confirmButton: 'btn btn-primary', cancelButton: 'btn btn-secondary', denyButton: 'btn btn-danger', actions: 'pt-swal-actions' };
const BADGES = {
    Activa: ['success', 'fa-circle-check'], Activo: ['success', 'fa-circle-check'], Pagada: ['success', 'fa-circle-check'], Aprobado: ['success', 'fa-circle-check'],
    Inactiva: ['neutral', 'fa-circle-minus'], Inactivo: ['neutral', 'fa-circle-minus'], Anulada: ['neutral', 'fa-ban'],
    Pendiente: ['warning', 'fa-clock'], Parcial: ['info', 'fa-circle-half-stroke'], Vencida: ['danger', 'fa-triangle-exclamation'],
    Rechazado: ['danger', 'fa-circle-xmark'], 'En revisión': ['info', 'fa-hourglass-half'],
    Administrador: ['primary', 'fa-user-shield'], Estudiante: ['info', 'fa-user-graduate'], Apoderado: ['violet', 'fa-people-roof']
};
const UI = {
    toast(msg, icon = 'success') {
        if (!globalThis.Swal)
            return alert(msg);
        globalThis.Swal.mixin({ toast: true, position: 'top-end', showConfirmButton: false, timer: 3200, timerProgressBar: true, customClass: { popup: 'pt-toast' } })
            .fire({ icon, title: msg });
    },
    alert(title, text = '', icon = 'info', html) {
        return globalThis.Swal.fire({ title, text, html, icon, confirmButtonText: 'Entendido', buttonsStyling: false, customClass: SWAL_CLASSES });
    },
    async confirm({ title, text = '', html, icon = 'question', confirmText = 'Confirmar', cancelText = 'Cancelar', danger = false }) {
        const r = await globalThis.Swal.fire({
            title, text, html, icon, showCancelButton: true, confirmButtonText: confirmText, cancelButtonText: cancelText,
            reverseButtons: true, buttonsStyling: false, focusCancel: danger,
            customClass: { ...SWAL_CLASSES, confirmButton: danger ? 'btn btn-danger' : 'btn btn-primary' }
        });
        return r.isConfirmed;
    },
    async reason({ title, text = '', placeholder = 'Describa el motivo…', confirmText = 'Confirmar', danger = false, icon = 'warning', checkbox = null }) {
        const r = await globalThis.Swal.fire({
            title, icon,
            html: `${text ? `<p class="swal-text">${text}</p>` : ''}<textarea id="sw-reason" class="textarea" rows="3" placeholder="${esc(placeholder)}"></textarea>
               ${checkbox ? `<label class="check mt-3" style="justify-content:flex-start;text-align:left"><input type="checkbox" id="sw-check" ${checkbox.checked ? 'checked' : ''}><span>${checkbox.label}</span></label>` : ''}`,
            showCancelButton: true, confirmButtonText: confirmText, cancelButtonText: 'Cancelar', reverseButtons: true,
            buttonsStyling: false, focusConfirm: false,
            customClass: { ...SWAL_CLASSES, confirmButton: danger ? 'btn btn-danger' : 'btn btn-primary' },
            didOpen: () => document.getElementById('sw-reason').focus(),
            preConfirm: () => {
                const v = document.getElementById('sw-reason').value.trim();
                if (v.length < 5) {
                    globalThis.Swal.showValidationMessage('Ingrese un motivo válido (mínimo 5 caracteres).');
                    return false;
                }
                return { motivo: v, checked: !!document.getElementById('sw-check')?.checked };
            }
        });
        return r.isConfirmed ? r.value : null;
    },
    openModal({ title, subtitle = '', icon = 'fa-pen-to-square', body = '', footer = '', size = 'md' }) {
        UI.closeModal(true);
        const root = document.createElement('div');
        root.id = 'pt-modal';
        root.className = 'modal-overlay';
        root.innerHTML = `
        <div class="modal-panel modal-${size}" role="dialog" aria-modal="true" aria-labelledby="pt-modal-title">
          <div class="modal-header">
            <div class="flex items-center gap-3 min-w-0">
              <div class="modal-icon"><i class="fa-solid ${icon}"></i></div>
              <div class="min-w-0"><h3 id="pt-modal-title" class="modal-title">${title}</h3>${subtitle ? `<p class="modal-subtitle truncate">${subtitle}</p>` : ''}</div>
            </div>
            <button class="btn-icon" data-close aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="modal-body">${body}</div>
          ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
        </div>`;
        document.body.appendChild(root);
        document.body.classList.add('modal-open');
        requestAnimationFrame(() => root.classList.add('show'));
        root.addEventListener('mousedown', e => {
            if (e.target === root)
                UI.closeModal();
        });
        root.addEventListener('click', e => {
            if (e.target.closest('[data-close]'))
                UI.closeModal();
        });
        setTimeout(() => root.querySelector('.modal-body input:not([type=hidden]):not([readonly]):not([disabled]), .modal-body select:not([disabled])')?.focus(), 80);
        return root;
    },
    closeModal(immediate = false) {
        const m = document.getElementById('pt-modal');
        if (!m)
            return;
        document.body.classList.remove('modal-open');
        if (immediate) {
            m.remove();
            return;
        }
        m.classList.remove('show');
        setTimeout(() => m.remove(), 200);
    },
    badge(estado, label) {
        const [t, i] = BADGES[estado] || ['neutral', 'fa-circle'];
        return `<span class="badge badge-${t}"><i class="fa-solid ${i}"></i>${esc(label || estado)}</span>`;
    },
    saldoMora(p) {
        const ojo = (id, tip) => `<button type="button" class="mora-eye" data-mora="${id}" title="${tip}" aria-label="${tip}"><i class="fa-solid fa-eye"></i></button>`;
        if (p.mora > 0) {
            return `<div class="saldo-mora"><span class="font-extrabold text-red-600">${money(p.saldo + p.mora)}</span> ${ojo(p.id, 'Ver cuánto aumentó por mora')}<p class="mora-tag">incl. mora ${money(p.mora)}${!p.moraFija && RULES.mora.topePct != null && p.mora >= round2(p.exigible * RULES.mora.topePct) ? ' (tope)' : ''}</p></div>`;
        }
        if (p.saldo > 0 && p.estado === 'Vencida' && RULES.mora.activa && !p.moraFija) {
            return `<div class="saldo-mora"><span class="font-extrabold text-red-600">${money(p.saldo)}</span> ${ojo(p.id, 'Ver estado de la mora')}<p class="mora-tag mora-gracia">en días de gracia</p></div>`;
        }
        if (p.moraCobrada > 0) {
            return `<div class="saldo-mora"><span class="font-extrabold text-slate-400">${money(p.saldo)}</span> ${ojo(p.id, 'Ver mora pagada')}<p class="mora-tag mora-pagada">mora pagada ${money(p.moraCobrada)}</p></div>`;
        }
        return `<span class="font-extrabold ${p.saldo > 0 ? 'text-red-600' : 'text-slate-400'}">${money(p.saldo)}</span>`;
    },
    moraDetalle(penId, fecha) {
        const pen = db.find('pensiones', penId);
        if (!pen)
            return;
        const inf = finance.info(pen, db.all('pagos'));
        const R = RULES.mora;
        const d = finance.moraDetalle(inf, fecha);
        const pct = x => (x * 100).toLocaleString('es-PE', { maximumFractionDigits: 2 }) + ' %';
        const fila = (a, b, cls = '') => `<tr class="${cls}"><td>${a}</td><td>${b}</td></tr>`;
        let filas = fila('Importe de la cuota', money(inf.importe));
        if (inf.descuento > 0)
            filas += fila('Descuento', '− ' + money(inf.descuento));
        if (inf.abonado > 0)
            filas += fila('Abonado (aprobado)', '− ' + money(Math.min(inf.abonado, inf.exigible)));
        filas += fila('Saldo pendiente (sin mora)', money(inf.saldo), 'mora-sub');
        let cierre = '';
        if (inf.moraCobrada > 0 && inf.saldo <= 0) {
            filas += fila('Mora pagada', money(inf.moraCobrada), 'mora-total');
            cierre = '<p class="mora-nota">Esta cuota ya fue cancelada. La mora indicada se cobró junto con el pago.</p>';
        }
        else if (inf.estado !== 'Vencida') {
            cierre = '<p class="mora-nota">Esta cuota aún no está vencida: no genera mora.</p>';
        }
        else if (inf.moraFija) {
            filas += fila('Mora incluida en su pago reportado', '+ ' + money(inf.mora), 'mora-total');
            filas += fila('TOTAL REPORTADO (en revisión)', money(inf.saldo + inf.mora), 'mora-grand');
            cierre = '<p class="mora-nota">Su pago ya fue reportado, por eso la mora quedó fijada y no sigue aumentando.</p>';
        }
        else {
            filas += fila('Venció el', fmtDate(inf.fechaVencimiento));
            filas += fila('Días de atraso', d.diasAtraso + (d.diasAtraso === 1 ? ' día' : ' días'));
            if (d.diasGracia > 0) {
                filas += fila('Días de gracia (sin mora)', '− ' + d.diasGracia);
                filas += fila('Días con mora', d.diasMora + (d.diasMora === 1 ? ' día' : ' días'));
            }
            filas += fila('Tasa de mora', pct(d.tasa) + ' diario sobre el saldo');
            if (d.tope != null)
                filas += fila(`Tope máximo (${pct(d.topePct)} de la cuota)`, money(d.tope));
            filas += fila('Mora acumulada', '+ ' + money(d.mora), 'mora-total');
            filas += fila('TOTAL A PAGAR HOY', money(inf.saldo + d.mora), 'mora-grand');
            const diasAlTope = d.tope != null && inf.saldo * d.tasa > 0 ? Math.ceil(d.tope / (inf.saldo * d.tasa)) : null;
            cierre = d.diasMora === 0
                ? `<p class="mora-nota">La cuota está vencida pero todavía en los ${d.diasGracia} días de gracia: <b>aún no se cobra mora</b>. Empezará a correr dentro de ${d.diasGracia - d.diasAtraso + 1} ${d.diasGracia - d.diasAtraso + 1 === 1 ? 'día' : 'días'}.</p>`
                : (d.topeAplicado
                    ? `<p class="mora-nota">Se alcanzó el <b>tope máximo</b> de mora (${pct(d.topePct)} de la cuota = ${money(d.tope)}); ya no sigue aumentando.</p>`
                    : (diasAlTope ? `<p class="mora-nota">La mora seguirá subiendo ${money(inf.saldo * d.tasa)} por día hasta llegar al tope (a los ${diasAlTope} días de mora).</p>` : ''));
        }
        const como = R.activa ? `
        <details class="mora-como"><summary>¿Cómo se calcula la mora?</summary>
          <p>Si una cuota no se paga a tiempo, ${R.diasGracia > 0 ? `después de <b>${R.diasGracia} días de gracia</b> ` : ''}se suma una mora de <b>${pct(R.tasaDiaria)} del saldo por cada día</b> de atraso${R.topePct != null ? `, hasta un máximo del <b>${pct(R.topePct)} del importe de la cuota</b>` : ''}.</p>
          <p class="mora-ej">Ejemplo: saldo de ${money(100)} con 10 días de atraso → ${money(100 * R.tasaDiaria * Math.max(0, 10 - R.diasGracia))} de mora (total ${money(100 + 100 * R.tasaDiaria * Math.max(0, 10 - R.diasGracia))}).</p>
          <p>La mora se calcula hasta la <b>fecha en que se realizó el pago</b>: quien pagó a tiempo y reporta tarde no paga mora de más.</p>
        </details>` : '';
        return UI.alert('Detalle de mora', inf.concepto, 'info', `<table class="mora-tabla">${filas}</table>${cierre}${como}`);
    },
    method(metodo) {
        const cls = { Yape: 'yape', Plin: 'plin', Efectivo: 'efectivo', Transferencia: 'transfer' }[metodo] || 'transfer';
        const ic = { Yape: 'Y', Plin: 'P', Efectivo: '<i class="fa-solid fa-money-bill-wave"></i>', Transferencia: '<i class="fa-solid fa-building-columns"></i>' }[metodo] || '•';
        return `<span class="method-chip"><span class="method-dot ${cls}">${ic}</span>${esc(metodo)}</span>`;
    },
    empty(msg = 'No hay registros para mostrar.', icon = 'fa-inbox', action = '') {
        return `<div class="empty"><div class="empty-icon"><i class="fa-solid ${icon}"></i></div><p class="font-semibold text-slate-700">${msg}</p>${action ? `<div class="mt-4">${action}</div>` : ''}</div>`;
    },
    kpi({ icon, label, value, hint = '', tone = 'navy' }) {
        return `<div class="kpi kpi-${tone}"><div class="kpi-icon"><i class="fa-solid ${icon}"></i></div>
        <div class="min-w-0 flex-1"><p class="kpi-label">${label}</p><p class="kpi-value">${value}</p>${hint ? `<p class="kpi-hint">${hint}</p>` : ''}</div></div>`;
    },
    pageHeader(title, desc = '', actions = '') {
        return `<div class="page-head"><div><h2 class="page-title">${title}</h2>${desc ? `<p class="page-desc">${desc}</p>` : ''}</div>${actions ? `<div class="page-actions">${actions}</div>` : ''}</div>`;
    },
    table({ cols, rows, foot = '', cls = '' }) {
        const strip = s => String(s).replace(/<[^>]*>/g, '').trim();
        return `<div class="table-wrap"><table class="table table-responsive ${cls}">
        <thead><tr>${cols.map(c => `<th class="${c.cls || ''}">${c.label}</th>`).join('')}</tr></thead>
        <tbody>${rows.map(r => {
            const cells = Array.isArray(r) ? r : r.cells;
            return `<tr ${Array.isArray(r) ? '' : (r.attrs || '')}>${cells.map((cell, i) => `<td data-label="${esc(strip(cols[i]?.label || ''))}" class="${cols[i]?.cls || ''}">${cell}</td>`).join('')}</tr>`;
        }).join('')}</tbody>${foot}</table></div>`;
    },
    searchSelect({ name, id = '', options = [], value = '', placeholder = 'Buscar...', required = false }) {
        const sel = options.find(o => String(o.value) === String(value));
        const items = options.map(o => `<li class="ss-item" role="option" data-value="${esc(o.value)}" data-search="${esc(norm((o.label || '') + ' ' + (o.search || '')))}">${esc(o.label)}</li>`).join('');
        return `<div class="ss" data-ss${required ? ' data-required' : ''}>
        <input type="hidden" name="${esc(name)}"${id ? ` id="${esc(id)}"` : ''} value="${esc(value)}">
        <div class="ss-field">
          <i class="fa-solid fa-magnifying-glass ss-ico"></i>
          <input type="text" class="input ss-input" autocomplete="off" role="combobox" aria-expanded="false" aria-autocomplete="list" placeholder="${esc(placeholder)}" value="${sel ? esc(sel.label) : ''}">
          <i class="fa-solid fa-chevron-down ss-caret"></i>
        </div>
        <ul class="ss-menu" role="listbox" hidden>${items}</ul>
      </div>`;
    },
    initSearchSelect(scope) {
        (scope || document).querySelectorAll('[data-ss]').forEach(ss => {
            if (ss.dataset.ready)
                return;
            ss.dataset.ready = '1';
            const hidden = ss.querySelector('input[type=hidden]');
            const input = ss.querySelector('.ss-input');
            const menu = ss.querySelector('.ss-menu');
            const itemsAll = () => Array.from(menu.querySelectorAll('.ss-item'));
            const open = () => { menu.hidden = false; ss.classList.add('open'); input.setAttribute('aria-expanded', 'true'); };
            const close = () => { menu.hidden = true; ss.classList.remove('open'); input.setAttribute('aria-expanded', 'false'); };
            const clearActive = () => itemsAll().forEach(i => i.classList.remove('active'));
            const labelOf = v => { const o = itemsAll().find(i => i.dataset.value === v); return o ? o.textContent : ''; };
            const showAll = () => {
                itemsAll().forEach(i => { i.hidden = false; });
                const e = menu.querySelector('.ss-empty');
                if (e)
                    e.remove();
            };
            const filter = () => {
                const q = norm(input.value.trim());
                let shown = 0;
                itemsAll().forEach(i => {
                    const m = !q || i.dataset.search.indexOf(q) !== -1;
                    i.hidden = !m;
                    if (m)
                        shown++;
                });
                let empty = menu.querySelector('.ss-empty');
                if (!shown && !empty) {
                    empty = document.createElement('li');
                    empty.className = 'ss-empty';
                    empty.textContent = 'Sin resultados';
                    menu.appendChild(empty);
                }
                else if (shown && empty)
                    empty.remove();
                clearActive();
                const first = itemsAll().find(i => !i.hidden);
                if (first)
                    first.classList.add('active');
            };
            const commit = li => {
                hidden.value = li.dataset.value;
                input.value = li.textContent;
                input.classList.remove('invalid');
                close();
                hidden.dispatchEvent(new Event('change', { bubbles: true }));
            };
            input.addEventListener('focus', () => { open(); showAll(); });
            input.addEventListener('input', () => { hidden.value = ''; open(); filter(); });
            input.addEventListener('keydown', e => {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    if (menu.hidden) {
                        open();
                        showAll();
                    }
                    const vis = itemsAll().filter(i => !i.hidden);
                    if (!vis.length)
                        return;
                    let idx = vis.findIndex(i => i.classList.contains('active'));
                    idx = e.key === 'ArrowDown' ? Math.min(vis.length - 1, idx + 1) : Math.max(0, idx - 1);
                    clearActive();
                    vis[idx].classList.add('active');
                    vis[idx].scrollIntoView({ block: 'nearest' });
                }
                else if (e.key === 'Enter') {
                    const a = itemsAll().find(i => i.classList.contains('active') && !i.hidden);
                    if (a) {
                        e.preventDefault();
                        commit(a);
                    }
                }
                else if (e.key === 'Escape') {
                    close();
                    input.value = labelOf(hidden.value);
                }
            });
            menu.addEventListener('mousedown', e => {
                const li = e.target.closest('.ss-item');
                if (li) {
                    e.preventDefault();
                    commit(li);
                }
            });
            input.addEventListener('blur', () => {
                setTimeout(() => {
                    if (!ss.contains(document.activeElement)) {
                        close();
                        input.value = labelOf(hidden.value);
                    }
                }, 120);
            });
        });
    },
    progress(pct) { const p = Math.max(0, Math.min(100, Math.round(pct || 0))); return `<div class="progress"><span style="width:${p}%"></span></div>`; },
    fileToDataURL(file, maxW = 1000, quality = 0.72) {
        return new Promise((resolve, reject) => {
            if (!file || !file.type.startsWith('image/'))
                return reject(new Error('El archivo debe ser una imagen (JPG, PNG o WEBP).'));
            if (file.size > 6 * 1024 * 1024)
                return reject(new Error('La imagen supera el tamaño máximo de 6 MB.'));
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
            reader.onload = () => {
                if (file.type === 'image/svg+xml' || file.type === 'image/gif')
                    return resolve(reader.result);
                const img = new Image();
                img.onload = () => {
                    const scale = Math.min(1, maxW / img.width);
                    const canvas = document.createElement('canvas');
                    canvas.width = Math.round(img.width * scale);
                    canvas.height = Math.round(img.height * scale);
                    const ctx = canvas.getContext('2d');
                    ctx.fillStyle = '#fff';
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    resolve(canvas.toDataURL('image/jpeg', quality));
                };
                img.onerror = () => reject(new Error('La imagen no es válida.'));
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    },
    viewImage(src, title = 'Comprobante') {
        globalThis.Swal.fire({ title, imageUrl: src, imageAlt: title, showCloseButton: true, showConfirmButton: false, customClass: { popup: 'pt-swal pt-swal-image' } });
    },
    download(filename, content, mime = 'text/plain;charset=utf-8') {
        const blob = new Blob([content], { type: mime });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    printHTML(title, html) {
        const w = window.open('', '_blank', 'width=820,height=900');
        if (!w)
            return UI.toast('Habilite las ventanas emergentes para imprimir.', 'warning');
        const css = new URL('css/styles.css', location.href).href;
        w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(title)}</title>
        <link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css">
        <link rel="stylesheet" href="${css}"></head><body class="print-body">${html}
        <script>window.onload=function(){setTimeout(function(){window.print();},450);};<\/script></body></html>`);
        w.document.close();
    }
};
export { UI };
