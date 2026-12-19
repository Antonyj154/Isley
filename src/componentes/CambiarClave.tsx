// Cambio de clave del usuario conectado (ruta POST /api/auth/cambiar-clave).
import { useState } from 'react';
import { api } from '../api';
import { Modal } from './ui';

export function CambiarClave({ abierto, cerrar }: { abierto: boolean; cerrar: () => void }) {
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetir, setRepetir] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const salir = () => {
    setActual('');
    setNueva('');
    setRepetir('');
    setMsg(null);
    cerrar();
  };
  const guardar = async () => {
    if (nueva !== repetir) return setMsg({ ok: false, texto: 'Las claves nuevas no coinciden.' });
    if (nueva.length < 8) return setMsg({ ok: false, texto: 'La clave nueva debe tener al menos 8 caracteres.' });
    setOcupado(true);
    try {
      await api.post('/api/auth/cambiar-clave', { clave_actual: actual, clave_nueva: nueva });
      setMsg({ ok: true, texto: 'Clave cambiada.' });
      setActual('');
      setNueva('');
      setRepetir('');
    } catch (e) {
      setMsg({ ok: false, texto: (e as Error).message });
    } finally {
      setOcupado(false);
    }
  };
  return (
    <Modal
      abierto={abierto}
      cerrar={salir}
      ancho={480}
      pie={
        <>
          <span className={msg ? (msg.ok ? 'texto-verde' : 'texto-rojo') : ''}>{msg?.texto}</span>
          <button type="button" className="boton-oscuro" disabled={ocupado || !actual || !nueva} onClick={guardar}>
            Guardar
          </button>
        </>
      }
    >
      <h1 className="modal-titulo">Cambiar clave</h1>
      <hr className="separador" />
      <label className="campo-etiqueta" htmlFor="clave-actual">
        Clave actual
      </label>
      <input id="clave-actual" type="password" className="campo-texto" value={actual} onChange={(e) => setActual(e.target.value)} autoComplete="current-password" />
      <label className="campo-etiqueta" htmlFor="clave-nueva">
        Clave nueva
      </label>
      <input id="clave-nueva" type="password" className="campo-texto" value={nueva} onChange={(e) => setNueva(e.target.value)} autoComplete="new-password" />
      <label className="campo-etiqueta" htmlFor="clave-repetir">
        Repite la clave nueva
      </label>
      <input id="clave-repetir" type="password" className="campo-texto" value={repetir} onChange={(e) => setRepetir(e.target.value)} autoComplete="new-password" />
    </Modal>
  );
}
