// Los tres formularios (§7): Crear Nuevo Cliente, Crear Nueva Cuenta y Agregar Pago.
import { useState, type ReactNode } from 'react';
import { Info, RotateCcw } from 'lucide-react';
import { api } from '../api';
import { useRefrescar, useSesion } from '../contexto';
import { Modal } from '../componentes/ui';
import { CampoFecha, Desplegable, SelectorCliente, leerMonto } from '../componentes/campos';
import { Vinculo } from '../componentes/ui';
import { CUADERNOS, MONEDAS, type Cuaderno, type Moneda } from '../../shared/opciones';
import type { ClienteDetalle, CuentaDetalle, PagoFila } from '../../shared/tipos';

function Obligatorio() {
  return <span className="asterisco">*</span>;
}

function PieFormulario({
  ayuda,
  limpiar,
  crear,
  puedeCrear,
  ocupado,
  error,
}: {
  ayuda?: ReactNode;
  limpiar: () => void;
  crear: () => void;
  puedeCrear: boolean;
  ocupado: boolean;
  error: string | null;
}) {
  return (
    <>
      <button type="button" className="boton-limpiar" onClick={limpiar}>
        <RotateCcw size={14} /> Limpiar formulario
      </button>
      <div className="pie-acciones">
        <div className="pie-ayuda">
          {error ? (
            <span className="texto-rojo">{error}</span>
          ) : (
            ayuda &&
            !puedeCrear && (
              <>
                <Info size={14} /> {ayuda}
              </>
            )
          )}
        </div>
        <button type="button" className="boton-oscuro" disabled={!puedeCrear || ocupado} onClick={crear}>
          Crear
        </button>
      </div>
    </>
  );
}

