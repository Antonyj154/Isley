// Cliente HTTP: envía siempre la cabecera CSRF X-Isley: 1 y la cookie de sesión.

export class ErrorApi extends Error {
  constructor(
    public estado: number,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

let alNoAutorizado: (() => void) | null = null;
export function definirAlNoAutorizado(fn: () => void) {
  alNoAutorizado = fn;
}

async function pedir<T>(metodo: string, url: string, cuerpo?: unknown): Promise<T> {
  const r = await fetch(url, {
    method: metodo,
    credentials: 'same-origin',
    headers: {
      'X-Isley': '1',
      Accept: 'application/json',
      ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
  });
  let datos: unknown = null;
  const tipo = r.headers.get('content-type') ?? '';
  if (tipo.includes('application/json')) datos = await r.json();
  if (!r.ok) {
    if (r.status === 401 && !url.startsWith('/api/auth/login')) alNoAutorizado?.();
    const msg = (datos as { error?: string } | null)?.error ?? `Error ${r.status}`;
    throw new ErrorApi(r.status, msg);
  }
  return datos as T;
}

export const api = {
  get: <T>(url: string) => pedir<T>('GET', url),
  post: <T>(url: string, cuerpo?: unknown) => pedir<T>('POST', url, cuerpo ?? {}),
  patch: <T>(url: string, cuerpo: unknown) => pedir<T>('PATCH', url, cuerpo),
  del: <T>(url: string) => pedir<T>('DELETE', url),
};
