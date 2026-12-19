// 📅Calendario (§5.6): pagos de préstamos activos por Fecha de pago, vista mensual por defecto.
import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import { useDatos, usePaneles, useSesion } from '../contexto';
import { Encabezado, MenuImprimir, Pestanas, Pie } from '../componentes/estructura';
import { Flotante, Pildora, Vinculo, useClicFuera } from '../componentes/ui';
import { MiniCalendario } from '../componentes/campos';
import { DIAS_CORTOS, MESES, dinero, fechaMDA, numero } from '../../shared/formato';
import type { PagoFila } from '../../shared/tipos';
import { colorDe } from '../../shared/opciones';

type Pestana = 'pendientes' | 'todos';
const PESTANAS: { clave: Pestana; texto: string }[] = [
  { clave: 'pendientes', texto: 'Sólo Pagos Pendientes' },
  { clave: 'todos', texto: 'Todos los pagos' },
];
type Escala = 'dia' | 'tres' | 'semana' | 'dos' | 'mes' | 'personalizado';
const ESCALAS: { clave: Escala; texto: string }[] = [
  { clave: 'dia', texto: 'Día' },
  { clave: 'tres', texto: '3 días' },
  { clave: 'semana', texto: 'Semana' },
  { clave: 'dos', texto: '2 semanas' },
  { clave: 'mes', texto: 'Mes' },
  { clave: 'personalizado', texto: 'Personalizado' },
];
type FinDeSemana = 'mostrar' | 'contraer' | 'ocultar';
const COLOR_EVENTO: Record<string, string> = { Atrasado: '#DC043B', 'Al día': '#39CAFF', Pagado: '#048A0E' };
const MAX_EVENTOS = 4;

