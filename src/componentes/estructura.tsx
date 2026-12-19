// Estructura común: barra lateral verde, encabezado con migas, pestañas, pie y controles de página.
import { useRef, useState, type ReactNode } from 'react';
import { NavLink } from 'react-router';
import {
  BookOpen,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  Copy,
  KeyRound,
  LogOut,
  Menu as IconoMenu,
  MoreHorizontal,
  Printer,
  Search,
  TextQuote,
  X,
} from 'lucide-react';
import { useSesion, usePreferencia } from '../contexto';
import { Flotante } from './ui';
import { ALTOS_FILA, type AlturaFila } from './Grilla';
import { CambiarClave } from './CambiarClave';

export const PAGINAS = [
  { ruta: '/clientes', emoji: '👤', nombre: 'Clientes' },
  { ruta: '/cuentas', emoji: '💵', nombre: 'Cuentas' },
  { ruta: '/pagos-pendientes', emoji: '⌛', nombre: 'Pagos pendientes' },
  { ruta: '/tablero', emoji: '📊', nombre: 'Tablero' },
  { ruta: '/calendario', emoji: '📅', nombre: 'Calendario' },
];

export function BarraLateral({ contraida, alContraer }: { contraida: boolean; alContraer: (v: boolean) => void }) {
  const { usuario, salir } = useSesion();
  const [menuMovil, setMenuMovil] = useState(false);
  const [clave, setClave] = useState(false);
  const inicial = (usuario?.nombre || usuario?.usuario || '?').trim().charAt(0).toUpperCase();
  if (contraida)
    return (
      <button type="button" className="lateral-expandir" onClick={() => alContraer(false)} aria-label="Mostrar barra lateral">
        <ChevronsRight size={18} />
      </button>
    );
  return (
    <aside className={`lateral${menuMovil ? ' abierto-movil' : ''}`}>
      <div className="lateral-cab">
        <BookOpen size={20} className="lateral-logo" />
        <div className="lateral-titulo">
          El Cuaderno de{' '}
          <br />
          Isley <ChevronDown size={14} className="lateral-titulo-flecha" />
        </div>
        <button type="button" className="lateral-hamburguesa" onClick={() => setMenuMovil((m) => !m)} aria-label="Menú">
          {menuMovil ? <X size={22} /> : <IconoMenu size={22} />}
        </button>
      </div>
      <nav className="lateral-nav" onClick={() => setMenuMovil(false)}>
        {PAGINAS.map((p) => (
          <NavLink key={p.ruta} to={p.ruta} className={({ isActive }) => `lateral-enlace${isActive ? ' activo' : ''}`}>
            {p.emoji}
            {p.nombre}
          </NavLink>
        ))}
      </nav>
      <div className="lateral-pie">
        <span className="avatar" title={usuario?.usuario}>
          {inicial}
        </span>
        <button type="button" className="lateral-usuario" title="Cambiar clave" onClick={() => setClave(true)}>
          {usuario?.nombre || usuario?.usuario}
          <KeyRound size={12} />
        </button>
        <button type="button" className="lateral-salir" onClick={() => salir()} title="Cerrar sesión">
          <LogOut size={14} /> Cerrar sesión
        </button>
        <button type="button" className="lateral-contraer" onClick={() => alContraer(true)} aria-label="Contraer barra lateral">
          <ChevronsLeft size={18} />
        </button>
      </div>
      <CambiarClave abierto={clave} cerrar={() => setClave(false)} />
    </aside>
  );
}

export function Encabezado({ emoji, nombre, children }: { emoji: string; nombre: string; children?: ReactNode }) {
  return (
    <header className="encabezado">
      <div className="migas">
        <span className="migas-raiz">Interfaz</span>
        <span className="migas-sep">›</span>
        <span className="migas-pagina">
          {emoji}
          {nombre}
        </span>
      </div>
      <div className="encabezado-controles">{children}</div>
    </header>
  );
}

