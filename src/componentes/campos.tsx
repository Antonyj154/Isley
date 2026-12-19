// Campos editables: desplegable con píldoras, fecha m/d/aaaa con calendario, dinero y selector de cliente.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { Flotante, Pildora } from './ui';
import { colorDe } from '../../shared/opciones';
import { DIAS_CORTOS, MESES, dinero, fechaMDA, leerFechaMDA } from '../../shared/formato';
import { useDatos, useSesion } from '../contexto';
import type { ClienteFila } from '../../shared/tipos';

// ---------- Desplegable ----------
export function Desplegable({
  valor,
  opciones,
  alCambiar,
  variante = 'caja',
  marcador = 'Buscar una opción',
  deshabilitado,
  id,
}: {
  valor: string | null;
  opciones: readonly string[];
  alCambiar: (v: string) => void;
  variante?: 'caja' | 'barra';
  marcador?: string;
  deshabilitado?: boolean;
  id?: string;
}) {
  const ancla = useRef<HTMLButtonElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [busca, setBusca] = useState('');
  const filtradas = opciones.filter((o) => o.toLowerCase().includes(busca.trim().toLowerCase()));
  const c = colorDe(valor);
  return (
    <>
      <button
        id={id}
        ref={ancla}
        type="button"
        disabled={deshabilitado}
        className={`desplegable desplegable-${variante}${abierto ? ' enfocado' : ''}`}
        style={variante === 'barra' && c ? { background: c.fondo, color: c.texto, borderColor: c.fondo } : undefined}
        onClick={() => {
          setBusca('');
          setAbierto((a) => !a);
        }}
      >
        <span className="desplegable-valor">{variante === 'barra' ? valor : <Pildora valor={valor} />}</span>
        <ChevronDown size={16} className="desplegable-flecha" />
      </button>
      <Flotante ancla={ancla} abierto={abierto} cerrar={() => setAbierto(false)} ancho="ancla" clase="menu-opciones">
        <input
          autoFocus
          className="menu-busca"
          placeholder={marcador}
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && filtradas[0]) {
              alCambiar(filtradas[0]);
              setAbierto(false);
            }
          }}
        />
        <div className="menu-lista">
          {filtradas.map((o) => (
            <button
              type="button"
              key={o}
              className={`menu-opcion${o === valor ? ' activa' : ''}`}
              onClick={() => {
                setAbierto(false);
                if (o !== valor) alCambiar(o);
              }}
            >
              <Pildora valor={o} />
            </button>
          ))}
          {!filtradas.length && <div className="menu-vacio">Sin resultados</div>}
        </div>
      </Flotante>
    </>
  );
}