// ---------- Crear Nuevo Cliente ----------
export function FormCliente({ abierto, cerrar, alCrear }: { abierto: boolean; cerrar: () => void; alCrear?: (c: ClienteDetalle) => void }) {
  const refrescar = useRefrescar();
  const [nombre, setNombre] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const salir = () => {
    setNombre('');
    setError(null);
    cerrar();
  };
  const crear = async () => {
    setOcupado(true);
    setError(null);
    try {
      const c = await api.post<ClienteDetalle>('/api/clientes', { nombre });
      refrescar();
      alCrear?.(c);
      salir();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  };
  return (
    <Modal
      abierto={abierto}
      cerrar={salir}
      clase="modal-formulario"
      pie={
        <PieFormulario
          ayuda="Completa al menos un campo para añadir este cliente."
          limpiar={() => setNombre('')}
          crear={crear}
          puedeCrear={nombre.trim() !== ''}
          ocupado={ocupado}
          error={error}
        />
      }
    >
      <div className="modal-detalles">Detalles</div>
      <h1 className="modal-titulo">Crear Nuevo Cliente</h1>
      <hr className="separador" />
      <label className="campo-etiqueta" htmlFor="f-nombre">
        Nombre
      </label>
      <input
        id="f-nombre"
        className="campo-texto"
        value={nombre}
        autoFocus
        onChange={(e) => setNombre(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && nombre.trim() && crear()}
      />
    </Modal>
  );
}

// ---------- Crear Nueva Cuenta ----------
export function FormCuenta({ abierto, cerrar, alCrear }: { abierto: boolean; cerrar: () => void; alCrear?: (c: CuentaDetalle) => void }) {
  const refrescar = useRefrescar();
  const { hoy } = useSesion();
  const inicial = () => ({
    cuaderno: null as Cuaderno | null,
    cliente: null as { id: number; nombre: string } | null,
    fecha: hoy as string | null,
    moneda: 'Pesos' as Moneda | null,
    prestamo: '',
  });
  const [f, setF] = useState(inicial);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [intentado, setIntentado] = useState(false);
  const monto = leerMonto(f.prestamo);
  const valido = !!f.cuaderno && !!f.cliente && !!f.fecha && !!f.moneda && monto !== null;
  const salir = () => {
    setF(inicial());
    setError(null);
    setIntentado(false);
    cerrar();
  };
  const crear = async () => {
    setIntentado(true);
    if (!valido) {
      setError('Completa los campos obligatorios.');
      return;
    }
    setOcupado(true);
    setError(null);
    try {
      const c = await api.post<CuentaDetalle>('/api/cuentas', {
        cuaderno: f.cuaderno,
        cliente_id: f.cliente!.id,
        fecha_prestamo: f.fecha,
        moneda: f.moneda,
        prestamo: monto,
      });
      refrescar();
      alCrear?.(c);
      salir();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  };
  const falta = (v: unknown) => intentado && (v === null || v === '' || v === undefined);
  return (
    <Modal
      abierto={abierto}
      cerrar={salir}
      clase="modal-formulario"
      pie={
        <PieFormulario
          limpiar={() => {
            setF(inicial());
            setIntentado(false);
            setError(null);
          }}
          crear={crear}
          puedeCrear
          ocupado={ocupado}
          error={error}
        />
      }
    >
      <h1 className="modal-titulo">Crear Nueva Cuenta</h1>
      <hr className="separador" />
      <div className={`campo${falta(f.cuaderno) ? ' con-error' : ''}`}>
        <label className="campo-etiqueta" htmlFor="f-cuaderno">
          📒Cuaderno
          <Obligatorio />
        </label>
        <Desplegable
          id="f-cuaderno"
          valor={f.cuaderno}
          opciones={CUADERNOS}
          marcador="Selecciona una opción"
          alCambiar={(v) => setF({ ...f, cuaderno: v as Cuaderno })}
        />
      </div>
      <div className="fila-campos">
        <div className={`campo${falta(f.cliente) ? ' con-error' : ''}`}>
          <label className="campo-etiqueta" htmlFor="f-cliente">
            Cliente
            <Obligatorio />
          </label>
          {f.cliente ? (
            <div className="cliente-elegido">
              <Vinculo texto={f.cliente.nombre} sinNombre="Cliente sin nombre" />
              <button type="button" className="boton-texto pequeno" onClick={() => setF({ ...f, cliente: null })}>
                Quitar
              </button>
            </div>
          ) : (
            <SelectorCliente id="f-cliente" alElegir={(c) => setF({ ...f, cliente: c })} />
          )}
        </div>
        <div className={`campo${falta(f.fecha) ? ' con-error' : ''}`}>
          <label className="campo-etiqueta" htmlFor="f-fecha">
            Fecha Préstamo
            <Obligatorio />
          </label>
          <CampoFecha id="f-fecha" valor={f.fecha} alCambiar={(v) => setF({ ...f, fecha: v })} ancho={254} />
        </div>
      </div>
      <div className="fila-campos">
        <div className={`campo${falta(f.moneda) ? ' con-error' : ''}`}>
          <label className="campo-etiqueta" htmlFor="f-moneda">
            Moneda
            <Obligatorio />
          </label>
          <Desplegable id="f-moneda" valor={f.moneda} opciones={MONEDAS} alCambiar={(v) => setF({ ...f, moneda: v as Moneda })} />
        </div>
        <div className={`campo${intentado && monto === null ? ' con-error' : ''}`}>
          <label className="campo-etiqueta" htmlFor="f-prestamo">
            Préstamo
            <Obligatorio />
          </label>
          <input
            id="f-prestamo"
            className="campo-texto"
            inputMode="decimal"
            value={f.prestamo}
            onChange={(e) => setF({ ...f, prestamo: e.target.value })}
          />
        </div>
      </div>
    </Modal>
  );
}

// ---------- Agregar Pago ----------
export function FormPago({
  abierto,
  cerrar,
  cuentaId,
  alCrear,
}: {
  abierto: boolean;
  cerrar: () => void;
  cuentaId: number;
  alCrear?: (p: PagoFila) => void;
}) {
  const refrescar = useRefrescar();
  const [fecha, setFecha] = useState<string | null>(null);
  const [notas, setNotas] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [intentado, setIntentado] = useState(false);
  const salir = () => {
    setFecha(null);
    setNotas('');
    setError(null);
    setIntentado(false);
    cerrar();
  };
  const crear = async () => {
    setIntentado(true);
    if (!fecha) {
      setError('Completa los campos obligatorios.');
      return;
    }
    setOcupado(true);
    setError(null);
    try {
      const p = await api.post<PagoFila>(`/api/cuentas/${cuentaId}/pagos`, { fecha_pago: fecha, notas });
      refrescar();
      alCrear?.(p);
      salir();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
    }
  };
  return (
    <Modal
      abierto={abierto}
      cerrar={salir}
      clase="modal-formulario"
      pie={
        <PieFormulario
          limpiar={() => {
            setFecha(null);
            setNotas('');
            setIntentado(false);
            setError(null);
          }}
          crear={crear}
          puedeCrear
          ocupado={ocupado}
          error={error}
        />
      }
    >
      <h1 className="modal-titulo">Agregar Pago</h1>
      <p className="modal-descripcion">
        Agregue la fecha del siguiente pago de intereses.
        <br />
        El monto se calculará automáticamente
      </p>
      <hr className="separador" />
      <div className={`campo${intentado && !fecha ? ' con-error' : ''}`}>
        <label className="campo-etiqueta" htmlFor="f-fecha-pago">
          Fecha de pago
          <Obligatorio />
        </label>
        <CampoFecha id="f-fecha-pago" valor={fecha} alCambiar={setFecha} grande ancho={397} />
      </div>
      <label className="campo-etiqueta" htmlFor="f-notas">
        Notas
      </label>
      <textarea id="f-notas" className="campo-texto campo-notas" value={notas} onChange={(e) => setNotas(e.target.value)} />
    </Modal>
  );
}