// ---- Fechas como texto aaaa-mm-dd (sin zonas horarias) ----
function aFecha(iso: string) {
  return new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)));
}
function aIso(d: Date) {
  return d.toISOString().slice(0, 10);
}
function sumarDias(iso: string, n: number) {
  const d = aFecha(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return aIso(d);
}
function diaSemana(iso: string) {
  return aFecha(iso).getUTCDay();
}
function inicioSemana(iso: string) {
  return sumarDias(iso, -diaSemana(iso));
}

function rango(escala: Escala, ref: string, diasPers: number): { desde: string; dias: number } {
  switch (escala) {
    case 'dia':
      return { desde: ref, dias: 1 };
    case 'tres':
      return { desde: ref, dias: 3 };
    case 'semana':
      return { desde: inicioSemana(ref), dias: 7 };
    case 'dos':
      return { desde: inicioSemana(ref), dias: 14 };
    case 'personalizado':
      return { desde: ref, dias: diasPers };
    default: {
      const primero = ref.slice(0, 8) + '01';
      const desde = inicioSemana(primero);
      const ultimo = aIso(new Date(Date.UTC(+ref.slice(0, 4), +ref.slice(5, 7), 0)));
      const hasta = sumarDias(inicioSemana(ultimo), 6);
      return { desde, dias: (aFecha(hasta).getTime() - aFecha(desde).getTime()) / 86400000 + 1 };
    }
  }
}

function textoEvento(p: PagoFila) {
  const nombre = p.cliente_nombre?.trim() || 'Cliente sin nombre';
  return `${nombre} · ${p.interes == null ? '' : dinero(p.interes)}`;
}

function Evento({ p, alAbrir }: { p: PagoFila; alAbrir: (el: HTMLElement) => void }) {
  return (
    <button
      type="button"
      className="evento"
      style={{ background: COLOR_EVENTO[p.estado_pago], color: colorDe(p.estado_pago)?.texto ?? '#fff' }}
      onClick={(e) => {
        e.stopPropagation();
        alAbrir(e.currentTarget);
      }}
      title={textoEvento(p)}
    >
      {textoEvento(p)}
    </button>
  );
}

function Popover({ p, ancla, cerrar, expandir }: { p: PagoFila; ancla: HTMLElement; cerrar: () => void; expandir: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const refAncla = useRef<HTMLElement | null>(ancla);
  refAncla.current = ancla;
  useClicFuera(ref, true, cerrar, refAncla);
  const r = ancla.getBoundingClientRect();
  const ancho = 340;
  let left = r.right + 8;
  if (left + ancho > window.innerWidth - 8) left = Math.max(8, r.left - ancho - 8);
  const top = Math.max(8, Math.min(r.top - 20, window.innerHeight - 420));
  const fila = (etq: string, valor: React.ReactNode) => (
    <div className="popover-fila">
      <div className="mini-etiqueta">{etq}</div>
      <div className="popover-valor">{valor}</div>
    </div>
  );
  return createPortal(
    <div ref={ref} className="flotante popover-evento" style={{ left, top, width: ancho }}>
      <div className="popover-barra">
        <button type="button" className="icono-boton" onClick={expandir} aria-label="Expandir registro">
          <Maximize2 size={14} />
        </button>
        <button type="button" className="icono-boton" onClick={cerrar} aria-label="Cerrar">
          <X size={16} />
        </button>
      </div>
      <h2 className="popover-titulo">{fechaMDA(p.fecha_pago)}</h2>
      {fila('Cliente', p.cliente_id ? <Vinculo texto={p.cliente_nombre} sinNombre="Cliente sin nombre" /> : null)}
      {fila('Interés', p.interes == null ? '' : dinero(p.interes))}
      {fila('Estado de pago', <Pildora valor={p.estado_pago} />)}
      {fila('Notas', p.notas ? <span className="popover-notas">{p.notas}</span> : null)}
      {fila('Estado Prestamo (de Conexión Cuentas)', <Pildora valor={p.estado_prestamo} />)}
    </div>,
    document.body,
  );
}

function MenuLista<T extends string>({
  etiqueta,
  opciones,
  valor,
  alCambiar,
  titulo,
}: {
  etiqueta: React.ReactNode;
  opciones: { clave: T; texto: string }[];
  valor: T;
  alCambiar: (v: T) => void;
  titulo?: string;
}) {
  const ancla = useRef<HTMLButtonElement>(null);
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button ref={ancla} type="button" className={`boton-borde${abierto ? ' activo' : ''}`} onClick={() => setAbierto((a) => !a)}>
        {etiqueta} <ChevronDown size={14} />
      </button>
      <Flotante ancla={ancla} abierto={abierto} cerrar={() => setAbierto(false)} alinear="derecha" ancho={200} clase="menu">
        {titulo && <div className="menu-titulo">{titulo}</div>}
        {opciones.map((o) => (
          <button
            type="button"
            key={o.clave}
            className={`menu-item${o.clave === valor ? ' activo' : ''}`}
            onClick={() => {
              alCambiar(o.clave);
              setAbierto(false);
            }}
          >
            {o.texto}
            {o.clave === valor && <Check size={14} className="menu-check" />}
          </button>
        ))}
      </Flotante>
    </>
  );
}

export function Calendario() {
  const { hoy } = useSesion();
  const { abrir } = usePaneles();
  const [pestana, setPestana] = useState<Pestana>('pendientes');
  const { datos, error } = useDatos<PagoFila[]>(`/api/pagos?vista=${pestana}`);
  const [ref, setRef] = useState(hoy);
  const [escala, setEscala] = useState<Escala>('mes');
  const [diasPers, setDiasPers] = useState(10);
  const [finde, setFinde] = useState<FinDeSemana>('mostrar');
  const [popover, setPopover] = useState<{ p: PagoFila; el: HTMLElement } | null>(null);
  const [expandidos, setExpandidos] = useState<Set<string>>(new Set());
  const [verPagos, setVerPagos] = useState(false);
  const [selector, setSelector] = useState(false);
  const aSelector = useRef<HTMLButtonElement>(null);

  const porDia = useMemo(() => {
    const m = new Map<string, PagoFila[]>();
    for (const p of datos ?? []) {
      const l = m.get(p.fecha_pago) ?? [];
      l.push(p);
      m.set(p.fecha_pago, l);
    }
    return m;
  }, [datos]);

  const { desde, dias } = rango(escala, ref, diasPers);
  const fechas = Array.from({ length: dias }, (_, i) => sumarDias(desde, i));
  const esMes = escala === 'mes';
  const conSemanas = esMes || escala === 'semana' || escala === 'dos';
  const visibleDia = (iso: string) => !(finde === 'ocultar' && conSemanas && [0, 6].includes(diaSemana(iso)));
  const columnas = conSemanas ? [0, 1, 2, 3, 4, 5, 6].filter((d) => !(finde === 'ocultar' && (d === 0 || d === 6))) : null;
  const plantilla = columnas
    ? columnas.map((d) => (finde === 'contraer' && (d === 0 || d === 6) ? '56px' : 'minmax(0, 1fr)')).join(' ')
    : `repeat(${dias}, minmax(0, 1fr))`;

  const mesRef = +ref.slice(5, 7) - 1;
  const titulo = (() => {
    if (esMes) return `${MESES[mesRef]} ${ref.slice(0, 4)}`;
    const fin = sumarDias(desde, dias - 1);
    const mi = +desde.slice(5, 7) - 1;
    const mf = +fin.slice(5, 7) - 1;
    if (dias === 1) return `${+desde.slice(8)} de ${MESES[mi]} ${desde.slice(0, 4)}`;
    return mi === mf ? `${MESES[mi]} ${desde.slice(0, 4)}` : `${MESES[mi]} – ${MESES[mf]} ${fin.slice(0, 4)}`;
  })();

  const mover = (dir: -1 | 1) => {
    if (esMes) {
      const a = +ref.slice(0, 4);
      const m = +ref.slice(5, 7) - 1 + dir;
      const d = new Date(Date.UTC(a, m, 1));
      setRef(aIso(d));
    } else setRef(sumarDias(ref, dir * (escala === 'semana' ? 7 : escala === 'dos' ? 14 : dias)));
  };

  const pagosVisibles = fechas.filter(visibleDia).flatMap((f) => porDia.get(f) ?? []);
  const abrirPago = (p: PagoFila) => {
    setPopover(null);
    abrir({ tipo: 'pago', id: p.id, lista: pagosVisibles.map((x) => x.id) });
  };

  const celda = (iso: string, alta: boolean) => {
    const evs = porDia.get(iso) ?? [];
    const finDeSemana = [0, 6].includes(diaSemana(iso));
    const contraida = finde === 'contraer' && finDeSemana && conSemanas;
    const exp = expandidos.has(iso);
    const mostrar = alta || exp ? evs : evs.slice(0, MAX_EVENTOS);
    const resto = evs.length - mostrar.length;
    const otroMes = esMes && +iso.slice(5, 7) - 1 !== mesRef;
    const numeroDia = +iso.slice(8, 10);
    return (
      <div key={iso} className={`cal-celda${finDeSemana ? ' finde' : ''}${otroMes ? ' otro-mes' : ''}${contraida ? ' contraida' : ''}${alta ? ' alta' : ''}`}>
        <div className="cal-num-fila">
          {!esMes && <span className="cal-dia-nombre">{DIAS_CORTOS[diaSemana(iso)]}</span>}
          <span className={`cal-num${iso === hoy ? ' hoy' : ''}`}>{numeroDia}</span>
        </div>
        {!contraida && (
          <div className="cal-eventos">
            {mostrar.map((p) => (
              <Evento key={p.id} p={p} alAbrir={(el) => setPopover({ p, el })} />
            ))}
            {resto > 0 && (
              <button type="button" className="cal-mas" onClick={() => setExpandidos(new Set(expandidos).add(iso))}>
                +{resto} más
              </button>
            )}
          </div>
        )}
        {contraida && evs.length > 0 && <div className="cal-contraida-n">{evs.length}</div>}
      </div>
    );
  };

  const semanas: string[][] = [];
  if (conSemanas) for (let i = 0; i < fechas.length; i += 7) semanas.push(fechas.slice(i, i + 7));

  return (
    <div className="pagina">
      <Encabezado emoji="📅" nombre="Calendario" />
      <Pestanas pestanas={PESTANAS} activa={pestana} alCambiar={setPestana}>
        <MenuImprimir />
      </Pestanas>
      <div className="cal-barra">
        <h2 className="cal-titulo">{titulo}</h2>
        <div className="cal-controles">
          <button type="button" className="icono-boton" onClick={() => mover(-1)} aria-label="Anterior">
            <ChevronLeft size={18} />
          </button>
          <button type="button" className="icono-boton" onClick={() => mover(1)} aria-label="Siguiente">
            <ChevronRight size={18} />
          </button>
          <button ref={aSelector} type="button" className="icono-boton" onClick={() => setSelector((s) => !s)} aria-label="Elegir fecha">
            <CalendarDays size={16} />
          </button>
          <Flotante ancla={aSelector} abierto={selector} cerrar={() => setSelector(false)} alinear="derecha" clase="menu-calendario">
            <MiniCalendario
              valor={ref}
              alElegir={(iso) => {
                setRef(iso);
                setSelector(false);
              }}
            />
          </Flotante>
          <button type="button" className="boton-borde" onClick={() => setRef(hoy)}>
            Hoy
          </button>
          <MenuLista etiqueta={ESCALAS.find((e) => e.clave === escala)!.texto} opciones={ESCALAS} valor={escala} alCambiar={setEscala} titulo="Escala" />
          {escala === 'personalizado' && (
            <label className="cal-dias-pers">
              <input type="number" min={1} max={31} value={diasPers} onChange={(e) => setDiasPers(Math.max(1, Math.min(31, +e.target.value || 1)))} /> días
            </label>
          )}
          <MenuLista
            etiqueta="Fines de semana"
            titulo="Fines de semana"
            opciones={[
              { clave: 'mostrar', texto: 'Mostrar' },
              { clave: 'contraer', texto: 'Contraer' },
              { clave: 'ocultar', texto: 'Ocultar' },
            ]}
            valor={finde}
            alCambiar={setFinde}
          />
          <button type="button" className={`boton-borde${verPagos ? ' activo' : ''}`} onClick={() => setVerPagos((v) => !v)}>
            Ver pagos
          </button>
        </div>
      </div>
      <div className="cal-cuerpo">
        <div className="cal-area">
          {error && <div className="error-carga">No se pudieron cargar los pagos: {error}</div>}
          {conSemanas ? (
            <div className={`cal-mes${esMes ? '' : ' cal-semanas'}`}>
              <div className="cal-cab" style={{ gridTemplateColumns: plantilla }}>
                {columnas!.map((d) => (
                  <div key={d} className={`cal-cab-dia${d === 0 || d === 6 ? ' finde' : ''}`}>
                    {finde === 'contraer' && (d === 0 || d === 6) ? DIAS_CORTOS[d].slice(0, 1) : DIAS_CORTOS[d]}
                  </div>
                ))}
              </div>
              <div className="cal-filas" style={{ gridTemplateRows: `repeat(${semanas.length}, minmax(${esMes ? 132 : 300}px, 1fr))` }}>
                {semanas.map((s) => (
                  <div key={s[0]} className="cal-fila" style={{ gridTemplateColumns: plantilla }}>
                    {s.filter(visibleDia).map((iso) => celda(iso, !esMes))}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="cal-mes cal-semanas">
              <div className="cal-filas" style={{ gridTemplateRows: 'minmax(400px, 1fr)' }}>
                <div className="cal-fila" style={{ gridTemplateColumns: plantilla }}>
                  {fechas.map((iso) => celda(iso, true))}
                </div>
              </div>
            </div>
          )}
        </div>
        {verPagos && (
          <aside className="cal-lista">
            <div className="cal-lista-cab">
              <span>{numero(pagosVisibles.length)} pagos</span>
              <button type="button" className="icono-boton" onClick={() => setVerPagos(false)} aria-label="Cerrar lista">
                <X size={16} />
              </button>
            </div>
            <div className="cal-lista-cuerpo">
              {pagosVisibles.map((p) => (
                <button type="button" key={p.id} className="cal-lista-item" onClick={() => abrirPago(p)}>
                  <span className="punto" style={{ background: COLOR_EVENTO[p.estado_pago] }} />
                  <span className="cal-lista-texto">
                    <strong>{textoEvento(p)}</strong>
                    <small>{fechaMDA(p.fecha_pago)}</small>
                  </span>
                </button>
              ))}
              {!pagosVisibles.length && <div className="texto-gris relleno">No hay pagos en estas fechas.</div>}
            </div>
          </aside>
        )}
      </div>
      <Pie>{numero(datos?.length ?? 0)} pagos</Pie>
      {popover && <Popover p={popover.p} ancla={popover.el} cerrar={() => setPopover(null)} expandir={() => abrirPago(popover.p)} />}
    </div>
  );
}
