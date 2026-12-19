// Estado global: sesión, «versión» de los datos (para recargar tras cada cambio) y pila de paneles.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from './api';
import type { Usuario } from '../shared/tipos';
import { hoyLocal } from '../shared/reglas';

// ---------- Sesión ----------
interface Sesion {
  usuario: Usuario | null;
  hoy: string;
  cargando: boolean;
  entrar: (u: Usuario, hoy?: string) => void;
  salir: () => Promise<void>;
}
const CtxSesion = createContext<Sesion | null>(null);

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [hoy, setHoy] = useState(hoyLocal());
  const [cargando, setCargando] = useState(true);
  useEffect(() => {
    api
      .get<{ usuario: Usuario; hoy: string }>('/api/auth/yo')
      .then((r) => {
        setUsuario(r.usuario);
        setHoy(r.hoy);
      })
      .catch(() => setUsuario(null))
      .finally(() => setCargando(false));
  }, []);
  const entrar = useCallback((u: Usuario, h?: string) => {
    setUsuario(u);
    if (h) setHoy(h);
    else api.get<{ hoy: string }>('/api/meta').then((r) => setHoy(r.hoy)).catch(() => {});
  }, []);
  const salir = useCallback(async () => {
    await api.post('/api/auth/logout').catch(() => {});
    setUsuario(null);
  }, []);
  return <CtxSesion.Provider value={{ usuario, hoy, cargando, entrar, salir }}>{children}</CtxSesion.Provider>;
}

export function useSesion(): Sesion {
  const c = useContext(CtxSesion);
  if (!c) throw new Error('Falta ProveedorSesion');
  return c;
}

// ---------- Versión de datos ----------
const CtxVersion = createContext<{ version: number; refrescar: () => void }>({ version: 0, refrescar: () => {} });

export function ProveedorDatos({ children }: { children: ReactNode }) {
  const [version, setVersion] = useState(0);
  const refrescar = useCallback(() => setVersion((v) => v + 1), []);
  return <CtxVersion.Provider value={{ version, refrescar }}>{children}</CtxVersion.Provider>;
}

export function useRefrescar() {
  return useContext(CtxVersion).refrescar;
}

/** Carga una URL de la API y la vuelve a cargar cada vez que cambian los datos. */
export function useDatos<T>(url: string | null): { datos: T | null; error: string | null; cargando: boolean } {
  const { version } = useContext(CtxVersion);
  const [estado, setEstado] = useState<{ url: string | null; datos: T | null; error: string | null; cargando: boolean }>({
    url,
    datos: null,
    error: null,
    cargando: !!url,
  });
  const ultima = useRef(0);
  useEffect(() => {
    if (!url) {
      setEstado({ url, datos: null, error: null, cargando: false });
      return;
    }
    const n = ++ultima.current;
    setEstado((e) => ({ ...e, cargando: true, ...(e.url !== url ? { url, datos: null } : {}) }));
    api
      .get<T>(url)
      .then((d) => n === ultima.current && setEstado({ url, datos: d, error: null, cargando: false }))
      .catch((e: Error) => n === ultima.current && setEstado((s) => ({ ...s, error: e.message, cargando: false })));
  }, [url, version]);
  return { datos: estado.url === url ? estado.datos : null, error: estado.error, cargando: estado.cargando };
}

// ---------- Paneles ----------
export type TipoPanel = 'cliente' | 'cuenta' | 'pago';
export interface EntradaPanel {
  tipo: TipoPanel;
  id: number;
  /** Ids de la lista desde la que se abrió (para ∧ ∨). */
  lista?: number[];
}

interface Paneles {
  pila: EntradaPanel[];
  /** Desde una grilla: reemplaza la pila. Desde un panel: apila encima. */
  abrir: (e: EntradaPanel, apilar?: boolean) => void;
  cerrar: () => void;
  cerrarTodo: () => void;
  mover: (dir: -1 | 1) => void;
}
const CtxPaneles = createContext<Paneles | null>(null);

export function ProveedorPaneles({ children }: { children: ReactNode }) {
  const [pila, setPila] = useState<EntradaPanel[]>(() => {
    const p = new URLSearchParams(window.location.search).get('registro');
    const m = p ? /^(cliente|cuenta|pago)-(\d+)$/.exec(p) : null;
    return m ? [{ tipo: m[1] as TipoPanel, id: Number(m[2]) }] : [];
  });
  // Sincroniza el registro abierto con la URL (para «copiar enlace»).
  useEffect(() => {
    const url = new URL(window.location.href);
    const tope = pila[pila.length - 1];
    if (tope) url.searchParams.set('registro', `${tope.tipo}-${tope.id}`);
    else url.searchParams.delete('registro');
    window.history.replaceState(window.history.state, '', url.toString());
  }, [pila]);
  const abrir = useCallback((e: EntradaPanel, apilar = false) => {
    setPila((p) => (apilar ? [...p, e] : [e]));
  }, []);
  const cerrar = useCallback(() => setPila((p) => p.slice(0, -1)), []);
  const cerrarTodo = useCallback(() => setPila([]), []);
  const mover = useCallback((dir: -1 | 1) => {
    setPila((p) => {
      const tope = p[p.length - 1];
      if (!tope?.lista) return p;
      const i = tope.lista.indexOf(tope.id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= tope.lista.length) return p;
      return [...p.slice(0, -1), { ...tope, id: tope.lista[j] }];
    });
  }, []);
  return <CtxPaneles.Provider value={{ pila, abrir, cerrar, cerrarTodo, mover }}>{children}</CtxPaneles.Provider>;
}

export function usePaneles(): Paneles {
  const c = useContext(CtxPaneles);
  if (!c) throw new Error('Falta ProveedorPaneles');
  return c;
}

// ---------- Preferencias guardadas en el navegador ----------
export function usePreferencia<T>(clave: string, inicial: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => {
    try {
      const s = localStorage.getItem(`isley:${clave}`);
      return s ? (JSON.parse(s) as T) : inicial;
    } catch {
      return inicial;
    }
  });
  const guardar = useCallback(
    (n: T) => {
      setV(n);
      try {
        localStorage.setItem(`isley:${clave}`, JSON.stringify(n));
      } catch {
        /* sin almacenamiento */
      }
    },
    [clave],
  );
  return [v, guardar];
}
