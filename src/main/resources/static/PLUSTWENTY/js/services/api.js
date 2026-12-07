export class ApiError extends Error {
    constructor(message, status = 0) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
    }
}
const connectionMessage = error => error?.name === 'AbortError'
    ? 'El servidor está tardando demasiado. Espera un momento e intenta nuevamente.'
    : 'No se pudo conectar con el servidor. Revisa tu conexión e intenta nuevamente.';
export const createHttpClient = ({ fetchImpl = globalThis.fetch, setTimer = globalThis.setTimeout, clearTimer = globalThis.clearTimeout, timeout = 20000 } = {}) => {
    const request = async (method, url, body) => {
        const controller = new AbortController();
        const timer = setTimer(() => controller.abort(), timeout);
        try {
            const response = await fetchImpl(url, {
                method,
                credentials: 'same-origin',
                signal: controller.signal,
                headers: {
                    Accept: 'application/json',
                    ...(body === undefined ? {} : { 'Content-Type': 'application/json' })
                },
                body: body === undefined ? undefined : JSON.stringify(body)
            });
            const data = await response.json().catch(() => null);
            return { status: response.status, ok: response.ok, data };
        }
        catch (error) {
            throw new ApiError(connectionMessage(error), 0);
        }
        finally {
            clearTimer(timer);
        }
    };
    const must = async (method, url, body, fallback) => {
        const response = await request(method, url, body);
        if (!response.ok) {
            throw new ApiError(response.data?.message || response.data?.error || fallback || 'No se pudo completar la operación.', response.status);
        }
        return response.data;
    };
    return Object.freeze({ request, must });
};
export const http = createHttpClient();
globalThis.addEventListener?.('pageshow', event => {
    if (event.persisted)
        globalThis.location?.reload();
});
