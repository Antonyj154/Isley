// Panel «Detalle de Cliente» (§5.2): nombre editable, 4 KPI por moneda con ↗,
// «Todas las Cuentas ACTIVAS» (todas las cuentas vinculadas) y gráfico por Estado Prestamo.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, ChevronLeft } from 'lucide-react';
import { api } from '../api';
import { useDatos, usePaneles, useRefrescar, type EntradaPanel } from '../contexto';
import { MarcoPanel, CargandoPanel } from './Marco';
import { Flotante, Modal, Pildora, ValorKpi, useAviso } from '../componentes/ui';
import { BarrasVerticales, type Barra } from '../componentes/graficos';
import { ACTIVO, COLORES, ESTADOS_PRESTAMO } from '../../shared/opciones';
import { dinero, fechaMDA } from '../../shared/formato';
import type { ClienteDetalle, CuentaFila } from '../../shared/tipos';

type ClaveKpi = 'capital_pesos' | 'intereses_pesos' | 'capital_dolares' | 'intereses_dolares';
const KPIS: { clave: ClaveKpi; titulo: string; sub: string; tono: 'durazno' | 'verde'; filtro: (c: CuentaFila) => boolean }[] = [
  { clave: 'capital_pesos', titulo: 'Capital Prestado', sub: 'Sólo pesos', tono: 'durazno', filtro: (c) => c.moneda === 'Pesos' && c.estado_prestamo === ACTIVO },
  { clave: 'intereses_pesos', titulo: 'Intereses acumulados', sub: 'Sólo pesos', tono: 'durazno', filtro: (c) => c.moneda === 'Pesos' },
  { clave: 'capital_dolares', titulo: 'Capital Prestado', sub: 'Sólo Dólares', tono: 'verde', filtro: (c) => c.moneda === 'Dólares' && c.estado_prestamo === ACTIVO },
  { clave: 'intereses_dolares', titulo: 'Intereses acumulados', sub: 'Sólo Dólares', tono: 'verde', filtro: (c) => c.moneda === 'Dólares' },
];

export function TarjetaCuenta({ c, alAbrir }: { c: CuentaFila; alAbrir: () => void }) {
  return (
    <div className="tarjeta tarjeta-cuenta" role="button" tabIndex={0} onClick={alAbrir} onKeyDown={(e) => e.key === 'Enter' && alAbrir()}>
      <div className="tarjeta-titulo">{c.registro || 'Registro sin nombre'}</div>
      <div className="tarjeta-valores cuatro">
        <div>
          <div className="mini-etiqueta">Estado Prestamo</div>
          <div className="mini-valor">
            <Pildora valor={c.estado_prestamo} />
          </div>
        </div>
        <div>
          <div className="mini-etiqueta">Préstamo</div>
          <div className="mini-valor">{dinero(c.prestamo)}</div>
        </div>
        <div>
          <div className="mini-etiqueta">🤖InterésAuto</div>
          <div className="mini-valor">{dinero(c.interes_auto)}</div>
        </div>
        <div>
          <div className="mini-etiqueta">Debe de Intereses</div>
          <div className="mini-valor">{dinero(c.debe_intereses)}</div>
        </div>
      </div>
    </div>
  );
}

function barrasPorFecha(cuentas: CuentaFila[]): { barras: Barra[]; leyenda: { clave: string; color: string }[] } {
  const porFecha = new Map<string, Map<string, number>>();
  for (const c of cuentas) {
    const m = porFecha.get(c.fecha_prestamo) ?? new Map<string, number>();
    const e = c.estado_prestamo ?? '(vacío)';
    m.set(e, (m.get(e) ?? 0) + c.prestamo);
    porFecha.set(c.fecha_prestamo, m);
  }
  const presentes = ESTADOS_PRESTAMO.filter((e) => cuentas.some((c) => c.estado_prestamo === e));
  const barras = [...porFecha.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([f, m]) => ({
      etiqueta: fechaMDA(f),
      segmentos: [...m.entries()].map(([k, v]) => ({ clave: k, valor: v, color: COLORES[k]?.fondo ?? '#999' })),
      total: [...m.values()].reduce((s, v) => s + v, 0),
    }));
  return { barras, leyenda: presentes.map((e) => ({ clave: e, color: COLORES[e].fondo })) };
}

function TituloEditable({ valor, alGuardar }: { valor: string; alGuardar: (v: string) => void }) {
  const [t, setT] = useState(valor);
  useEffect(() => setT(valor), [valor]);
  return (
    <input
      className="titulo-editable"
      value={t}
      placeholder="Cliente sin nombre"
      aria-label="Nombre"
      onChange={(e) => setT(e.target.value)}
      onBlur={() => t !== valor && alGuardar(t)}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  );
}

