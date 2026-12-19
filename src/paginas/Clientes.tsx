// 👤Clientes (§5.2): grilla Nombre / Capital Prestado / Intereses Sumados ▼ / Total, búsqueda y «Añadir cliente».
import { useMemo, useState } from 'react';
import { useDatos, usePaneles } from '../contexto';
import { Busqueda, Encabezado, MenuAltura, Pie, useAlturaFila } from '../componentes/estructura';
import { Grilla, type Columna } from '../componentes/Grilla';
import { FormCliente } from '../paneles/Formularios';
import { dinero, numero } from '../../shared/formato';
import type { ClienteFila } from '../../shared/tipos';

const COLUMNAS: Columna<ClienteFila>[] = [
  {
    clave: 'nombre',
    titulo: 'Nombre',
    ancho: 210,
    celda: (c) => (c.nombre.trim() === '' ? <span className="texto-gris">Cliente sin nombre</span> : c.nombre),
  },
  { clave: 'capital', titulo: 'Capital Prestado', ancho: 149, celda: (c) => dinero(c.capital_prestado) },
  { clave: 'intereses', titulo: 'Intereses Sumados', ancho: 152, orden: 'desc', celda: (c) => dinero(c.intereses_sumados) },
  { clave: 'total', titulo: 'Total', ancho: 122, celda: (c) => dinero(c.total) },
];

export function Clientes() {
  const { datos, error } = useDatos<ClienteFila[]>('/api/clientes');
  const { abrir } = usePaneles();
  const [busca, setBusca] = useState('');
  const [altura, setAltura] = useAlturaFila('clientes');
  const [form, setForm] = useState(false);
  const filas = useMemo(() => {
    const t = busca.trim().toLowerCase();
    return (datos ?? []).filter((c) => !t || c.nombre.toLowerCase().includes(t));
  }, [datos, busca]);
  return (
    <div className="pagina">
      <Encabezado emoji="👤" nombre="Clientes">
        <MenuAltura valor={altura} alCambiar={setAltura} />
        <Busqueda valor={busca} alCambiar={setBusca} marcador="Buscar clientes" />
        <button type="button" className="boton-oscuro" onClick={() => setForm(true)}>
          Añadir cliente
        </button>
      </Encabezado>
      <div className="pagina-cuerpo sin-pestanas">
        {error && <div className="error-carga">No se pudieron cargar los clientes: {error}</div>}
        {datos && (
          <Grilla
            columnas={COLUMNAS}
            filas={filas}
            altura={altura}
            alAbrir={(c, lista) => abrir({ tipo: 'cliente', id: c.id, lista })}
            vacio={busca ? 'Ningún cliente coincide con la búsqueda.' : 'Aún no hay clientes.'}
          />
        )}
        {!datos && !error && <div className="cargando-lista">Cargando…</div>}
      </div>
      <Pie>{numero(filas.length)} clientes</Pie>
      <FormCliente abierto={form} cerrar={() => setForm(false)} alCrear={(c) => abrir({ tipo: 'cliente', id: c.id })} />
    </div>
  );
}
