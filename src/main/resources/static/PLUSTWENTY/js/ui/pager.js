const Pager = (() => {
    const POR_PAGINA = 10;
    const estado = new Map();
    function clave(tabla) {
        const modal = tabla.closest('#pt-modal');
        const raiz = modal || document.getElementById('view-root') || document;
        const ambito = modal ? 'm:' + (modal.querySelector('.modal-title')?.textContent || '') : 'v:' + (location.hash.split('?')[0] || '#');
        return ambito + '#' + Array.from(raiz.querySelectorAll('table.table')).indexOf(tabla);
    }
    function numeros(pag, paginas) {
        const out = [];
        for (let i = 1; i <= paginas; i++) {
            if (i === 1 || i === paginas || Math.abs(i - pag) <= 1)
                out.push(i);
            else if (out[out.length - 1] !== '…')
                out.push('…');
        }
        return out;
    }
    function aplicar(tabla) {
        const filas = Array.from(tabla.tBodies[0]?.rows || []);
        const total = filas.length;
        const paginas = Math.ceil(total / POR_PAGINA);
        if (paginas <= 1)
            return;
        const k = clave(tabla);
        const prev = estado.get(k);
        let page = prev && prev.total === total ? Math.min(prev.page, paginas) : 1;
        const wrap = tabla.closest('.table-wrap') || tabla;
        const barra = document.createElement('div');
        barra.className = 'pager no-print';
        wrap.after(barra);
        const pintar = () => {
            const ini = (page - 1) * POR_PAGINA;
            filas.forEach((f, i) => f.classList.toggle('pg-hidden', i < ini || i >= ini + POR_PAGINA));
            estado.set(k, { page, total });
            barra.innerHTML = `
          <p class="pager-info">Mostrando <b>${ini + 1}–${Math.min(total, ini + POR_PAGINA)}</b> de <b>${total}</b> registros</p>
          <div class="pager-nav">
            <button type="button" class="pg-btn" data-pg="${page - 1}" ${page === 1 ? 'disabled' : ''}><i class="fa-solid fa-chevron-left"></i><span>Anterior</span></button>
            ${numeros(page, paginas).map(n => n === '…'
                ? '<span class="pg-gap">…</span>'
                : `<button type="button" class="pg-btn pg-num${n === page ? ' active' : ''}" data-pg="${n}" ${n === page ? 'aria-current="page"' : ''}>${n}</button>`).join('')}
            <button type="button" class="pg-btn" data-pg="${page + 1}" ${page === paginas ? 'disabled' : ''}><span>Siguiente</span><i class="fa-solid fa-chevron-right"></i></button>
          </div>`;
        };
        barra.addEventListener('click', e => {
            const b = e.target.closest('[data-pg]');
            if (!b || b.disabled)
                return;
            page = Math.min(paginas, Math.max(1, parseInt(b.dataset.pg, 10) || 1));
            pintar();
            if (wrap.getBoundingClientRect().top < 60)
                wrap.scrollIntoView({ block: 'start', behavior: 'smooth' });
        });
        pintar();
    }
    function scan() {
        document.querySelectorAll('table.table:not([data-pg]):not(.no-auto-page)').forEach(t => {
            if (t.closest('.receipt,.no-auto-page'))
                return;
            t.dataset.pg = '1';
            aplicar(t);
        });
    }
    function sinPaginar(contenedor) {
        const c = contenedor.cloneNode(true);
        c.querySelectorAll('.pager').forEach(p => p.remove());
        c.querySelectorAll('.pg-hidden').forEach(f => f.classList.remove('pg-hidden'));
        return c.innerHTML;
    }
    return { scan, sinPaginar, POR_PAGINA };
})();
export { Pager };
