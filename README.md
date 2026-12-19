# El Cuaderno de Isley

Réplica web de la app de Airtable «El Cuaderno de Isley»: préstamos con un interés mensual del 12 %, con estas páginas:
👤Clientes, 💵Cuentas, ⌛Pagos pendientes, 📊Tablero y 📅Calendario.

- **Frontend:** React 19, Vite y TypeScript, en `src/`.
- **API:** Express 5, en `server/`.
- **Código compartido:** reglas, formatos y validación, en `shared/`.
- **Base de datos:** Postgres. En producción es Supabase, accedido solo como Postgres con `pg`. En desarrollo y en los tests es PGlite.
- **Despliegue:** Vercel. El frontend es estático y hay una sola función serverless, `api/index.js`.

## Requisitos

- Node 22 (ver `.nvmrc`).

## Desarrollo local

```powershell
npm install
copy .env.example .env      # y rellena ADMIN_CLAVE_INICIAL con una clave de prueba
npm run seed:dev            # crea la base PGlite en data/pglite y carga los datos anonimizados
npm run dev                 # API en :3001 + Vite en http://localhost:5173
```

- Sin `DATABASE_URL`, todo usa PGlite en `data/pglite`. Para empezar de cero, borra esa carpeta.
- El usuario es `ADMIN_USUARIO`, por defecto `admin`, con la clave `ADMIN_CLAVE_INICIAL`. Esa clave solo se usa al crear el primer usuario.
- Detén `npm run dev` antes de `seed:dev` o `importar`, porque PGlite no admite dos procesos a la vez.

## Scripts

| Script | Qué hace |
|---|---|
| `npm run dev` | API (tsx watch) y Vite |
| `npm run build` | `vite build` y empaquetado de la función (`server/handler.js`, con las migraciones incrustadas) |
| `npm start` | Servidor local de producción: sirve `dist/` y la API en `PORT` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Tests con `node:test` sobre PGlite en memoria, o sobre Postgres si se define `TEST_DATABASE_URL` |
| `npm run verificar` | typecheck, build y tests |
| `npm run seed:dev` | Importa `datos/semillas_dev/` |
| `npm run importar -- <carpeta> [--reemplazar]` | Importa los CSV exportados de Airtable |
| `npm run probar:funcion` | Empaqueta la función de Vercel y la prueba con Node puro |
| `npm run crear-usuario -- <usuario> [--nombre="…"] [--actualizar]` | Crea un usuario o le cambia la clave |

## Variables de entorno

Ver `.env.example` y [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md). **Nunca** subas `.env` ni CSV reales al repositorio.

## Despliegue

Ver [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md).
