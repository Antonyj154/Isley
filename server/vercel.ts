// Punto de entrada de la función serverless de Vercel (se empaqueta en server/handler.js).
import type { IncomingMessage, ServerResponse } from 'node:http';
import migracionesEmbebidas from 'migraciones-embebidas';
import { crearApp } from './app';
import { leerConfig } from './config';
import { inicializadorUnico, inicializarDb } from './estado';
import { restaurarRuta } from './ruta';

export { restaurarRuta };

const cfg = leerConfig();
const obtenerDb = inicializadorUnico(() => inicializarDb(cfg, migracionesEmbebidas));
const app = crearApp({ cfg, obtenerDb });

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  req.url = restaurarRuta(req.url);
  app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
