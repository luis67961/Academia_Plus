import { parseDate, toISO, fechaHaceAnios } from '../utils/format.js';
import { UI } from './ui.js';
const Forms = (() => {
    const LET = 'A-Za-zÁÉÍÓÚÜÑáéíóúüñ';
    const colapsar = v => v.replace(/\s{2,}/g, ' ').replace(/^\s+/, '');
    const esFecha = iso => { const [y, m, d] = String(iso).split('-'); return `${d}/${m}/${y}`; };
    const soloLetras = v => (v.match(new RegExp(`[${LET}]`, 'g')) || []).length;
    const celularFalso = v => /(\d)\1{5,}/.test(v) || new Set(v.slice(1)).size <= 2;
    const REGLAS = {
        dni: {
            hint: 'El DNI solo admite números (8 dígitos).',
            limpiar: v => v.replace(/\D/g, '').slice(0, 8),
            validar: v => !/^\d{8}$/.test(v) ? 'El DNI debe tener exactamente 8 dígitos.' : (/^(\d)\1{7}$/.test(v) ? 'El DNI ingresado no es válido.' : '')
        },
        celular: {
            hint: 'El celular solo admite números (9 dígitos).',
            limpiar: v => v.replace(/\D/g, '').slice(0, 9),
            validar: v => !/^\d{9}$/.test(v) ? 'El celular debe tener 9 dígitos.'
                : (v[0] !== '9' ? 'El celular debe empezar con 9.'
                    : (celularFalso(v) ? 'Ingrese un celular real: no se aceptan números con dígitos repetidos (por ejemplo 999999999).' : ''))
        },
        operacion: {
            hint: 'El N° de operación solo admite números (6 dígitos).',
            limpiar: v => v.replace(/\D/g, '').slice(0, 6),
            validar: v => /^\d{6}$/.test(v) ? '' : 'El N° de operación debe tener exactamente 6 dígitos.'
        },
        persona: {
            hint: 'Solo se permiten letras (sin números ni símbolos).',
            limpiar: v => colapsar(v.replace(new RegExp(`[^${LET}\\s'-]`, 'g'), '')).slice(0, 60),
            validar: v => soloLetras(v) < 2 ? 'Ingrese al menos 2 letras.' : ''
        },
        texto: {
            hint: 'No se permiten símbolos como < > { } [ ] | ^ ~ ` $ % * = "',
            limpiar: v => colapsar(v.replace(/[<>{}[\]|\\^~`$%*="]/g, '')),
            validar: () => ''
        },
        titulo: {
            hint: 'Solo letras, números, espacios y . , & ( ) -',
            limpiar: v => colapsar(v.replace(new RegExp(`[^${LET}0-9\\s.,&()-]`, 'g'), '')).slice(0, 80),
            validar: v => soloLetras(v) < 3 ? 'Ingrese un nombre válido (mínimo 3 letras).' : ''
        },
        siglas: {
            hint: 'Las siglas solo admiten letras y números, sin espacios.',
            limpiar: v => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10),
            validar: v => v.length < 2 ? 'Las siglas deben tener entre 2 y 10 caracteres.' : ''
        },
        ciclo: {
            hint: 'Formato del ciclo: AAAA-II (por ejemplo 2026-II).',
            limpiar: v => v.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12),
            validar: v => /^\d{4}-[A-Z0-9]{1,6}$/.test(v) ? '' : 'Use el formato AAAA-II (por ejemplo 2026-II).'
        },
        email: {
            hint: 'El correo solo admite letras, números y . _ % + - (con una sola @).',
            limpiar: v => {
                let r = v.replace(/\s/g, '').toLowerCase().replace(/[^a-z0-9._%+@-]/g, '');
                const k = r.indexOf('@');
                if (k >= 0)
                    r = r.slice(0, k + 1) + r.slice(k + 1).replace(/@/g, '').replace(/[^a-z0-9.-]/g, '');
                return r.replace(/^[._%+-]+/, '').replace(/\.{2,}/g, '.').slice(0, 80);
            },
            validar: v => {
                if ((v.match(/@/g) || []).length > 1)
                    return 'El correo solo puede tener una @.';
                const [local = '', dom = ''] = v.split('@');
                const ok = local.length >= 3 && /^[a-z0-9]([a-z0-9._%+-]*[a-z0-9])?$/.test(local)
                    && /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/.test(dom)
                    && !v.includes('..');
                return ok ? '' : 'Ingrese un correo válido (por ejemplo nombre@gmail.com).';
            }
        },
        direccion: {
            hint: 'Solo letras, números y . , # ° / - (sin símbolos como " \' ¿ ¡ ? ´ ¨ + *).',
            limpiar: v => colapsar(v.replace(new RegExp(`[^${LET}0-9\\s.,#°º/-]`, 'g'), '')).slice(0, 120),
            validar: v => (soloLetras(v) < 3 || /(.)\1{4,}/i.test(v))
                ? 'Ingrese un dato válido: use letras y números reales, sin caracteres repetidos.' : ''
        },
        username: {
            hint: 'El usuario solo admite letras minúsculas, números, punto y guion bajo.',
            limpiar: v => v.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 24),
            validar: v => /^[a-z0-9][a-z0-9._]{2,23}$/.test(v) && !v.includes('..')
                ? '' : 'El usuario debe tener de 3 a 24 caracteres (letras, números, punto o guion bajo) y empezar con letra o número.'
        },
        password: {
            hint: 'La contraseña no admite espacios.',
            limpiar: v => v.replace(/\s/g, '').slice(0, 40),
            validar: v => v.length < 6 ? 'La contraseña debe tener al menos 6 caracteres.' : ''
        },
        busqueda: {
            hint: 'Solo letras, números y guion (sin símbolos como * % " \').',
            limpiar: v => {
                let r = colapsar(v.replace(new RegExp(`[^${LET}0-9\\s-]`, 'g'), '')).slice(0, 40);
                if (/^\d+$/.test(r))
                    r = r.slice(0, 8);
                return r;
            },
            validar: () => ''
        }
    };
    const POR_NOMBRE = { dni: 'dni', apo_dni: 'dni', telefono: 'celular', apo_telefono: 'celular', email: 'email', username: 'username', numeroOperacion: 'operacion' };
    const reglaDe = el => {
        if (el.matches?.('.est-picker-input') || el.type === 'search')
            return REGLAS.busqueda;
        const k = el.dataset?.v || POR_NOMBRE[el.name];
        return k ? REGLAS[k] : null;
    };
    const hostDe = el => el.closest('.field') || el.closest('.input-icon') || el.parentElement;
    const errorDe = el => hostDe(el).querySelector(':scope > .field-error');
    function mostrar(el, msg) {
        const host = hostDe(el);
        let p = errorDe(el);
        if (!msg) {
            if (p)
                p.remove();
            el.classList.remove('invalid');
            el.removeAttribute('aria-invalid');
            return;
        }
        if (!p) {
            p = document.createElement('p');
            p.className = 'field-error';
            p.setAttribute('role', 'alert');
            host.appendChild(p);
        }
        delete p.dataset.flash;
        clearTimeout(p._t);
        p.textContent = msg;
        el.classList.add('invalid');
        el.setAttribute('aria-invalid', 'true');
    }
    function aviso(el, msg) {
        let p = errorDe(el);
        if (p && !p.dataset.flash)
            return;
        if (!p) {
            p = document.createElement('p');
            p.className = 'field-error';
            p.setAttribute('role', 'alert');
            hostDe(el).appendChild(p);
        }
        p.dataset.flash = '1';
        p.textContent = msg;
        el.classList.add('invalid');
        clearTimeout(p._t);
        p._t = setTimeout(() => {
            if (p.dataset.flash) {
                p.remove();
                el.classList.remove('invalid');
            }
        }, 2200);
    }
    const VALIDADORES = {};
    function mensaje(el) {
        const base = mensajeBase(el);
        if (base || !el.dataset || !el.dataset.validar)
            return base;
        const fn = VALIDADORES[el.dataset.validar];
        return fn && el.value ? (fn(el, el.form) || '') : '';
    }
    function mensajeBase(el) {
        const picker = el.closest?.('.est-picker');
        if (picker) {
            if (picker.hasAttribute('data-filtro'))
                return '';
            const hid = picker.querySelector('input[type=hidden]');
            if (hid.value)
                return '';
            if (el.value.trim())
                return 'Seleccione una opción de la lista de sugerencias.';
            return el.required ? (picker.dataset.tipo === 'programa'
                ? 'Busque y seleccione un programa (por nombre o siglas).'
                : picker.dataset.tipo === 'ciclo'
                    ? 'Busque y seleccione un ciclo (por siglas, universidad o nombre del ciclo).'
                    : 'Busque y seleccione un estudiante (por DNI, apellidos o nombres).') : '';
        }
        if (el.tagName === 'SELECT')
            return el.required && !el.value ? 'Seleccione una opción.' : '';
        const v = el.value;
        if (el.type === 'date') {
            if (!v)
                return el.required ? (el.validity.badInput ? 'La fecha está incompleta o no es válida.' : 'Este campo es obligatorio.') : '';
            if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(parseDate(v)))
                return 'La fecha no es válida.';
            if (el.min && v < el.min)
                return el.dataset.minMsg || `La fecha no puede ser anterior al ${esFecha(el.min)}.`;
            if (el.max && v > el.max)
                return el.dataset.maxMsg || `La fecha no puede ser posterior al ${esFecha(el.max)}.`;
            const otro = el.dataset.after && el.form?.elements[el.dataset.after]?.value;
            if (otro && v <= otro)
                return el.dataset.afterMsg || 'Debe ser posterior a la fecha de inicio.';
            return '';
        }
        if (el.type === 'number') {
            if (!v.trim())
                return el.required ? (el.validity.badInput ? 'Ingrese un número válido.' : 'Este campo es obligatorio.') : '';
            const n = Number(v);
            if (!isFinite(n))
                return 'Ingrese un número válido.';
            if (el.min !== '' && n < Number(el.min))
                return `El valor mínimo permitido es ${el.min}.`;
            if (el.max !== '' && n > Number(el.max))
                return `El valor máximo permitido es ${el.max}.`;
            const paso = el.step && el.step !== 'any' ? Number(el.step) : 1;
            if (Math.abs(Math.round(n / paso) * paso - n) > 1e-6)
                return paso >= 1 ? 'Ingrese un número entero.' : 'Use como máximo 2 decimales.';
            return '';
        }
        if (!v.trim())
            return el.required ? 'Este campo es obligatorio.' : '';
        const regla = reglaDe(el);
        if (regla) {
            const m = regla.validar(v.trim(), el);
            if (m)
                return m;
        }
        if (el.minLength > 0 && v.trim().length < el.minLength)
            return `Escriba al menos ${el.minLength} caracteres.`;
        if (el.pattern && !new RegExp(`^(?:${el.pattern})$`).test(v))
            return el.title || 'El formato ingresado no es válido.';
        const d = el.dataset.differs;
        if (d && el.form?.elements[d] && el.form.elements[d].value === v)
            return el.dataset.differsMsg || 'No puede ser igual al otro campo.';
        return '';
    }
    const validable = el => {
        if (el.disabled || el.readOnly || el.closest('[hidden]'))
            return false;
        if (el.tagName === 'SELECT' || el.tagName === 'TEXTAREA')
            return true;
        return el.tagName === 'INPUT' && !['hidden', 'button', 'submit', 'reset', 'file', 'color', 'checkbox', 'radio', 'image'].includes(el.type);
    };
    const controles = form => Array.from(form.querySelectorAll('input,select,textarea')).filter(validable);
    function validarForm(form) {
        let primero = null;
        controles(form).forEach(el => {
            el.dataset.touched = '1';
            const m = mensaje(el);
            mostrar(el, m);
            if (m && !primero)
                primero = el;
        });
        return primero;
    }
    function aplicarLimpieza(el, regla) {
        const antes = el.value;
        const despues = regla.limpiar(antes, el);
        if (antes === despues)
            return false;
        let pos = null;
        try {
            pos = el.selectionStart;
        }
        catch (_) { }
        el.value = despues;
        if (pos !== null) {
            const nueva = regla.limpiar(antes.slice(0, pos), el).length;
            try {
                el.setSelectionRange(nueva, nueva);
            }
            catch (_) { }
        }
        return antes.replace(/\s/g, '') !== despues.replace(/\s/g, '');
    }
    function onInput(e) {
        const el = e.target;
        if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) || e.isComposing)
            return;
        const regla = reglaDe(el);
        if (regla && el.type !== 'number' && el.type !== 'date') {
            if (aplicarLimpieza(el, regla))
                aviso(el, regla.hint);
        }
        if (el.dataset.touched) {
            const m = mensaje(el);
            const p = errorDe(el);
            if (m || (p && !p.dataset.flash))
                mostrar(el, m);
        }
    }
    function onKeydown(e) {
        const el = e.target;
        if (!(el instanceof HTMLInputElement) || el.type !== 'number')
            return;
        const paso = el.step && el.step !== 'any' ? Number(el.step) : 1;
        if (['e', 'E', '+', '-'].includes(e.key) || (paso >= 1 && (e.key === '.' || e.key === ',')))
            e.preventDefault();
    }
    let presionando = false;
    document.addEventListener('pointerdown', e => { presionando = !!e.target.closest?.('button, a, [role=button]'); }, true);
    document.addEventListener('pointerup', () => setTimeout(() => { presionando = false; }, 0), true);
    document.addEventListener('pointercancel', () => { presionando = false; }, true);
    function onFocusOut(e) {
        if (presionando)
            return;
        const el = e.target;
        if (!el.form && !el.closest?.('.est-picker') && el.type !== 'search')
            return;
        if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement))
            return;
        if (!validable(el) || el.closest('.est-picker[data-filtro]'))
            return;
        el.dataset.touched = '1';
        if (el.type === 'search')
            return;
        mostrar(el, mensaje(el));
    }
    function onChange(e) {
        const el = e.target;
        if (el instanceof HTMLInputElement && el.type === 'hidden') {
            const txt = el.closest('.est-picker')?.querySelector('.est-picker-input');
            if (txt && !el.closest('.est-picker[data-filtro]') && txt.dataset.touched)
                mostrar(txt, mensaje(txt));
            return;
        }
        if (!el.dataset)
            return;
        if (el.dataset.touched)
            mostrar(el, mensaje(el));
        el.form?.querySelectorAll('[data-after],[data-differs],[data-validar]').forEach(o => {
            if (o !== el && o.dataset.touched)
                mostrar(o, mensaje(o));
        });
    }
    function onSubmit(e) {
        const form = e.target;
        if (!(form instanceof HTMLFormElement) || form.hasAttribute('data-sin-validar'))
            return;
        const invalid = validarForm(form);
        if (!invalid)
            return;
        e.preventDefault();
        e.stopImmediatePropagation();
        invalid.scrollIntoView({ block: 'center', behavior: 'smooth' });
        try {
            invalid.focus({ preventScroll: true });
        }
        catch { }
        UI.toast('Revise los campos marcados en rojo.', 'warning');
    }
    function scan() {
        document.querySelectorAll('form:not([data-fv])').forEach(form => {
            form.dataset.fv = '1';
            form.noValidate = true;
            form.querySelectorAll('input,textarea').forEach(el => {
                if (el.type === 'date') {
                    if (!el.min)
                        el.min = fechaHaceAnios(10);
                    if (!el.max) {
                        const d = new Date();
                        d.setFullYear(d.getFullYear() + 10);
                        el.max = toISO(d);
                    }
                }
                else if (['text', 'email', 'tel', 'password'].includes(el.type) && el.maxLength < 0)
                    el.maxLength = 80;
                else if (el.tagName === 'TEXTAREA' && el.maxLength < 0)
                    el.maxLength = 300;
                const r = reglaDe(el);
                if (r === REGLAS.dni || r === REGLAS.celular || r === REGLAS.operacion)
                    el.inputMode = 'numeric';
                if (el.type !== 'password')
                    el.autocomplete = 'off';
            });
        });
        document.querySelectorAll('input[type=password]:not([data-ojo])').forEach(el => {
            el.dataset.ojo = '1';
            if (el.closest('#login-form') || el.closest('.pw-wrap'))
                return;
            const caja = document.createElement('div');
            caja.className = 'pw-wrap';
            el.parentNode.insertBefore(caja, el);
            caja.appendChild(el);
            el.classList.add('con-ojo');
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'pw-toggle';
            b.tabIndex = -1;
            b.setAttribute('aria-label', 'Mostrar contraseña');
            b.setAttribute('aria-pressed', 'false');
            b.title = 'Mostrar contraseña';
            b.innerHTML = '<i class="fa-solid fa-eye"></i>';
            b.addEventListener('mousedown', e => e.preventDefault());
            b.addEventListener('click', () => {
                const ver = el.type === 'password';
                el.type = ver ? 'text' : 'password';
                b.setAttribute('aria-pressed', String(ver));
                b.setAttribute('aria-label', ver ? 'Ocultar contraseña' : 'Mostrar contraseña');
                b.title = b.getAttribute('aria-label');
                b.firstElementChild.className = 'fa-solid ' + (ver ? 'fa-eye-slash' : 'fa-eye');
            });
            caja.appendChild(b);
        });
        document.querySelectorAll('input[type=search]:not([data-fv]),.est-picker-input:not([data-fv])').forEach(el => {
            el.dataset.fv = '1';
            el.maxLength = 40;
            el.autocomplete = 'off';
            el.spellcheck = false;
        });
    }
    function instalar() {
        if (document.getElementById('login-form'))
            return;
        document.addEventListener('input', onInput, true);
        document.addEventListener('keydown', onKeydown, true);
        document.addEventListener('focusout', onFocusOut, true);
        document.addEventListener('change', onChange, true);
        document.addEventListener('submit', onSubmit, true);
    }
    return { instalar, scan, mensaje, validarForm, mostrar, REGLAS, validadores: VALIDADORES, esFecha };
})();
export { Forms };
