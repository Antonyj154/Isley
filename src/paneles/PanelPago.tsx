// Panel «Detalle de Pago de interés» (§5.6): fecha editable, Pagado editable, Notas editables.
import { useEffect, useState } from 'react';
import { api } from '../api';
import { useDatos, usePaneles, useRefrescar, type EntradaPanel } from '../contexto';
import { MarcoPanel, CargandoPanel } from './Marco';
import { Confirmar, Pulgar, useAviso } from '../componentes/ui';
import { CampoFecha } from '../componentes/campos';
import { colorDe } from '../../shared/opciones';
import { dinero } from '../../shared/formato';
import type { PagoFila } from '../../shared/tipos';

export function PanelPago({ entrada, nivel, esTope }: { entrada: EntradaPanel; nivel: number; esTope: boolean }) {
  const { datos, error } = useDatos<PagoFila>(`/api/pagos/${entrada.id}`);
  const refrescar = useRefrescar();
  const { cerrar } = usePaneles();
  const [aviso, avisar] = useAviso();
  const [borrar, setBorrar] = useState(false);
  const [notas, setNotas] = useState('');
  useEffect(() => setNotas(datos?.notas ?? ''), [datos?.notas, datos?.id]);

  const guardar = async (cambios: Partial<Pick<PagoFila, 'fecha_pago' | 'pagado' | 'notas'>>) => {
    try {
      await api.patch(`/api/pagos/${entrada.id}`, cambios);
    } catch (e) {
      avisar(`No se guardó: ${(e as Error).message}`);
    } finally {
      refrescar();
    }
  };

  if (!datos)
    return (
      <MarcoPanel entrada={entrada} nivel={nivel} esTope={esTope} imprimible>
        <CargandoPanel error={error} />
      </MarcoPanel>
    );
  const p = datos;
  const color = colorDe(p.estado_pago);
  return (
    <MarcoPanel entrada={entrada} nivel={nivel} esTope={esTope} imprimible>
      <div className="panel-contenido">
        <div className="panel-titulo-fila">
          <div className="titulo-fecha">
            <CampoFecha grande valor={p.fecha_pago} alCambiar={(v) => v && guardar({ fecha_pago: v })} />
          </div>
          <button type="button" className="boton-rojo" onClick={() => setBorrar(true)}>
            Eliminar pago
          </button>
        </div>
        <hr className="separador" />
        <div className="fila-campos tres pago">
          <div className="campo">
            <div className="campo-etiqueta">Estado de pago</div>
            <div className="barra-lectura" style={{ background: color?.fondo, color: color?.texto }}>
              {p.estado_pago}
            </div>
          </div>
          <div className="campo">
            <div className="campo-etiqueta">Pagado</div>
            <Pulgar grande marcado={p.pagado} alCambiar={(v) => guardar({ pagado: v })} />
          </div>
          <div className="campo">
            <div className="campo-etiqueta">Interés</div>
            <div className="valor-lectura mediano">{p.interes == null ? '' : dinero(p.interes)}</div>
          </div>
        </div>
        <div className="campo">
          <label className="campo-etiqueta" htmlFor={`notas-${p.id}`}>
            Notas
          </label>
          <textarea
            id={`notas-${p.id}`}
            className="campo-texto campo-notas"
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            onBlur={() => {
              const nueva = notas.trim() === '' ? null : notas;
              if (nueva !== (p.notas ?? null)) guardar({ notas: nueva });
            }}
          />
        </div>
      </div>
      <Confirmar
        abierto={borrar}
        cerrar={() => setBorrar(false)}
        titulo="¿Eliminar este pago?"
        texto="Se eliminará este pago. Esta acción no se puede deshacer."
        boton="Eliminar pago"
        alConfirmar={async () => {
          try {
            await api.del(`/api/pagos/${p.id}`);
            setBorrar(false);
            cerrar();
          } catch (e) {
            avisar(`No se eliminó: ${(e as Error).message}`);
          } finally {
            refrescar();
          }
        }}
      />
      {aviso}
    </MarcoPanel>
  );
}
