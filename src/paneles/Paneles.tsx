// Pinta la pila de paneles abiertos (el de arriba a la derecha; los de abajo asoman 24 px).
import { usePaneles } from '../contexto';
import { PanelCliente } from './PanelCliente';
import { PanelCuenta } from './PanelCuenta';
import { PanelPago } from './PanelPago';

export function Paneles() {
  const { pila } = usePaneles();
  // Solo se pintan los dos de arriba: suficiente para ver que hay uno debajo.
  const visibles = pila.slice(-2);
  const base = pila.length - visibles.length;
  return (
    <>
      {visibles.map((e, k) => {
        const i = base + k;
        const esTope = i === pila.length - 1;
        const nivel = pila.length - 1 - i;
        const props = { entrada: e, nivel, esTope };
        const clave = `${i}-${e.tipo}`;
        if (e.tipo === 'cliente') return <PanelCliente key={clave} {...props} />;
        if (e.tipo === 'cuenta') return <PanelCuenta key={clave} {...props} />;
        return <PanelPago key={clave} {...props} />;
      })}
    </>
  );
}
