// Reconstrucción de la ruta original de la API en Vercel.
// vercel.json reescribe /api/(.*) → /api?__ruta=$1 (fuera de Next.js, api/[...path] solo captura un segmento).

function decodificar(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/**
 * Convierte «/api?__ruta=clientes/5&x=1» en «/api/clientes/5?x=1».
 * Si la URL no trae __ruta, la deja igual. Descarta segmentos «.» y «..».
 */
export function restaurarRuta(url: string | undefined): string {
  if (!url) return '/';
  const i = url.indexOf('?');
  if (i < 0) return url;
  const params = new URLSearchParams(url.slice(i + 1));
  if (!params.has('__ruta')) return url;
  const ruta = (params.get('__ruta') ?? '')
    .split('/')
    .filter((s) => s !== '' && s !== '.' && s !== '..')
    .map((s) => encodeURIComponent(decodificar(s)))
    .join('/');
  params.delete('__ruta');
  const base = '/api';
  const resto = params.toString();
  return `${base}${ruta ? `/${ruta}` : ''}${resto ? `?${resto}` : ''}`;
}
