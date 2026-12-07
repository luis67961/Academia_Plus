import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHttpClient } from '../../main/resources/static/PLUSTWENTY/js/services/api.js';
import { createAuthService } from '../../main/resources/static/PLUSTWENTY/js/services/auth.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../main/resources/static/PLUSTWENTY');
const createAuth = options => {
    const sessionStore = { user: null };
    const client = createHttpClient(options);
    return { service: createAuthService({ client, sessionStore, locationRef: { replace() { } } }), sessionStore };
};
test('el login espera la respuesta sin bloquear', async () => {
    let resolveRequest;
    let calls = 0;
    const { service } = createAuth({
        fetchImpl: (url, options) => {
            calls++;
            assert.equal(url, '/api/auth/login');
            assert.equal(JSON.parse(options.body).username, 'alumno@example.com');
            return new Promise(resolve => { resolveRequest = resolve; });
        }
    });
    assert.equal(calls, 0);
    let completed = false;
    const pending = service.login('alumno@example.com', 'clave').then(result => {
        completed = true;
        return result;
    });
    assert.equal(completed, false);
    resolveRequest({ ok: true, status: 200, json: async () => ({ ok: true, user: { rol: 'user', activo: true } }) });
    assert.equal((await pending).ok, true);
    assert.equal(service.current().rol, 'user');
});
test('la espera termina al alcanzar el tiempo límite', async () => {
    let expire;
    let cleared = false;
    const { service } = createAuth({
        fetchImpl: (url, options) => new Promise((resolve, reject) => {
            options.signal.addEventListener('abort', () => reject(Object.assign(new Error(), { name: 'AbortError' })));
        }),
        setTimer(fn, milliseconds) {
            assert.equal(milliseconds, 20000);
            expire = fn;
            return 1;
        },
        clearTimer() {
            cleared = true;
        }
    });
    const pending = service.login('alumno@example.com', 'clave');
    expire();
    const result = await pending;
    assert.equal(result.ok, false);
    assert.match(result.error, /tardando demasiado/);
    assert.equal(cleared, true);
});
test('un fallo de red se presenta como error de acceso', async () => {
    const { service } = createAuth({ fetchImpl: async () => { throw new Error('sin conexión'); } });
    const result = await service.login('alumno@example.com', 'clave');
    assert.equal(result.ok, false);
    assert.match(result.error, /No se pudo conectar/);
});
test('cada página utiliza un único punto de entrada ES module', () => {
    const expected = {
        'index.html': 'js/pages/login.js',
        'admin.html': 'js/pages/admin.js',
        'usuario.html': 'js/pages/user.js'
    };
    for (const [file, source] of Object.entries(expected)) {
        const html = fs.readFileSync(path.join(root, file), 'utf8');
        assert.match(html, new RegExp(`<script type="module" src="${source.replace('.', '\\.')}\\?v=modules2"></script>`));
    }
});
