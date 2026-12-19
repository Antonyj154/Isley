// Marco del panel lateral derecho: barra superior con ∧ ∨, imprimir, copiar enlace, ⤢ y ✕.
import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, Link2, Maximize2, Minimize2, Printer, X } from 'lucide-react';
import { usePaneles, type EntradaPanel } from '../contexto';

export function MarcoPanel({
  entrada,
  nivel,
  esTope,
  imprimible,
  tituloBarra,
  ancho,
  children,
  pie,
}: {
  entrada: EntradaPanel;
  nivel: number;
  esTope: boolean;
  imprimible?: boolean;
  tituloBarra?: ReactNode;
  ancho?: number;
  children: ReactNode;
  pie?: ReactNode;
}) {
  const { cerrar, mover } = usePaneles();
  const [expandido, setExpandido] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const i = entrada.lista ? entrada.lista.indexOf(entrada.id) : -1;
  const hayAnterior = i > 0;
  const haySiguiente = i >= 0 && i < (entrada.lista?.length ?? 0) - 1;

  useEffect(() => {
    if (!esTope) return;
    const t = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('.modal-fondo, .flotante')) cerrar();
    };
    document.addEventListener('keydown', t);
    return () => document.removeEventListener('keydown', t);
  }, [esTope, cerrar]);

  const copiar = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set('registro', `${entrada.tipo}-${entrada.id}`);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1500);
    } catch {
      window.prompt('Copia este enlace:', url.toString());
    }
  };

  const imprimir = () => {
    document.body.classList.add('imprimiendo-panel');
    const quitar = () => {
      document.body.classList.remove('imprimiendo-panel');
      window.removeEventListener('afterprint', quitar);
    };
    window.addEventListener('afterprint', quitar);
    setTimeout(() => {
      window.print();
      setTimeout(quitar, 500);
    }, 50);
  };

  return (
    <section
      className={`panel${esTope ? ' panel-tope' : ''}${expandido ? ' expandido' : ''}`}
      style={{ right: esTope ? 0 : 24 * nivel, zIndex: 40 + nivel, width: expandido ? undefined : ancho }}
      aria-label="Detalle del registro"
    >
      <div className="panel-barra">
        <div className="panel-barra-izq">
          {entrada.lista && (
            <>
              <button type="button" className="icono-boton" disabled={!hayAnterior} onClick={() => mover(-1)} aria-label="Registro anterior">
                <ChevronUp size={16} />
              </button>
              <button type="button" className="icono-boton" disabled={!haySiguiente} onClick={() => mover(1)} aria-label="Registro siguiente">
                <ChevronDown size={16} />
              </button>
            </>
          )}
          {tituloBarra && <span className="panel-barra-titulo">{tituloBarra}</span>}
        </div>
        <div className="panel-barra-der">
          {imprimible && (
            <button type="button" className="icono-boton" onClick={imprimir} aria-label="Exportar a PDF" title="Exportar a PDF">
              <Printer size={16} />
            </button>
          )}
          <button type="button" className="icono-boton" onClick={copiar} aria-label="Copiar enlace" title={copiado ? 'Enlace copiado' : 'Copiar enlace'}>
            <Link2 size={16} />
          </button>
          {copiado && <span className="panel-copiado">Copiado</span>}
          <button
            type="button"
            className="icono-boton solo-escritorio"
            onClick={() => setExpandido((x) => !x)}
            aria-label={expandido ? 'Reducir' : 'Expandir'}
            title={expandido ? 'Reducir' : 'Expandir a pantalla completa'}
          >
            {expandido ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
          <button type="button" className="icono-boton" onClick={cerrar} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>
      </div>
      <div className="panel-cuerpo">{children}</div>
      {pie}
    </section>
  );
}

export function CargandoPanel({ error }: { error?: string | null }) {
  return <div className="panel-cargando">{error ? `No se pudo cargar: ${error}` : 'Cargando…'}</div>;
}
