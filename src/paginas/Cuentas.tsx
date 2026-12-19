// 💵Cuentas (§5.3): pestañas Activos / Cerrados / Todas, agrupación por 📒Cuaderno y «Nuevo Préstamo».
import { useMemo, useState } from 'react';
import { useDatos, usePaneles } from '../contexto';
import { Busqueda, Encabezado, MenuAltura, Pestanas, Pie, useAlturaFila } from '../componentes/estructura';
import { Grilla, type Columna, type Grupo } from '../componentes/Grilla';
import { Pildora, Vinculo } from '../componentes/ui';
import { FormCuenta } from '../paneles/Formularios';
import { COLORES, CUADERNOS } from '../../shared/opciones';
import { dinero, fechaMDA, numero } from '../../shared/formato';
import type { CuentaFila } from '../../shared/tipos';

type Pestana = 'activos' | 'cerrados' | 'todas';
const PESTANAS: { clave: Pestana; texto: string }[] = [
  { clave: 'activos', texto: 'Prestamos Activos' },
  { clave: 'cerrados', texto: 'Prestamos Cerrados' },
  { clave: 'todas', texto: 'Todas las cuentas' },
];

export const COLUMNAS_CUENTAS: Columna<CuentaFila>[] = [
  { clave: 'registro', titulo: 'Cuenta', ancho: 201, celda: (c) => c.registro || <span className="texto-gris">Registro sin nombre</span> },
  { clave: 'cliente', titulo: 'Cliente', ancho: 136, celda: (c) => (c.cliente_id ? <Vinculo texto={c.cliente_nombre} sinNombre="Cliente sin nombre" /> : null) },
  { clave: 'fecha', titulo: 'Fecha Préstamo', tituloVisible: 'Fecha…', ancho: 125, orden: 'desc', celda: (c) => fechaMDA(c.fecha_prestamo) },
  { clave: 'moneda', titulo: 'Moneda', ancho: 105, celda: (c) => <Pildora valor={c.moneda} /> },
  { clave: 'prestamo', titulo: 'Préstamo', ancho: 98, celda: (c) => dinero(c.prestamo) },
  { clave: 'interes', titulo: '🤖InterésAuto', tituloVisible: '🤖…', ancho: 95, celda: (c) => dinero(c.interes_auto) },
  { clave: 'estado', titulo: 'Estado Prestamo', ancho: 180, celda: (c) => <Pildora valor={c.estado_prestamo} /> },
];

export function Cuentas() {
  const [pestana, setPestana] = useState<Pestana>('activos');
  const { datos, error } = useDatos<CuentaFila[]>(`/api/cuentas?pestana=${pestana}`);
  const { abrir } = usePaneles();
  const [busca, setBusca] = useState('');
  const [altura, setAltura] = useAlturaFila('cuentas');
  const [form, setForm] = useState(false);
  const filas = useMemo(() => {
    const t = busca.trim().toLowerCase();
    return (datos ?? []).filter((c) => !t || c.registro.toLowerCase().includes(t) || (c.cliente_nombre ?? '').toLowerCase().includes(t));
  }, [datos, busca]);
  const grupos = useMemo<Grupo<CuentaFila>[] | undefined>(() => {
    if (pestana === 'todas') return undefined;
    const r: Grupo<CuentaFila>[] = [];
    for (const cu of [...CUADERNOS, null]) {
      const fs = filas.filter((f) => f.cuaderno === cu);
      if (!fs.length) continue;
      r.push({ clave: cu ?? '(vacío)', etiqueta: '📒Cuaderno', valor: cu ? <Pildora valor={cu} /> : <span className="texto-gris">(vacío)</span>, filas: fs });
    }
    return r;
  }, [filas, pestana]);
  return (
    <div className="pagina">
      <Encabezado emoji="💵" nombre="Cuentas">
        <button type="button" className="boton-oscuro" onClick={() => setForm(true)}>
          Nuevo Préstamo
        </button>
      </Encabezado>
      <Pestanas pestanas={PESTANAS} activa={pestana} alCambiar={setPestana}>
        <MenuAltura valor={altura} alCambiar={setAltura} />
        <Busqueda valor={busca} alCambiar={setBusca} marcador="Buscar cuentas" />
      </Pestanas>
      <div className="pagina-cuerpo">
        {error && <div className="error-carga">No se pudieron cargar las cuentas: {error}</div>}
        {datos ? (
          <Grilla
            columnas={COLUMNAS_CUENTAS}
            filas={grupos ? undefined : filas}
            grupos={grupos}
            altura={altura}
            claveEstado={pestana}
            colorBorde={(c) => (c.cuaderno ? COLORES[c.cuaderno].fondo : null)}
            alAbrir={(c, lista) => abrir({ tipo: 'cuenta', id: c.id, lista })}
            vacio="No hay cuentas."
          />
        ) : (
          !error && <div className="cargando-lista">Cargando…</div>
        )}
      </div>
      <Pie>{numero(filas.length)} cuentas</Pie>
      <FormCuenta abierto={form} cerrar={() => setForm(false)} alCrear={(c) => abrir({ tipo: 'cuenta', id: c.id })} />
    </div>
  );
}
