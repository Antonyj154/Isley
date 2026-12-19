// Panel «Detalle de Cuenta» (§5.3): todos los campos editables salvo 🤖InterésAuto,
// tarjetas de pagos con la casilla Pagado, «Agregar pago» y «Suma de Intereses pagados».
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../api';
import { useDatos, usePaneles, useRefrescar, type EntradaPanel } from '../contexto';
import { MarcoPanel, CargandoPanel } from './Marco';
import { Confirmar, Pildora, Pulgar, ValorKpi, Vinculo, useAviso } from '../componentes/ui';
import { CampoDinero, CampoFecha, Desplegable, SelectorCliente } from '../componentes/campos';
import { FormPago } from './Formularios';
import { CUADERNOS, ESTADOS_PRESTAMO, MONEDAS } from '../../shared/opciones';
import { dinero, fechaMDA } from '../../shared/formato';
import type { EditarCuenta } from '../../shared/esquemas';
import type { CuentaDetalle as Detalle, PagoFila } from '../../shared/tipos';

export function TarjetaPago({ p, alAbrir, alMarcar }: { p: PagoFila; alAbrir: () => void; alMarcar: (v: boolean) => void }) {
  return (
    <div className="tarjeta tarjeta-pago" role="button" tabIndex={0} onClick={alAbrir} onKeyDown={(e) => e.key === 'Enter' && alAbrir()}>
      <div className="tarjeta-titulo">{fechaMDA(p.fecha_pago)}</div>
      <div className="tarjeta-valores">
        <div>
          <div className="mini-etiqueta">Interés</div>
          <div className="mini-valor">{p.interes == null ? '' : dinero(p.interes)}</div>
        </div>
        <div>
          <div className="mini-etiqueta">Pagado</div>
          <div className="mini-valor">
            <Pulgar marcado={p.pagado} alCambiar={alMarcar} />
          </div>
        </div>
        <div>
          <div className="mini-etiqueta">Estado de pago</div>
          <div className="mini-valor">
            <Pildora valor={p.estado_pago} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function PanelCuenta({ entrada, nivel, esTope }: { entrada: EntradaPanel; nivel: number; esTope: boolean }) {
  const { datos, error } = useDatos<Detalle>(`/api/cuentas/${entrada.id}`);
  const refrescar = useRefrescar();
  const { abrir, cerrar } = usePaneles();
  const [aviso, avisar] = useAviso();
  const [borrar, setBorrar] = useState(false);
  const [formPago, setFormPago] = useState(false);

  const guardar = async (cambios: Partial<EditarCuenta>) => {
    try {
      await api.patch<Detalle>(`/api/cuentas/${entrada.id}`, cambios);
    } catch (e) {
      avisar(`No se guardó: ${(e as Error).message}`);
    } finally {
      refrescar();
    }
  };
  const marcarPago = async (p: PagoFila, pagado: boolean) => {
    try {
      await api.patch(`/api/pagos/${p.id}`, { pagado });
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
  const c = datos;
  const idsPagos = c.pagos.map((p) => p.id);
  return (
    <MarcoPanel entrada={entrada} nivel={nivel} esTope={esTope} imprimible>
      <div className="panel-contenido">
        <div className="panel-titulo-fila">
          <h1 className="panel-titulo">{c.registro || 'Registro sin nombre'}</h1>
          <button type="button" className="boton-rojo" onClick={() => setBorrar(true)}>
            Eliminar cuenta
          </button>
        </div>
        <hr className="separador" />

        <div className="campo">
          <div className="campo-etiqueta">Estado Prestamo</div>
          <Desplegable
            variante="barra"
            valor={c.estado_prestamo}
            opciones={ESTADOS_PRESTAMO}
            marcador="Selecciona una opción"
            alCambiar={(v) => guardar({ estado_prestamo: v as EditarCuenta['estado_prestamo'] })}
          />
        </div>

        <div className="campo">
          <div className="campo-etiqueta">Cliente</div>
          {c.cliente ? (
            <div
              className="tarjeta tarjeta-cliente"
              role="button"
              tabIndex={0}
              onClick={() => abrir({ tipo: 'cliente', id: c.cliente!.id }, true)}
              onKeyDown={(e) => e.key === 'Enter' && abrir({ tipo: 'cliente', id: c.cliente!.id }, true)}
            >
              <div className="tarjeta-titulo">{c.cliente.nombre.trim() || 'Cliente sin nombre'}</div>
              <div className="tarjeta-valores dos">
                <div>
                  <div className="mini-etiqueta">Cuentas</div>
                  <div className="mini-valor vinculos-fila">
                    {c.cliente.cuentas.map((x) => (
                      <Vinculo key={x.id} texto={x.registro} />
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mini-etiqueta">Capital Prestado</div>
                  <div className="mini-valor">{dinero(c.cliente.capital_prestado)}</div>
                </div>
              </div>
              <button
                type="button"
                className="tarjeta-quitar"
                onClick={(e) => {
                  e.stopPropagation();
                  guardar({ cliente_id: null });
                }}
              >
                Quitar
              </button>
            </div>
          ) : (
            <SelectorCliente alElegir={(k) => guardar({ cliente_id: k.id })} />
          )}
        </div>

        <div className="fila-campos">
          <div className="campo">
            <div className="campo-etiqueta">Fecha Préstamo</div>
            <CampoFecha grande valor={c.fecha_prestamo} alCambiar={(v) => v && guardar({ fecha_prestamo: v })} />
          </div>
          <div className="campo">
            <div className="campo-etiqueta">📒Cuaderno</div>
            <Desplegable valor={c.cuaderno} opciones={CUADERNOS} alCambiar={(v) => guardar({ cuaderno: v as EditarCuenta['cuaderno'] })} />
          </div>
        </div>

        <div className="fila-campos tres">
          <div className="campo">
            <div className="campo-etiqueta">Moneda</div>
            <Desplegable valor={c.moneda} opciones={MONEDAS} alCambiar={(v) => guardar({ moneda: v as EditarCuenta['moneda'] })} />
          </div>
          <div className="campo">
            <div className="campo-etiqueta">Préstamo</div>
            <CampoDinero grande valor={c.prestamo} alCambiar={(n) => n !== null && guardar({ prestamo: n })} />
          </div>
          <div className="campo">
            <div className="campo-etiqueta">🤖InterésAuto</div>
            <div className="valor-lectura">{dinero(c.interes_auto)}</div>
          </div>
        </div>
      </div>

      <div className="panel-seccion-gris">
        <h2 className="panel-subtitulo">Pagos de intereses mensuales de esta cuenta:</h2>
        <div className="pagos-columnas">
          <div className="pagos-etiqueta">Pagos de intereses:</div>
          <div className="pagos-lista">
            {c.pagos.map((p) => (
              <TarjetaPago
                key={p.id}
                p={p}
                alAbrir={() => abrir({ tipo: 'pago', id: p.id, lista: idsPagos }, true)}
                alMarcar={(v) => marcarPago(p, v)}
              />
            ))}
            <button type="button" className="boton-borde boton-anadir" onClick={() => setFormPago(true)}>
              <Plus size={14} /> Agregar pago
            </button>
          </div>
        </div>
      </div>

      <div className="panel-contenido">
        <h2 className="panel-subtitulo">Suma de Intereses pagados</h2>
        <div className="caja-verde">
          <ValorKpi valor={c.suma_intereses_pagados} tamano={40} />
        </div>
      </div>

      <FormPago abierto={formPago} cerrar={() => setFormPago(false)} cuentaId={c.id} />
      <Confirmar
        abierto={borrar}
        cerrar={() => setBorrar(false)}
        titulo="¿Eliminar esta cuenta?"
        texto={`Se eliminará «${c.registro}»${c.pagos.length === 0 ? '' : c.pagos.length === 1 ? ' y su pago' : ` y sus ${c.pagos.length} pagos`}. Esta acción no se puede deshacer.`}
        boton="Eliminar cuenta"
        alConfirmar={async () => {
          try {
            await api.del(`/api/cuentas/${c.id}`);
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
