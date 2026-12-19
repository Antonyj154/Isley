// Piezas pequeñas de interfaz con el aspecto de Airtable.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ThumbsUp, X } from 'lucide-react';
import { COLOR_VINCULO, colorDe } from '../../shared/opciones';
import { dineroSinSimbolo } from '../../shared/formato';

/** Píldora de color de una opción (Moneda, 📒Cuaderno, Estado…). */
export function Pildora({ valor, grande, estilo }: { valor: string | null | undefined; grande?: boolean; estilo?: CSSProperties }) {
  if (!valor) return null;
  const c = colorDe(valor);
  return (
    <span
      className={`pildora${grande ? ' pildora-grande' : ''}`}
      style={{ background: c?.fondo ?? '#E5E9F0', color: c?.texto ?? '#1D1F25', ...estilo }}
      title={valor}
    >
      {valor}
    </span>
  );
}

/** Píldora de registro vinculado (azul grisáceo pálido). */
export function Vinculo({ texto, sinNombre = 'Registro sin nombre' }: { texto: string | null | undefined; sinNombre?: string }) {
  const vacio = !texto || texto.trim() === '';
  return (
    <span className={`vinculo${vacio ? ' vinculo-vacio' : ''}`} style={{ background: COLOR_VINCULO.fondo }} title={texto ?? ''}>
      {vacio ? sinNombre : texto}
    </span>
  );
}

/** Casilla «Pagado»: pulgar arriba verde cuando está marcada. */
export function Pulgar({ marcado, alCambiar, grande }: { marcado: boolean; alCambiar?: (v: boolean) => void; grande?: boolean }) {
  const editable = !!alCambiar;
  return (
    <button
      type="button"
      className={`pulgar${grande ? ' pulgar-grande' : ''}${marcado ? ' marcado' : ''}${editable ? ' editable' : ''}`}
      aria-pressed={marcado}
      aria-label={marcado ? 'Pagado' : 'Sin pagar'}
      disabled={!editable}
      onClick={(e) => {
        e.stopPropagation();
        alCambiar?.(!marcado);
      }}
    >
      {marcado ? <ThumbsUp size={grande ? 20 : 14} fill="#048A0E" color="#048A0E" strokeWidth={1.5} /> : null}
    </button>
  );
}

/** Valor de KPI: «$» pequeño + número grande. */
export function ValorKpi({ valor, tamano = 40 }: { valor: number; tamano?: number }) {
  return (
    <span className="valor-kpi" style={{ fontSize: tamano }}>
      <span className="valor-kpi-signo" style={{ fontSize: Math.round(tamano * 0.55) }}>
        $
      </span>
      {dineroSinSimbolo(valor)}
    </span>
  );
}

/** Cierra al hacer clic fuera o al pulsar Escape. */
export function useClicFuera(ref: React.RefObject<HTMLElement | null>, abierto: boolean, cerrar: () => void, extra?: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!abierto) return;
    const alClic = (e: MouseEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || extra?.current?.contains(t)) return;
      cerrar();
    };
    const alTecla = (e: KeyboardEvent) => e.key === 'Escape' && cerrar();
    document.addEventListener('mousedown', alClic);
    document.addEventListener('keydown', alTecla);
    return () => {
      document.removeEventListener('mousedown', alClic);
      document.removeEventListener('keydown', alTecla);
    };
  }, [ref, extra, abierto, cerrar]);
}

/**
 * Menú flotante anclado a un elemento (se pinta en un portal para que no lo recorten
 * los contenedores con scroll).
 */