type CampoOrden = 'fecha_prestamo' | 'prestamo' | 'debe_intereses' | 'registro';
const CAMPOS_ORDEN: { clave: CampoOrden; texto: string }[] = [
  { clave: 'fecha_prestamo', texto: 'Fecha Préstamo' },
  { clave: 'prestamo', texto: 'Préstamo' },
  { clave: 'debe_intereses', texto: 'Debe de Intereses' },
  { clave: 'registro', texto: 'Registro' },
];

/** Vista expandida de un KPI (↗): valor en franja de color, Filtrar/Ordenar y la lista de cuentas. */
function KpiExpandido({
  kpi,
  valor,
  cuentas,
  cerrar,
  alAbrirCuenta,
}: {
  kpi: (typeof KPIS)[number];
  valor: number;
  cuentas: CuentaFila[];
  cerrar: () => void;
  alAbrirCuenta: (c: CuentaFila, lista: number[]) => void;
}) {
  const [texto, setTexto] = useState('');
  const [estado, setEstado] = useState('');
  const [orden, setOrden] = useState<{ campo: CampoOrden; dir: 'asc' | 'desc' }>({ campo: 'fecha_prestamo', dir: 'desc' });
  const [menu, setMenu] = useState<'filtro' | 'orden' | null>(null);
  const aFiltro = useRef<HTMLButtonElement>(null);
  const aOrden = useRef<HTMLButtonElement>(null);
  const lista = useMemo(() => {
    const t = texto.trim().toLowerCase();
    const r = cuentas.filter((c) => (!t || c.registro.toLowerCase().includes(t)) && (!estado || c.estado_prestamo === estado));
    const s = orden.dir === 'asc' ? 1 : -1;
    return r.sort((a, b) => {
      const va = a[orden.campo];
      const vb = b[orden.campo];
      return (typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb))) * s;
    });
  }, [cuentas, texto, estado, orden]);
  const nFiltros = (texto.trim() ? 1 : 0) + (estado ? 1 : 0);
  useEffect(() => {
    const t = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.flotante, .modal-fondo') && cerrar();
    document.addEventListener('keydown', t);
    return () => document.removeEventListener('keydown', t);
  }, [cerrar]);
  return (
    <section className="panel panel-kpi panel-tope" aria-label={kpi.titulo}>
      <div className="panel-barra">
        <div className="panel-barra-izq">
          <button type="button" className="icono-boton" onClick={cerrar} aria-label="Volver">
            <ChevronLeft size={18} />
          </button>
        </div>
        <div className="panel-barra-der">
          <button type="button" className="icono-boton" onClick={cerrar} aria-label="Cerrar">
            ✕
          </button>
        </div>
      </div>
      <div className="panel-cuerpo">
        <div className="kpi-exp">
          <h1 className="kpi-exp-titulo">{kpi.titulo}</h1>
          <div className="kpi-exp-sub">{kpi.sub}</div>
          <div className={`kpi-exp-franja ${kpi.tono}`}>
            <ValorKpi valor={valor} tamano={40} />
          </div>
          <div className="kpi-exp-controles">
            <button ref={aFiltro} type="button" className="boton-texto oscuro" onClick={() => setMenu(menu === 'filtro' ? null : 'filtro')}>
              Filtrar {nFiltros > 0 && <span className="insignia">{nFiltros}</span>}
            </button>
            <button ref={aOrden} type="button" className="boton-texto oscuro" onClick={() => setMenu(menu === 'orden' ? null : 'orden')}>
              Ordenar <span className="insignia">1</span>
            </button>
          </div>
          <Flotante ancla={aFiltro} abierto={menu === 'filtro'} cerrar={() => setMenu(null)} alinear="derecha" ancho={300} clase="menu menu-form">
            <label className="campo-etiqueta">Cuenta contiene</label>
            <input className="campo-texto" value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus />
            <label className="campo-etiqueta">Estado Prestamo</label>
            <select className="campo-texto" value={estado} onChange={(e) => setEstado(e.target.value)}>
              <option value="">Cualquiera</option>
              {ESTADOS_PRESTAMO.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>
          </Flotante>
          <Flotante ancla={aOrden} abierto={menu === 'orden'} cerrar={() => setMenu(null)} alinear="derecha" ancho={300} clase="menu menu-form">
            <label className="campo-etiqueta">Ordenar por</label>
            <select className="campo-texto" value={orden.campo} onChange={(e) => setOrden({ ...orden, campo: e.target.value as CampoOrden })}>
              {CAMPOS_ORDEN.map((c) => (
                <option key={c.clave} value={c.clave}>
                  {c.texto}
                </option>
              ))}
            </select>
            <select className="campo-texto" value={orden.dir} onChange={(e) => setOrden({ ...orden, dir: e.target.value as 'asc' | 'desc' })}>
              <option value="asc">Ascendente</option>
              <option value="desc">Descendente</option>
            </select>
          </Flotante>
          {lista.length ? (
            <div className="kpi-exp-lista">
              {lista.map((c) => (
                <TarjetaCuenta key={c.id} c={c} alAbrir={() => alAbrirCuenta(c, lista.map((x) => x.id))} />
              ))}
            </div>
          ) : (
            <div className="vacio-ilustrado">
              <div className="vacio-dibujo" aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
              </div>
              <div>Aún no hay cuentas</div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function PanelCliente({ entrada, nivel, esTope }: { entrada: EntradaPanel; nivel: number; esTope: boolean }) {
  const { datos, error } = useDatos<ClienteDetalle>(`/api/clientes/${entrada.id}`);
  const refrescar = useRefrescar();
  const { abrir } = usePaneles();
  const [aviso, avisar] = useAviso();
  const [kpiAbierto, setKpiAbierto] = useState<ClaveKpi | null>(null);
  const [graficoGrande, setGraficoGrande] = useState(false);
  useEffect(() => setKpiAbierto(null), [entrada.id]);
  const grafico = useMemo(() => barrasPorFecha(datos?.cuentas ?? []), [datos]);

  if (!datos)
    return (
      <MarcoPanel entrada={entrada} nivel={nivel} esTope={esTope}>
        <CargandoPanel error={error} />
      </MarcoPanel>
    );
  const k = datos;
  const idsCuentas = k.cuentas.map((c) => c.id);
  const kpi = KPIS.find((x) => x.clave === kpiAbierto);
  return (
    <>
      <MarcoPanel entrada={entrada} nivel={nivel} esTope={esTope}>
        <div className="panel-contenido">
          <TituloEditable
            valor={k.nombre}
            alGuardar={async (nombre) => {
              try {
                await api.patch(`/api/clientes/${k.id}`, { nombre });
              } catch (e) {
                avisar(`No se guardó: ${(e as Error).message}`);
              } finally {
                refrescar();
              }
            }}
          />
          <hr className="separador" />
          <h2 className="panel-subtitulo">Total de dinero prestado:</h2>
          <div className="kpis-cliente">
            {KPIS.map((x) => (
              <div key={x.clave} className={`kpi-cliente ${x.tono}`}>
                <button type="button" className="kpi-expandir" aria-label={`Expandir ${x.titulo} ${x.sub}`} onClick={() => setKpiAbierto(x.clave)}>
                  <ArrowUpRight size={15} />
                </button>
                <div className="kpi-cliente-titulo">{x.titulo}</div>
                <div className="kpi-cliente-sub">{x.sub}</div>
                <ValorKpi valor={k.kpi[x.clave]} tamano={38} />
              </div>
            ))}
          </div>
          <hr className="separador" />
        </div>
        <div className="panel-seccion-gris">
          <h2 className="panel-subtitulo">Todas las Cuentas ACTIVAS</h2>
          <div className="mini-etiqueta grande">Cuentas</div>
          <div className="lista-tarjetas">
            {k.cuentas.map((c) => (
              <TarjetaCuenta key={c.id} c={c} alAbrir={() => abrir({ tipo: 'cuenta', id: c.id, lista: idsCuentas }, true)} />
            ))}
            {!k.cuentas.length && <div className="texto-gris">Aún no hay cuentas</div>}
          </div>
          {k.cuentas.length > 0 && (
            <div className="tarjeta tarjeta-grafico">
              <button type="button" className="kpi-expandir" aria-label="Expandir gráfico" onClick={() => setGraficoGrande(true)}>
                <ArrowUpRight size={15} />
              </button>
              <BarrasVerticales barras={grafico.barras} leyenda={grafico.leyenda} tituloLeyenda="Estado Prestamo" />
            </div>
          )}
        </div>
        {aviso}
      </MarcoPanel>
      {kpi && esTope && (
        <KpiExpandido
          kpi={kpi}
          valor={k.kpi[kpi.clave]}
          cuentas={k.cuentas.filter(kpi.filtro)}
          cerrar={() => setKpiAbierto(null)}
          alAbrirCuenta={(c, lista) => abrir({ tipo: 'cuenta', id: c.id, lista }, true)}
        />
      )}
      <Modal abierto={graficoGrande} cerrar={() => setGraficoGrande(false)} ancho={1100}>
        <h1 className="modal-titulo">{k.nombre}</h1>
        <BarrasVerticales barras={grafico.barras} leyenda={grafico.leyenda} tituloLeyenda="Estado Prestamo" alto={420} />
      </Modal>
    </>
  );
}
