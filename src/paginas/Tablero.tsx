// 📊Tablero (§5.5): «Cuentas Generales» (15 KPI + barras por mes) y «Prestamos por cuaderno».
import { useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight, ChevronDown } from 'lucide-react';
import { useDatos, usePaneles } from '../contexto';
import { Encabezado, MenuImprimir, Pestanas } from '../componentes/estructura';
import { Flotante, Modal, Pildora, ValorKpi, Vinculo } from '../componentes/ui';
import { BarrasHorizontales, type Barra } from '../componentes/graficos';
import { ACTIVO, COLORES, CUADERNOS, ESTADOS_PRESTAMO, FILAS_TABLERO, MONEDAS } from '../../shared/opciones';
import { dinero, fechaMDA, mesCorto } from '../../shared/formato';
import type { TableroCuaderno, TableroGeneral } from '../../shared/tipos';

type Pestana = 'Pesos' | 'Dólares' | 'todas';
const PESTANAS: { clave: Pestana; texto: string }[] = [
  { clave: 'Pesos', texto: 'Pesos' },
  { clave: 'Dólares', texto: 'Dólares' },
  { clave: 'todas', texto: 'Todas las cuentas' },
];
// Orden de apilado de los segmentos (de izquierda a derecha), como en la captura.
const ORDEN_SEGMENTOS = ['Yordan', 'Antony y Gabriela', 'Luis', 'Antony', 'Isley'] as const;

function CuentasGenerales() {
  const [pestana, setPestana] = useState<Pestana>('Pesos');
  const { datos } = useDatos<TableroGeneral>(`/api/tablero?moneda=${encodeURIComponent(pestana)}`);
  const barras = useMemo<Barra[]>(
    () =>
      (datos?.meses ?? []).map((m, i) => ({
        etiqueta: mesCorto(m.mes),
        mostrarEtiqueta: i % 2 === 0,
        total: m.total,
        segmentos: ORDEN_SEGMENTOS.map((c) => ({ clave: c, valor: m.valores[c] ?? 0, color: COLORES[c].fondo })),
      })),
    [datos],
  );
  return (
    <section className="tablero-seccion">
      <h1 className="tablero-titulo">Cuentas Generales</h1>
      <Pestanas pestanas={PESTANAS} activa={pestana} alCambiar={setPestana} />
      <div className="kpis-tablero">
        {FILAS_TABLERO.map((f) => {
          const k = datos?.kpis.find((x) => x.cuaderno === f.cuaderno);
          const celdas: [string, number][] = [
            [`Prestado ${f.etiqueta}`, k?.prestado ?? 0],
            [`Interés Mensual ${f.etiqueta}`, k?.interes_mensual ?? 0],
            [`Deben de intereses ${f.etiqueta}`, k?.deben_de_intereses ?? 0],
          ];
          return celdas.map(([t, v]) => (
            <div key={t} className="kpi-tablero" style={{ background: f.fondo, color: f.texto, borderColor: f.borde }}>
              <div className="kpi-tablero-titulo">{t}</div>
              {datos ? <ValorKpi valor={v} tamano={40} /> : <span className="kpi-cargando">…</span>}
            </div>
          ));
        })}
      </div>
      <div className="tarjeta-grafico-tablero">{barras.length ? <BarrasHorizontales barras={barras} /> : <div className="texto-gris">Sin datos</div>}</div>
    </section>
  );
}

function ChipSimple({
  campo,
  valor,
  opciones,
  alCambiar,
}: {
  campo: string;
  valor: string;
  opciones: readonly string[];
  alCambiar: (v: string) => void;
}) {
  const ancla = useRef<HTMLButtonElement>(null);
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button ref={ancla} type="button" className={`chip-filtro${abierto ? ' enfocado' : ''}`} onClick={() => setAbierto((a) => !a)}>
        {campo}
        {valor && (
          <>
            <span className="chip-op">es</span>
            <Pildora valor={valor} />
          </>
        )}
        <ChevronDown size={14} />
      </button>
      <Flotante ancla={ancla} abierto={abierto} cerrar={() => setAbierto(false)} ancho={240} clase="menu-opciones">
        <div className="menu-lista">
          <button
            type="button"
            className={`menu-opcion${valor === '' ? ' activa' : ''}`}
            onClick={() => {
              alCambiar('');
              setAbierto(false);
            }}
          >
            <span className="texto-gris">Cualquiera</span>
          </button>
          {opciones.map((o) => (
            <button
              type="button"
              key={o}
              className={`menu-opcion${o === valor ? ' activa' : ''}`}
              onClick={() => {
                alCambiar(o);
                setAbierto(false);
              }}
            >
              <Pildora valor={o} />
            </button>
          ))}
        </div>
      </Flotante>
    </>
  );
}