export function Flotante({
  ancla,
  abierto,
  cerrar,
  children,
  alinear = 'izquierda',
  ancho,
  clase = '',
  separacion = 4,
}: {
  ancla: React.RefObject<HTMLElement | null>;
  abierto: boolean;
  cerrar: () => void;
  children: ReactNode;
  alinear?: 'izquierda' | 'derecha';
  ancho?: number | 'ancla';
  clase?: string;
  separacion?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<CSSProperties>({ opacity: 0, top: 0, left: -9999 });
  useClicFuera(ref, abierto, cerrar, ancla);
  useLayoutEffect(() => {
    if (!abierto || !ancla.current) return;
    const calcular = () => {
      const r = ancla.current!.getBoundingClientRect();
      const w = ancho === 'ancla' ? r.width : ancho;
      const alto = ref.current?.offsetHeight ?? 0;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let top = r.bottom + separacion;
      if (top + alto > vh - 8 && r.top - alto - separacion > 8) top = r.top - alto - separacion;
      let left = alinear === 'derecha' ? r.right - (w ?? ref.current?.offsetWidth ?? 0) : r.left;
      const anchoReal = w ?? ref.current?.offsetWidth ?? 0;
      left = Math.max(8, Math.min(left, vw - anchoReal - 8));
      setPos({ top, left, width: w, opacity: 1 });
    };
    calcular();
    window.addEventListener('resize', calcular);
    window.addEventListener('scroll', calcular, true);
    return () => {
      window.removeEventListener('resize', calcular);
      window.removeEventListener('scroll', calcular, true);
    };
  }, [abierto, ancla, ancho, alinear, separacion]);
  if (!abierto) return null;
  return createPortal(
    <div ref={ref} className={`flotante ${clase}`} style={pos} onMouseDown={(e) => e.stopPropagation()}>
      {children}
    </div>,
    document.body,
  );
}

/** Modal centrado con fondo oscuro translúcido. */
export function Modal({
  abierto,
  cerrar,
  children,
  pie,
  ancho = 816,
  clase = '',
}: {
  abierto: boolean;
  cerrar: () => void;
  children: ReactNode;
  pie?: ReactNode;
  ancho?: number;
  clase?: string;
}) {
  useEffect(() => {
    if (!abierto) return;
    const t = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('.flotante')) cerrar();
    };
    document.addEventListener('keydown', t);
    return () => document.removeEventListener('keydown', t);
  }, [abierto, cerrar]);
  if (!abierto) return null;
  return createPortal(
    <div className="modal-fondo" onMouseDown={(e) => e.target === e.currentTarget && cerrar()}>
      <div className={`modal ${clase}`} style={{ width: ancho }} role="dialog" aria-modal="true">
        <div className="modal-barra">
          <button type="button" className="icono-boton" onClick={cerrar} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>
        <div className="modal-cuerpo">{children}</div>
        {pie && <div className="modal-pie">{pie}</div>}
      </div>
    </div>,
    document.body,
  );
}

/** Confirmación antes de borrar. */
export function Confirmar({
  abierto,
  titulo,
  texto,
  boton,
  alConfirmar,
  cerrar,
}: {
  abierto: boolean;
  titulo: string;
  texto: string;
  boton: string;
  alConfirmar: () => void | Promise<void>;
  cerrar: () => void;
}) {
  const [ocupado, setOcupado] = useState(false);
  return (
    <Modal
      abierto={abierto}
      cerrar={cerrar}
      ancho={440}
      clase="modal-confirmar"
      pie={
        <>
          <span />
          <div className="pie-acciones">
            <button type="button" className="boton-texto" onClick={cerrar}>
              Cancelar
            </button>
            <button
              type="button"
              className="boton-rojo"
              disabled={ocupado}
              onClick={async () => {
                setOcupado(true);
                try {
                  await alConfirmar();
                } finally {
                  setOcupado(false);
                }
              }}
            >
              {boton}
            </button>
          </div>
        </>
      }
    >
      <h2 className="confirmar-titulo">{titulo}</h2>
      <p className="confirmar-texto">{texto}</p>
    </Modal>
  );
}

/** Aviso breve abajo (errores al guardar). */
export function useAviso(): [ReactNode, (msg: string) => void] {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 5000);
    return () => clearTimeout(t);
  }, [msg]);
  const nodo = msg ? createPortal(<div className="aviso">{msg}</div>, document.body) : null;
  return [nodo, setMsg];
}
