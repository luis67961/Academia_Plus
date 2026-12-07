import { db } from '../services/store.js';
import * as fmt from '../utils/format.js';
const Buscador = (() => {
    const norm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const TIPOS = {
        estudiante: {
            placeholder: 'Escriba DNI, apellidos o nombres...',
            vacio: 'Sin resultados. Pruebe con otro DNI, apellido o nombre.',
            items: todos => db.all('estudiantes').filter(e => todos || e.activo),
            etiqueta: e => `${e.nombres} ${e.apellidos} (DNI: ${e.dni})`,
            texto: e => `${e.dni} ${e.nombres} ${e.apellidos} ${e.apellidos} ${e.nombres}`,
            titulo: e => `${fmt.esc(e.apellidos)}, ${fmt.esc(e.nombres)}`,
            detalle: e => `DNI ${fmt.esc(e.dni)}`
        },
        programa: {
            placeholder: 'Escriba el nombre o las siglas del programa...',
            vacio: 'Sin resultados. Pruebe con otro nombre o siglas.',
            items: todos => db.all('programas').filter(p => todos || p.activo),
            etiqueta: p => `${p.nombre} (${p.siglas})`,
            texto: p => `${p.nombre} ${p.siglas}`,
            titulo: p => fmt.esc(p.nombre),
            detalle: p => fmt.esc(p.siglas)
        },
        ciclo: {
            placeholder: 'Escriba siglas, universidad o ciclo (ej. UNT 2026-I)...',
            vacio: 'Sin resultados. Pruebe con otras siglas, universidad o ciclo.',
            items: todos => db.all('ciclos').filter(c => todos || c.activo),
            etiqueta: c => { const p = db.find('programas', c.programaId); return `${p ? (p.siglas || p.nombre) + ' · ' : ''}${c.nombre}`; },
            texto: c => { const p = db.find('programas', c.programaId); return `${p ? p.siglas + ' ' + p.nombre + ' ' : ''}${c.nombre} ${c.modalidad || ''}`; },
            titulo: c => { const p = db.find('programas', c.programaId); return fmt.esc(`${p ? (p.siglas || p.nombre) + ' · ' : ''}${c.nombre}`); },
            detalle: c => { const p = db.find('programas', c.programaId); return fmt.esc(`${p ? p.nombre + ' · ' : ''}${c.modalidad || ''}`); }
        }
    };
    const cfgDe = w => TIPOS[w.dataset.tipo] || TIPOS.estudiante;
    function html({ tipo = 'estudiante', name = 'estudianteId', id = '', requerido = true, placeholder, valor = '', filtro = false } = {}) {
        const cfg = TIPOS[tipo];
        placeholder = placeholder || cfg.placeholder;
        if (filtro)
            requerido = false;
        const sel = valor ? cfg.items(true).find(x => x.id === valor) : null;
        return `<div class="est-picker" data-tipo="${tipo}"${filtro ? ' data-filtro' : ''}>
        <input type="text" class="input est-picker-input" autocomplete="off" role="combobox" aria-expanded="false"
               placeholder="${placeholder}" value="${sel ? fmt.esc(cfg.etiqueta(sel)) : ''}" ${requerido ? 'required' : ''}>
        <input type="hidden" name="${name}" ${id ? `id="${id}"` : ''} value="${sel ? sel.id : ''}">
        <div class="est-picker-list" role="listbox" hidden></div>
      </div>`;
    }
    const partes = w => ({
        txt: w.querySelector('.est-picker-input'),
        hid: w.querySelector('input[type=hidden]'),
        list: w.querySelector('.est-picker-list')
    });
    function cerrar(w) {
        const { txt, list } = partes(w);
        list.hidden = true;
        txt.setAttribute('aria-expanded', 'false');
    }
    function validar(w) {
        const { txt, hid } = partes(w);
        txt.setCustomValidity(txt.value.trim() && !hid.value ? 'Seleccione una opción de la lista de sugerencias.' : '');
    }
    function mostrar(w) {
        const { txt, list } = partes(w);
        const cfg = cfgDe(w);
        const tokens = norm(txt.value).split(/\s+/).filter(Boolean);
        if (!tokens.length) {
            cerrar(w);
            return;
        }
        const hallados = cfg.items(w.hasAttribute('data-filtro')).filter(e => {
            const hay = norm(cfg.texto(e));
            return tokens.every(t => hay.includes(t));
        });
        const visibles = hallados.slice(0, 8);
        list.innerHTML = visibles.length
            ? visibles.map((e, i) => `<div class="est-picker-item${i === 0 ? ' active' : ''}" role="option" data-id="${e.id}">
            <span class="est-picker-name">${cfg.titulo(e)}</span>
            <span class="est-picker-dni">${cfg.detalle(e)}</span></div>`).join('') +
                (hallados.length > visibles.length ? `<div class="est-picker-more">${hallados.length - visibles.length} más… siga escribiendo para filtrar</div>` : '')
            : `<div class="est-picker-empty">${cfg.vacio}</div>`;
        list.hidden = false;
        txt.setAttribute('aria-expanded', 'true');
    }
    function elegir(w, id) {
        const cfg = cfgDe(w);
        const e = cfg.items(w.hasAttribute('data-filtro')).find(x => x.id === id);
        if (!e)
            return;
        const { txt, hid } = partes(w);
        txt.value = cfg.etiqueta(e);
        hid.value = e.id;
        validar(w);
        cerrar(w);
        hid.dispatchEvent(new Event('change', { bubbles: true }));
    }
    function mover(w, dir) {
        const items = [...w.querySelectorAll('.est-picker-item')];
        if (!items.length)
            return;
        let i = items.findIndex(x => x.classList.contains('active'));
        items[i]?.classList.remove('active');
        i = (i + dir + items.length) % items.length;
        items[i].classList.add('active');
        items[i].scrollIntoView({ block: 'nearest' });
    }
    document.addEventListener('input', ev => {
        const txt = ev.target.closest?.('.est-picker-input');
        if (!txt)
            return;
        const w = txt.closest('.est-picker');
        const { hid } = partes(w);
        if (hid.value && (!w.hasAttribute('data-filtro') || !txt.value.trim())) {
            hid.value = '';
            hid.dispatchEvent(new Event('change', { bubbles: true }));
        }
        validar(w);
        mostrar(w);
    });
    document.addEventListener('click', ev => {
        const txt = ev.target.closest?.('.est-picker-input');
        if (txt && txt.value.trim() && !partes(txt.closest('.est-picker')).hid.value)
            mostrar(txt.closest('.est-picker'));
    });
    document.addEventListener('keydown', ev => {
        const txt = ev.target.closest?.('.est-picker-input');
        if (!txt)
            return;
        const w = txt.closest('.est-picker');
        const { list } = partes(w);
        if (ev.key === 'ArrowDown') {
            ev.preventDefault();
            if (list.hidden)
                mostrar(w);
            else
                mover(w, 1);
        }
        else if (ev.key === 'ArrowUp') {
            ev.preventDefault();
            mover(w, -1);
        }
        else if (ev.key === 'Enter' && !list.hidden) {
            ev.preventDefault();
            const a = w.querySelector('.est-picker-item.active');
            if (a)
                elegir(w, a.dataset.id);
        }
        else if (ev.key === 'Escape' && !list.hidden) {
            ev.stopPropagation();
            cerrar(w);
        }
    });
    document.addEventListener('focusout', ev => {
        const txt = ev.target.closest?.('.est-picker-input');
        const w = txt?.closest('.est-picker');
        if (!w || !w.hasAttribute('data-filtro'))
            return;
        const cfg = cfgDe(w);
        const { hid } = partes(w);
        const sel = hid.value ? cfg.items(true).find(x => x.id === hid.value) : null;
        txt.value = sel ? cfg.etiqueta(sel) : '';
        validar(w);
        cerrar(w);
    });
    document.addEventListener('mousedown', ev => {
        const item = ev.target.closest?.('.est-picker-item');
        if (item) {
            ev.preventDefault();
            elegir(item.closest('.est-picker'), item.dataset.id);
            return;
        }
        document.querySelectorAll('.est-picker').forEach(w => {
            if (!w.contains(ev.target))
                cerrar(w);
        });
    });
    return { html };
})();
export { Buscador };