// ---------- Calendario pequeño ----------
function isoDe(a: number, m: number, d: number) {
  return `${a}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function MiniCalendario({ valor, alElegir }: { valor: string | null; alElegir: (iso: string) => void }) {
  const { hoy } = useSesion();
  const base = valor ?? hoy;
  const [mes, setMes] = useState(() => ({ a: Number(base.slice(0, 4)), m: Number(base.slice(5, 7)) - 1 }));
  const primero = new Date(Date.UTC(mes.a, mes.m, 1)).getUTCDay();
  const diasMes = new Date(Date.UTC(mes.a, mes.m + 1, 0)).getUTCDate();
  const celdas: (number | null)[] = [...Array(primero).fill(null), ...Array.from({ length: diasMes }, (_, i) => i + 1)];
  while (celdas.length % 7) celdas.push(null);
  const mover = (d: number) => setMes(({ a, m }) => ({ a: m + d < 0 ? a - 1 : m + d > 11 ? a + 1 : a, m: (m + d + 12) % 12 }));
  return (
    <div className="minical">
      <div className="minical-cab">
        <button type="button" className="icono-boton" onClick={() => mover(-1)} aria-label="Mes anterior">
          <ChevronLeft size={16} />
        </button>
        <span>
          {MESES[mes.m]} {mes.a}
        </span>
        <button type="button" className="icono-boton" onClick={() => mover(1)} aria-label="Mes siguiente">
          <ChevronRight size={16} />
        </button>
      </div>
      <div className="minical-grilla">
        {DIAS_CORTOS.map((d) => (
          <span key={d} className="minical-dia-semana">
            {d.slice(0, 2)}
          </span>
        ))}
        {celdas.map((d, i) =>
          d === null ? (
            <span key={i} />
          ) : (
            <button
              type="button"
              key={i}
              className={`minical-dia${isoDe(mes.a, mes.m, d) === valor ? ' elegido' : ''}${isoDe(mes.a, mes.m, d) === hoy ? ' hoy' : ''}`}
              onClick={() => alElegir(isoDe(mes.a, mes.m, d))}
            >
              {d}
            </button>
          ),
        )}
      </div>
      <div className="minical-pie">
        <button type="button" className="boton-texto" onClick={() => alElegir(hoy)}>
          Hoy
        </button>
      </div>
    </div>
  );
}

// ---------- Fecha ----------
export function CampoFecha({
  valor,
  alCambiar,
  grande,
  marcador = 'mm/dd/yyyy',
  id,
  ancho,
}: {
  valor: string | null;
  alCambiar: (iso: string | null) => void;
  grande?: boolean;
  marcador?: string;
  id?: string;
  ancho?: number | string;
}) {
  const [texto, setTexto] = useState(fechaMDA(valor));
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => setTexto(fechaMDA(valor)), [valor]);
  const confirmar = () => {
    if (texto.trim() === '') {
      if (valor !== null) alCambiar(null);
      return;
    }
    const iso = leerFechaMDA(texto);
    if (iso && iso !== valor) alCambiar(iso);
    else setTexto(fechaMDA(valor));
  };
  return (
    <>
      <div ref={caja} className={`campo-fecha${grande ? ' grande' : ''}${abierto ? ' enfocado' : ''}`} style={{ width: ancho }}>
        <input
          id={id}
          value={texto}
          placeholder={marcador}
          inputMode="numeric"
          onChange={(e) => setTexto(e.target.value)}
          onBlur={confirmar}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        <button type="button" className="campo-fecha-boton" aria-label="Abrir calendario" onClick={() => setAbierto((a) => !a)}>
          <ChevronDown size={16} />
        </button>
      </div>
      <Flotante ancla={caja} abierto={abierto} cerrar={() => setAbierto(false)} clase="menu-calendario">
        <MiniCalendario
          valor={valor}
          alElegir={(iso) => {
            setAbierto(false);
            setTexto(fechaMDA(iso));
            if (iso !== valor) alCambiar(iso);
          }}
        />
      </Flotante>
    </>
  );
}

// ---------- Dinero ----------
export function leerMonto(texto: string): number | null {
  const limpio = texto.replace(/[$,\s]/g, '');
  if (limpio === '') return null;
  const n = Number(limpio);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function CampoDinero({
  valor,
  alCambiar,
  grande,
  id,
}: {
  valor: number | null;
  alCambiar: (n: number | null) => void;
  grande?: boolean;
  id?: string;
}) {
  const [enfocado, setEnfocado] = useState(false);
  const [texto, setTexto] = useState('');
  return (
    <input
      id={id}
      className={`campo-texto campo-dinero${grande ? ' grande' : ''}`}
      inputMode="decimal"
      value={enfocado ? texto : valor == null ? '' : dinero(valor)}
      onFocus={() => {
        setEnfocado(true);
        setTexto(valor == null ? '' : String(valor));
      }}
      onChange={(e) => setTexto(e.target.value)}
      onBlur={() => {
        setEnfocado(false);
        const n = leerMonto(texto);
        if (n !== valor && !(n === null && texto.trim() !== '')) alCambiar(n);
      }}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  );
}

// ---------- Selector de cliente ----------
export function SelectorCliente({
  alElegir,
  texto = 'Añadir cliente',
  id,
}: {
  alElegir: (c: { id: number; nombre: string }) => void;
  texto?: string;
  id?: string;
}) {
  const ancla = useRef<HTMLButtonElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [busca, setBusca] = useState('');
  const { datos } = useDatos<ClienteFila[]>(abierto ? '/api/clientes' : null);
  const lista = useMemo(() => {
    const t = busca.trim().toLowerCase();
    return (datos ?? [])
      .filter((c) => !t || c.nombre.toLowerCase().includes(t))
      .sort((a, b) => {
        const va = a.nombre.trim() === '' ? 0 : 1;
        const vb = b.nombre.trim() === '' ? 0 : 1;
        return va - vb || a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }) || a.id - b.id;
      });
  }, [datos, busca]);
  return (
    <>
      <button id={id} ref={ancla} type="button" className="boton-borde boton-anadir" onClick={() => setAbierto((a) => !a)}>
        <Plus size={14} /> {texto}
      </button>
      <Flotante ancla={ancla} abierto={abierto} cerrar={() => setAbierto(false)} ancho={442} clase="menu-clientes">
        <input
          autoFocus
          className="menu-busca"
          placeholder="Buscar"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <div className="menu-lista menu-lista-clientes">
          {!datos && <div className="menu-vacio">Cargando…</div>}
          {lista.map((c) => (
            <button
              type="button"
              key={c.id}
              className="menu-opcion menu-cliente"
              onClick={() => {
                setAbierto(false);
                alElegir({ id: c.id, nombre: c.nombre });
              }}
            >
              {c.nombre.trim() === '' ? <span className="texto-gris">Cliente sin nombre</span> : c.nombre}
            </button>
          ))}
          {datos && !lista.length && <div className="menu-vacio">Sin resultados</div>}
        </div>
      </Flotante>
    </>
  );
}
