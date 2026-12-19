// Grilla de solo lectura al estilo Airtable: filas con «Abrir ›» al pasar el mouse,
// grupos plegables, encabezado fijo al desplazar y renderizado por ventana (miles de filas).
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight } from 'lucide-react';

export interface Columna<T> {
  clave: string;
  titulo: string;
  /** Texto visible del encabezado si difiere del nombre del campo (p. ej. «Fecha…»). */
  tituloVisible?: string;
  ancho: number;
  celda: (f: T) => ReactNode;
  orden?: 'asc' | 'desc';
  alinear?: 'derecha';
}

export interface Grupo<T> {
  clave: string;
  etiqueta: ReactNode;
  valor: ReactNode;
  filas: T[];
}

export const ALTOS_FILA = { corta: 33, mediana: 56, alta: 88, extra: 128 } as const;
export type AlturaFila = keyof typeof ALTOS_FILA;

type Item<T> =
  | { tipo: 'cab'; alto: number; grupo?: string }
  | { tipo: 'grupo'; alto: number; g: Grupo<T>; abierto: boolean }
  | { tipo: 'fila'; alto: number; f: T; enGrupo: boolean }
  | { tipo: 'hueco'; alto: number };

const ALTO_CAB = 40;
const ALTO_GRUPO = 68;
const MARGEN = 20;

