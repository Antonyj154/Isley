// Pantalla de inicio de sesión: sencilla, con el nombre y el verde de la barra lateral.
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { BookOpen } from 'lucide-react';
import { api } from '../api';
import { useSesion } from '../contexto';
import type { Usuario } from '../../shared/tipos';

export function Login() {
  const { usuario, cargando, entrar } = useSesion();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const [u, setU] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const desde = (ubicacion.state as { desde?: string } | null)?.desde || '/clientes';
  if (!cargando && usuario) return <Navigate to={desde} replace />;
  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setOcupado(true);
    setError(null);
    try {
      const r = await api.post<{ usuario: Usuario }>('/api/auth/login', { usuario: u, clave });
      entrar(r.usuario);
      navegar(desde, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setOcupado(false);
    }
  };
  return (
    <div className="login">
      <form className="login-caja" onSubmit={enviar}>
        <div className="login-marca">
          <BookOpen size={26} />
          <div>
            El Cuaderno de
            <br />
            Isley
          </div>
        </div>
        <h1 className="login-titulo">Iniciar sesión</h1>
        <label className="campo-etiqueta" htmlFor="login-usuario">
          Usuario
        </label>
        <input id="login-usuario" className="campo-texto" autoComplete="username" autoFocus value={u} onChange={(e) => setU(e.target.value)} />
        <label className="campo-etiqueta" htmlFor="login-clave">
          Clave
        </label>
        <input
          id="login-clave"
          className="campo-texto"
          type="password"
          autoComplete="current-password"
          value={clave}
          onChange={(e) => setClave(e.target.value)}
        />
        {error && <div className="login-error">{error}</div>}
        <button type="submit" className="boton-verde" disabled={ocupado || !u || !clave}>
          {ocupado ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