function ChipMultiple({ valores, alCambiar }: { valores: string[]; alCambiar: (v: string[]) => void }) {
  const ancla = useRef<HTMLButtonElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [busca, setBusca] = useState('');
  return (
    <>
      <button ref={ancla} type="button" className={`chip-filtro${abierto ? ' enfocado' : ''}`} onClick={() => setAbierto((a) => !a)}>
        📒Cuaderno
        {valores.length > 0 && (
          <>
            <span className="chip-op">es</span>
            {valores.map((v) => (
              <Pildora key={v} valor={v} />
            ))}
          </>
        )}
        <ChevronDown size={14} />
      </button>
      <Flotante ancla={ancla} abierto={abierto} cerrar={() => setAbierto(false)} ancho={240} clase="menu-opciones">
        <input autoFocus className="menu-busca" placeholder="Buscar una opción" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <div className="menu-lista">
          {CUADERNOS.filter((c) => c.toLowerCase().includes(busca.toLowerCase())).map((c) => (
            <label key={c} className="menu-opcion con-casilla">
              <input
                type="checkbox"
                checked={valores.includes(c)}
                onChange={(e) => alCambiar(e.target.checked ? CUADERNOS.filter((x) => x === c || valores.includes(x)) : valores.filter((x) => x !== c))}
              />
              <Pildora valor={c} />
            </label>
          ))}
        </div>
        <div className="menu-pie-gris">📒Cuaderno es</div>
      </Flotante>
    </>
  );
}

function PrestamosPorCuaderno() {
  const { abrir } = usePaneles();
  const [moneda, setMoneda] = useState<string>('Pesos');
  const [cuadernos, setCuadernos] = useState<string[]>([]);
  const [estado, setEstado] = useState<string>(ACTIVO);
  const [dinamicaGrande, setDinamicaGrande] = useState(false);
  const url = `/api/tablero/cuaderno?moneda=${encodeURIComponent(moneda)}&estado=${encodeURIComponent(estado)}&cuadernos=${encodeURIComponent(cuadernos.join('|'))}`;
  const { datos } = useDatos<TableroCuaderno>(url);
  const ids = datos?.cuentas.map((c) => c.id) ?? [];
  const dinamica = (
    <div className="dinamica-lista">
      <div className="dinamica-cab">Cliente</div>
      {datos?.dinamica.map((d, i) => (
        <div key={`${d.cliente_id}-${i}`} className="dinamica-fila">
          <div className="dinamica-cliente">
            <Vinculo texto={d.nombre} sinNombre="Cliente sin nombre" />
          </div>
          <div className="dinamica-n">{d.n}</div>
        </div>
      ))}
    </div>
  );
  return (
    <section className="tablero-seccion">
      <h1 className="tablero-titulo">Prestamos por cuaderno</h1>
      <div className="chips">
        <ChipSimple campo="Moneda" valor={moneda} opciones={MONEDAS} alCambiar={setMoneda} />
        <ChipMultiple valores={cuadernos} alCambiar={setCuadernos} />
        <ChipSimple campo="Estado Prestamo" valor={estado} opciones={ESTADOS_PRESTAMO} alCambiar={setEstado} />
      </div>
      <div className="dos-columnas">
        <div className="kpi-blanco">
          <div className="kpi-blanco-titulo">Prestado</div>
          <ValorKpi valor={datos?.prestado ?? 0} tamano={40} />
        </div>
        <div className="kpi-blanco">
          <div className="kpi-blanco-titulo">Suma</div>
          <ValorKpi valor={datos?.suma ?? 0} tamano={40} />
        </div>
        <div className="tarjeta-lista">
          <div className="mini-grilla">
            <div className="mini-grilla-cab">
              <span>Cliente</span>
              <span>
                Préstamo <ArrowDown size={12} />
              </span>
              <span>Debe de Intereses</span>
              <span>Fecha Préstamo</span>
            </div>
            <div className="mini-grilla-cuerpo">
              {datos?.cuentas.map((c) => (
                <div key={c.id} className="mini-grilla-fila" role="button" tabIndex={0} onClick={() => abrir({ tipo: 'cuenta', id: c.id, lista: ids })} onKeyDown={(e) => e.key === 'Enter' && abrir({ tipo: 'cuenta', id: c.id, lista: ids })}>
                  <span>{c.cliente_id ? <Vinculo texto={c.cliente_nombre} sinNombre="Cliente sin nombre" /> : null}</span>
                  <span>{dinero(c.prestamo)}</span>
                  <span>{dinero(c.debe_intereses)}</span>
                  <span>{fechaMDA(c.fecha_prestamo)}</span>
                </div>
              ))}
              {datos && !datos.cuentas.length && <div className="texto-gris relleno">No hay cuentas con estos filtros.</div>}
            </div>
          </div>
        </div>
        <div className="tarjeta-lista">
          <div className="dinamica-titulo">
            Tabla dinámica
            <button type="button" className="kpi-expandir estatico" aria-label="Expandir tabla dinámica" onClick={() => setDinamicaGrande(true)}>
              <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="dinamica-scroll">{dinamica}</div>
        </div>
      </div>
      <Modal abierto={dinamicaGrande} cerrar={() => setDinamicaGrande(false)} ancho={900}>
        <h1 className="modal-titulo">Tabla dinámica</h1>
        <div className="dinamica-scroll grande">{dinamica}</div>
      </Modal>
    </section>
  );
}

export function Tablero() {
  return (
    <div className="pagina pagina-tablero">
      <Encabezado emoji="📊" nombre="Tablero">
        <MenuImprimir conTodos={false} conBorde />
      </Encabezado>
      <div className="tablero-scroll">
        <CuentasGenerales />
        <hr className="separador tablero-sep" />
        <PrestamosPorCuaderno />
      </div>
    </div>
  );
}