export function Grilla<T extends { id: number }>({
  columnas,
  filas,
  grupos,
  altura = 'corta',
  alAbrir,
  colorBorde,
  gruposCerrados,
  claveEstado,
  vacio,
}: {
  columnas: Columna<T>[];
  filas?: T[];
  grupos?: Grupo<T>[];
  altura?: AlturaFila;
  alAbrir: (f: T, lista: number[]) => void;
  colorBorde?: (f: T) => string | null;
  /** Grupos que empiezan plegados. */
  gruposCerrados?: string[];
  /** Si cambia, se reinicia el desplazamiento. */
  claveEstado?: string;
  vacio?: ReactNode;
}) {
  const altoFila = ALTOS_FILA[altura];
  const [cerrados, setCerrados] = useState<Set<string>>(() => new Set(gruposCerrados ?? []));
  const contenedor = useRef<HTMLDivElement>(null);
  const [scroll, setScroll] = useState({ top: 0, left: 0, alto: 800 });
  // Al imprimir se pintan todas las filas (sin ventana).
  const [imprimiendo, setImprimiendo] = useState(false);
  useEffect(() => {
    const antes = () => setImprimiendo(true);
    const despues = () => setImprimiendo(false);
    window.addEventListener('beforeprint', antes);
    window.addEventListener('afterprint', despues);
    return () => {
      window.removeEventListener('beforeprint', antes);
      window.removeEventListener('afterprint', despues);
    };
  }, []);

  useEffect(() => {
    setCerrados(new Set(gruposCerrados ?? []));
    contenedor.current?.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveEstado]);

  useLayoutEffect(() => {
    const el = contenedor.current;
    if (!el) return;
    const medir = () => setScroll((s) => ({ ...s, alto: el.clientHeight }));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const agrupada = !!grupos;
  const todas = useMemo(() => (grupos ? grupos.flatMap((g) => g.filas) : (filas ?? [])), [grupos, filas]);
  const ids = useMemo(() => todas.map((f) => f.id), [todas]);

  const items = useMemo<Item<T>[]>(() => {
    const r: Item<T>[] = [];
    if (!grupos) {
      r.push({ tipo: 'cab', alto: ALTO_CAB });
      for (const f of filas ?? []) r.push({ tipo: 'fila', alto: altoFila, f, enGrupo: false });
    } else {
      r.push({ tipo: 'hueco', alto: MARGEN });
      for (const g of grupos) {
        const abierto = !cerrados.has(g.clave);
        r.push({ tipo: 'grupo', alto: ALTO_GRUPO, g, abierto });
        if (abierto) {
          r.push({ tipo: 'cab', alto: ALTO_CAB + 4, grupo: g.clave });
          for (const f of g.filas) r.push({ tipo: 'fila', alto: altoFila, f, enGrupo: true });
          r.push({ tipo: 'hueco', alto: 16 });
        }
      }
    }
    r.push({ tipo: 'hueco', alto: 24 });
    return r;
  }, [grupos, filas, cerrados, altoFila]);

  const offsets = useMemo(() => {
    const o: number[] = [];
    let y = 0;
    for (const it of items) {
      o.push(y);
      y += it.alto;
    }
    o.push(y);
    return o;
  }, [items]);
  const total = offsets[offsets.length - 1];

  // Ventana visible (con margen).
  const desde = imprimiendo ? 0 : Math.max(0, buscar(offsets, scroll.top - 400));
  const hasta = imprimiendo ? items.length : Math.min(items.length, buscar(offsets, scroll.top + scroll.alto + 400) + 1);
  const primeraCab = items.findIndex((i) => i.tipo === 'cab');
  const mostrarCabFija = primeraCab >= 0 && scroll.top > offsets[primeraCab] + (agrupada ? 0 : 0) && (agrupada || scroll.top > 0);
  const anchoTotal = columnas.reduce((s, c) => s + c.ancho, 0);
  const sangria = agrupada ? 48 : 28;

  const cabecera = (fija: boolean) => (
    <div className={`grilla-cab${fija ? ' fija' : ''}`} style={{ paddingLeft: sangria, minWidth: anchoTotal + sangria, ['--sangria' as string]: sangria - 8 + 'px' }}>
      {columnas.map((c) => (
        <div key={c.clave} className={`grilla-cab-celda${c.alinear ? ' derecha' : ''}`} style={{ width: c.ancho }} title={c.titulo}>
          <span className="grilla-cab-texto">{c.tituloVisible ?? c.titulo}</span>
          {c.orden === 'desc' && <ArrowDown size={12} className="grilla-orden" />}
          {c.orden === 'asc' && <ArrowUp size={12} className="grilla-orden" />}
        </div>
      ))}
    </div>
  );

  return (
    <div className="grilla-envoltura">
      {mostrarCabFija && (
        <div className="grilla-cab-fija-caja" style={{ transform: `translateX(${-scroll.left}px)` }}>
          {cabecera(true)}
        </div>
      )}
      <div
        ref={contenedor}
        className="grilla-scroll"
        onScroll={(e) => {
          const el = e.currentTarget;
          setScroll({ top: el.scrollTop, left: el.scrollLeft, alto: el.clientHeight });
        }}
      >
        {!todas.length && vacio ? (
          <div className="grilla-vacia">{vacio}</div>
        ) : (
          <div style={{ height: total, position: 'relative', minWidth: anchoTotal + sangria + 40 }}>
            <div style={{ height: offsets[desde] }} />
            {items.slice(desde, hasta).map((it, k) => {
              const i = desde + k;
              if (it.tipo === 'hueco') return <div key={i} style={{ height: it.alto }} />;
              if (it.tipo === 'cab')
                return (
                  <div key={i} style={{ height: it.alto }} className={it.grupo ? 'grilla-cab-grupo' : ''}>
                    {cabecera(false)}
                  </div>
                );
              if (it.tipo === 'grupo')
                return (
                  <div key={i} className="grilla-grupo" style={{ height: it.alto }}>
                    <button
                      type="button"
                      className="grilla-grupo-boton"
                      aria-expanded={it.abierto}
                      onClick={() =>
                        setCerrados((s) => {
                          const n = new Set(s);
                          if (n.has(it.g.clave)) n.delete(it.g.clave);
                          else n.add(it.g.clave);
                          return n;
                        })
                      }
                    >
                      {it.abierto ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                    </button>
                    <div className="grilla-grupo-info">
                      <div className="grilla-grupo-etiqueta">{it.g.etiqueta}</div>
                      <div className="grilla-grupo-valor">
                        {it.g.valor}
                        <span className="grilla-grupo-conteo">{it.g.filas.length.toLocaleString('en-US')}</span>
                      </div>
                    </div>
                  </div>
                );
              const f = it.f;
              const color = colorBorde?.(f);
              return (
                <div
                  key={i}
                  className={`grilla-fila${it.enGrupo ? ' en-grupo' : ''}${altura !== 'corta' ? ' alta' : ''}`}
                  style={{ height: it.alto, paddingLeft: sangria, minWidth: anchoTotal + sangria, ['--sangria' as string]: sangria - 8 + 'px' }}
                  onClick={() => alAbrir(f, ids)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && alAbrir(f, ids)}
                >
                  {color && <span className="grilla-barra-color" style={{ background: color }} />}
                  {columnas.map((c, j) => (
                    <div
                      key={c.clave}
                      className={`grilla-celda${j === 0 ? ' primera' : ''}${c.alinear ? ' derecha' : ''}`}
                      style={{ width: c.ancho }}
                    >
                      <div className="grilla-celda-contenido">{c.celda(f)}</div>
                      {j === 0 && (
                        <span className="abrir-pildora">
                          Abrir <ChevronRight size={12} />
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function buscar(offsets: number[], y: number): number {
  let lo = 0,
    hi = offsets.length - 2;
  if (hi < 0) return 0;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (offsets[m] <= y) lo = m;
    else hi = m - 1;
  }
  return lo;
}