export function Pestanas<K extends string>({
  pestanas,
  activa,
  alCambiar,
  children,
}: {
  pestanas: { clave: K; texto: string }[];
  activa: K;
  alCambiar: (k: K) => void;
  children?: ReactNode;
}) {
  return (
    <div className="pestanas">
      <div className="pestanas-lista" role="tablist">
        {pestanas.map((p) => (
          <button
            key={p.clave}
            type="button"
            role="tab"
            aria-selected={p.clave === activa}
            className={`pestana${p.clave === activa ? ' activa' : ''}`}
            onClick={() => alCambiar(p.clave)}
          >
            {p.texto}
          </button>
        ))}
      </div>
      <div className="pestanas-controles">{children}</div>
    </div>
  );
}

export function Pie({ children }: { children: ReactNode }) {
  return <div className="pie-pagina">{children}</div>;
}

const NOMBRES_ALTURA: Record<AlturaFila, string> = { corta: 'Corta', mediana: 'Mediana', alta: 'Alta', extra: 'Extra alta' };

export function useAlturaFila(pagina: string) {
  return usePreferencia<AlturaFila>(`altura:${pagina}`, 'corta');
}

export function MenuAltura({ valor, alCambiar }: { valor: AlturaFila; alCambiar: (a: AlturaFila) => void }) {
  const ancla = useRef<HTMLButtonElement>(null);
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button ref={ancla} type="button" className="icono-boton" aria-label="Altura de fila" title="Altura de fila" onClick={() => setAbierto((a) => !a)}>
        <TextQuote size={16} />
      </button>
      <Flotante ancla={ancla} abierto={abierto} cerrar={() => setAbierto(false)} alinear="derecha" ancho={200} clase="menu">
        <div className="menu-titulo">Altura de fila</div>
        {(Object.keys(ALTOS_FILA) as AlturaFila[]).map((a) => (
          <button
            key={a}
            type="button"
            className={`menu-item${a === valor ? ' activo' : ''}`}
            onClick={() => {
              alCambiar(a);
              setAbierto(false);
            }}
          >
            {NOMBRES_ALTURA[a]}
            {a === valor && <span className="menu-check">✓</span>}
          </button>
        ))}
      </Flotante>
    </>
  );
}

export function Busqueda({
  valor,
  alCambiar,
  marcador,
}: {
  valor: string;
  alCambiar: (v: string) => void;
  marcador: string;
}) {
  const [abierta, setAbierta] = useState(valor !== '');
  if (!abierta)
    return (
      <button type="button" className="icono-boton" aria-label="Buscar" title="Buscar" onClick={() => setAbierta(true)}>
        <Search size={16} />
      </button>
    );
  return (
    <div className="busqueda">
      <Search size={14} className="busqueda-icono" />
      <input
        autoFocus
        value={valor}
        placeholder={marcador}
        onChange={(e) => alCambiar(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            alCambiar('');
            setAbierta(false);
          }
        }}
      />
      <button
        type="button"
        className="icono-boton pequeno"
        aria-label="Cerrar búsqueda"
        onClick={() => {
          alCambiar('');
          setAbierta(false);
        }}
      >
        <X size={14} />
      </button>
    </div>
  );
}

export function imprimirPagina() {
  window.print();
}

/** Menú ⋯ con «Imprimir esta página» y «Imprimir todos los pagos» (deshabilitado). */
export function MenuImprimir({ conTodos = true, conBorde = false }: { conTodos?: boolean; conBorde?: boolean }) {
  const ancla = useRef<HTMLButtonElement>(null);
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button
        ref={ancla}
        type="button"
        className={`icono-boton${conBorde ? ' con-borde' : ''}${abierto ? ' activo' : ''}`}
        aria-label="Más opciones"
        onClick={() => setAbierto((a) => !a)}
      >
        <MoreHorizontal size={16} />
      </button>
      <Flotante ancla={ancla} abierto={abierto} cerrar={() => setAbierto(false)} alinear="derecha" ancho={268} clase="menu">
        <button
          type="button"
          className="menu-item con-icono"
          onClick={() => {
            setAbierto(false);
            setTimeout(imprimirPagina, 50);
          }}
        >
          <Printer size={15} /> Imprimir esta página
        </button>
        {conTodos && (
          <button type="button" className="menu-item con-icono deshabilitado" disabled>
            <Copy size={15} />
            <span>
              Imprimir todos los pagos
              <small>Solo se pueden imprimir 100 pagos</small>
            </span>
          </button>
        )}
      </Flotante>
    </>
  );
}
