import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router';
import { definirAlNoAutorizado } from './api';
import { ProveedorDatos, ProveedorPaneles, ProveedorSesion, usePaneles, usePreferencia, useSesion } from './contexto';
import { BarraLateral } from './componentes/estructura';
import { Paneles } from './paneles/Paneles';
import { Login } from './paginas/Login';
import { Clientes } from './paginas/Clientes';
import { Cuentas } from './paginas/Cuentas';
import { PagosPendientes } from './paginas/PagosPendientes';
import { Tablero } from './paginas/Tablero';
import { Calendario } from './paginas/Calendario';

function Estructura() {
  const { usuario, cargando, salir } = useSesion();
  const { cerrarTodo } = usePaneles();
  const ubicacion = useLocation();
  const [contraida, setContraida] = usePreferencia('lateral-contraida', false);
  const [rutaAnterior, setRutaAnterior] = useState(ubicacion.pathname);
  useEffect(() => definirAlNoAutorizado(() => void salir()), [salir]);
  // Al cambiar de página se cierran los paneles.
  useEffect(() => {
    if (ubicacion.pathname !== rutaAnterior) {
      cerrarTodo();
      setRutaAnterior(ubicacion.pathname);
    }
  }, [ubicacion.pathname, rutaAnterior, cerrarTodo]);
  if (cargando) return <div className="cargando-pantalla">Cargando…</div>;
  if (!usuario) return <Navigate to="/login" replace state={{ desde: ubicacion.pathname + ubicacion.search }} />;
  return (
    <div className={`app${contraida ? ' lateral-oculta' : ''}`}>
      <BarraLateral contraida={contraida} alContraer={setContraida} />
      <main className="principal">
        <Outlet />
      </main>
      <Paneles />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <ProveedorSesion>
        <ProveedorDatos>
          <ProveedorPaneles>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route element={<Estructura />}>
                <Route path="/" element={<Navigate to="/clientes" replace />} />
                <Route path="/clientes" element={<Clientes />} />
                <Route path="/cuentas" element={<Cuentas />} />
                <Route path="/pagos-pendientes" element={<PagosPendientes />} />
                <Route path="/tablero" element={<Tablero />} />
                <Route path="/calendario" element={<Calendario />} />
                <Route path="*" element={<Navigate to="/clientes" replace />} />
              </Route>
            </Routes>
          </ProveedorPaneles>
        </ProveedorDatos>
      </ProveedorSesion>
    </BrowserRouter>
  );
}
