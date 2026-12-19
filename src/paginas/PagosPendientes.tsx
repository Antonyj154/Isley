// ⌛Pagos pendientes (§5.4): solo préstamos activos, agrupado por Estado de pago.
// Un clic en una fila abre el panel de la CUENTA vinculada.
import { useMemo, useState } from 'react';
import { useDatos, usePaneles } from '../contexto';
import { Encabezado, MenuAltura, MenuImprimir, Pestanas, Pie, useAlturaFila } from '../componentes/estructura';
import { Grilla, type Columna, type Grupo } from '../componentes/Grilla';
import { Pildora, Vinculo } from '../componentes/ui';
import { ESTADOS_PAGO } from '../../shared/opciones';
import { dinero, fechaMDA, numero } from '../../shared/formato';
import type { PagoFila } from '../../shared/tipos';

type Pestana = 'atrasados' | 'todos';
const PESTANAS: { clave: Pestana; texto: string }[] = [
  { clave: 'atrasados', texto: 'Intereses Atrasados' },
  { clave: 'todos', texto: 'Todos los pagos' },
];

const COLUMNAS: Columna<PagoFila>[] = [
  { clave: 'cuenta', titulo: 'Pagos', ancho: 202, celda: (p) => <Vinculo texto={p.cuenta_registro} /> },
  { clave: 'fecha', titulo: 'Fecha de pago', ancho: 125, orden: 'desc', celda: (p) => fechaMDA(p.fecha_pago) },
  { clave: 'interes', titulo: 'Interés', ancho: 80, celda: (p) => (p.interes == null ? '' : dinero(p.interes)) },
  { clave: 'estado', titulo: 'Estado de pago', tituloVisible: 'Estado de…', ancho: 109, celda: (p) => <Pildora valor={p.estado_pago} /> },
  {
    clave: 'estado_prestamo',
    titulo: 'Estado Prestamo (de Conexión Cuentas)',
    tituloVisible: 'Estado Prestamo (de…',
    ancho: 180,
    celda: (p) => <Pildora valor={p.estado_prestamo} />,
  },
];

export function PagosPendientes() {
  const [pestana, setPestana] = useState<Pestana>('atrasados');
  const { datos, error } = useDatos<PagoFila[]>(`/api/pagos?vista=${pestana}`);
  const { abrir } = usePaneles();
  const [altura, setAltura] = useAlturaFila('pagos');
  const grupos = useMemo<Grupo<PagoFila>[]>(
    () =>
      ESTADOS_PAGO.map((e) => ({ clave: e, etiqueta: 'Estado de pago', valor: <Pildora valor={e} grande />, filas: (datos ?? []).filter((p) => p.estado_pago === e) })).filter(
        (g) => g.filas.length,
      ),
    [datos],
  );
  return (
    <div className="pagina">
      <Encabezado emoji="⌛" nombre="Pagos pendientes" />
      <Pestanas pestanas={PESTANAS} activa={pestana} alCambiar={setPestana}>
        <MenuAltura valor={altura} alCambiar={setAltura} />
        <MenuImprimir />
      </Pestanas>
      <div className="pagina-cuerpo">
        {error && <div className="error-carga">No se pudieron cargar los pagos: {error}</div>}
        {datos ? (
          <Grilla
            columnas={COLUMNAS}
            grupos={grupos}
            altura={altura}
            claveEstado={pestana}
            gruposCerrados={pestana === 'atrasados' ? ['Atrasado'] : []}
            alAbrir={(p) => {
              if (!p.cuenta_id) return;
              const cuentas = [...new Set((datos ?? []).map((x) => x.cuenta_id).filter((x): x is number => x != null))];
              abrir({ tipo: 'cuenta', id: p.cuenta_id, lista: cuentas });
            }}
            vacio="No hay pagos."
          />
        ) : (
          !error && <div className="cargando-lista">Cargando…</div>
        )}
      </div>
      <Pie>{numero(datos?.length ?? 0)} pagos</Pie>
    </div>
  );
}
