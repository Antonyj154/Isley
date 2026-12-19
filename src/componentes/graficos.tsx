// Gráficos de barras sin librerías externas (compatibles con la CSP).
import { dinero } from '../../shared/formato';

/** Paso «bonito» para las marcas del eje: 1, 2, 2.5, 5 × 10^n. */
export function pasoBonito(max: number, marcas = 5): number {
  if (max <= 0) return 1;
  const bruto = max / marcas;
  const pot = Math.pow(10, Math.floor(Math.log10(bruto)));
  for (const m of [1, 2, 2.5, 5, 10]) if (bruto <= m * pot) return m * pot;
  return 10 * pot;
}

export interface Segmento {
  clave: string;
  valor: number;
  color: string;
}

export interface Barra {
  etiqueta: string;
  /** Etiqueta del eje (puede omitirse en barras alternas). */
  mostrarEtiqueta?: boolean;
  segmentos: Segmento[];
  total: number;
}

/** Barras horizontales apiladas (📊Tablero): una fila por mes, total al final. */
export function BarrasHorizontales({ barras, altoFila = 11.4, grosor = 8 }: { barras: Barra[]; altoFila?: number; grosor?: number }) {
  const max = Math.max(0, ...barras.map((b) => b.total));
  const paso = pasoBonito(max, 14);
  const tope = Math.max(paso, Math.ceil(max / paso) * paso);
  const marcas = Array.from({ length: Math.round(tope / paso) + 1 }, (_, i) => i * paso);
  return (
    <div className="barras-h">
      <div className="barras-h-cuerpo">
        <div className="barras-h-rejilla">
          {marcas.map((m) => (
            <span key={m} style={{ left: `${(m / tope) * 100}%` }} />
          ))}
        </div>
        {barras.map((b, i) => (
          <div key={i} className="barras-h-fila" style={{ height: altoFila }}>
            <span className="barras-h-etiqueta">{b.mostrarEtiqueta === false ? '' : b.etiqueta}</span>
            <div className="barras-h-pista">
              <div className="barras-h-barra" style={{ width: `${(b.total / tope) * 100}%`, height: grosor }} title={`${b.etiqueta}: ${dinero(b.total)}`}>
                {b.segmentos
                  .filter((s) => s.valor > 0)
                  .map((s) => (
                    <span key={s.clave} style={{ flexGrow: s.valor, background: s.color }} title={`${s.clave}: ${dinero(s.valor)}`} />
                  ))}
              </div>
              <span className="barras-h-total">{dinero(b.total)}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="barras-h-eje">
        <span className="barras-h-etiqueta" />
        <div className="barras-h-eje-marcas">
          {marcas.map((m) => (
            <span key={m} style={{ left: `${(m / tope) * 100}%` }}>
              {dinero(m)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Barras verticales apiladas (panel de cliente): eje X = Fecha Préstamo. */
export function BarrasVerticales({
  barras,
  leyenda,
  tituloLeyenda,
  alto = 230,
}: {
  barras: Barra[];
  leyenda: { clave: string; color: string }[];
  tituloLeyenda: string;
  alto?: number;
}) {
  const max = Math.max(0, ...barras.map((b) => b.total));
  const paso = pasoBonito(max, 4);
  const tope = Math.max(paso, Math.ceil((max * 1.12) / paso) * paso);
  const marcas = Array.from({ length: Math.round(tope / paso) + 1 }, (_, i) => i * paso).reverse();
  return (
    <div className="barras-v">
      <div className="barras-v-leyenda">
        <div className="barras-v-leyenda-titulo">{tituloLeyenda}</div>
        {leyenda.map((l) => (
          <span key={l.clave} className="barras-v-leyenda-item">
            <span className="punto" style={{ background: l.color }} />
            {l.clave}
          </span>
        ))}
      </div>
      <div className="barras-v-area" style={{ height: alto }}>
        <div className="barras-v-eje-y">
          {marcas.map((m) => (
            <span key={m} style={{ bottom: `${(m / tope) * 100}%` }}>
              {dinero(m)}
            </span>
          ))}
        </div>
        <div className="barras-v-lienzo">
          {marcas.map((m) => (
            <span key={m} className="barras-v-linea" style={{ bottom: `${(m / tope) * 100}%` }} />
          ))}
          <div className="barras-v-barras">
            {barras.map((b, i) => (
              <div key={i} className="barras-v-columna" title={`${b.etiqueta}: ${dinero(b.total)}`}>
                <span className="barras-v-total" style={{ bottom: `calc(${(b.total / tope) * 100}% + 4px)` }}>
                  {dinero(b.total)}
                </span>
                <div className="barras-v-pila" style={{ height: `${(b.total / tope) * 100}%` }}>
                  {b.segmentos
                    .filter((s) => s.valor > 0)
                    .map((s) => (
                      <span key={s.clave} style={{ flexGrow: s.valor, background: s.color }} />
                    ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="barras-v-eje-x">
        {barras.map((b, i) => (
          <span key={i}>{b.etiqueta}</span>
        ))}
      </div>
    </div>
  );
}
