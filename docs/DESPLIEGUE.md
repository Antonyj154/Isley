# Despliegue: Supabase + Vercel

## 1. Supabase (solo como Postgres)

1. Crea el proyecto en Supabase. Elige una región cercana a `iad1` (EE. UU. Este), que es la región de la función en `vercel.json`.
2. Ve a **Connect → Session pooler** y copia la cadena de conexión: puerto 5432, usuario `postgres.<ref>`. El código también funciona con el Transaction pooler (puerto 6543), porque no usa `SET` de sesión, LISTEN/NOTIFY, locks de sesión ni prepared statements con nombre.
3. No hace falta crear tablas a mano. La app aplica `migraciones/*.sql` en el primer uso de cada instancia:
   - Cada migración va en su propia transacción, con `pg_advisory_xact_lock`.
   - Cada una se registra en `isley_migraciones`.
4. (Opcional) Descarga el certificado CA de Supabase (Database Settings → SSL) y pégalo en `DATABASE_SSL_CA`, con `\n` en lugar de cada salto de línea. Así se verifica la cadena del certificado. Sin él, la conexión va cifrada, pero sin verificar la cadena.
5. Todas las tablas tienen RLS activado y no tienen políticas, así que la API pública de Supabase (anon/authenticated) no puede leer nada. La app no usa supabase-js.

## 2. Vercel

1. Importa el repositorio en Vercel. `vercel.json` ya define estos valores, así que no cambies nada en la configuración del proyecto:
   - Framework Vite.
   - `npm ci --include=dev`.
   - `npm run build`.
   - Salida en `dist`.
   - Rewrites de `/api/*` a `/api?__ruta=…`.
   - Cabeceras de seguridad y CSP.
2. Configura las variables de entorno para **Production** y **Preview**:

| Variable | Valor |
|---|---|
| `DATABASE_URL` | Cadena del Session pooler de Supabase (`postgresql://postgres.<ref>:<clave>@aws-…pooler.supabase.com:5432/postgres`) |
| `DATABASE_SSL_CA` | (Opcional) Certificado CA en PEM, con `\n` |
| `DATABASE_POOL_MAX` | `1` (si no se define, se usa 1 en Vercel) |
| `ADMIN_USUARIO` | Usuario inicial, p. ej. `admin` |
| `ADMIN_CLAVE_INICIAL` | Clave inicial del administrador. Solo se usa si la tabla `usuarios` está vacía. |
| `SESION_HORAS` | `12` |
| `NODE_ENV` | `production` |
| `ZONA_HORARIA` | Déjala vacía. «Hoy» siempre se calcula en `America/Guayaquil` (ver CAMBIOS.md). |

No hace falta definir `COOKIE_SECURE`, `TRUST_PROXY`, `DB_PATH`, `DATABASE_SSL` ni `PORT` en Vercel.

3. Despliega. En la primera petición, la función:
   - Aplica las migraciones.
   - Crea el administrador.
4. Entra con el administrador, abre el menú del usuario en la barra lateral y usa **Cambiar clave**.
5. Si no defines `ADMIN_CLAVE_INICIAL`, la app genera una clave temporal que aparece **solo** en los logs de la función (Vercel → Logs). Nunca se devuelve por la API.

## 3. Cargar los datos reales

Hazlo desde tu computadora, nunca desde el repositorio. Los CSV reales no se suben:

```powershell
$env:DATABASE_URL = "<cadena del Session pooler>"
node scripts/importar_airtable.mjs "C:\ruta\a\la\exportacion"
```

- La carpeta debe tener `clientes.csv`, `cuentas.csv` y `pagos.csv`, exportados de Airtable con las columnas de `datos/semillas_dev/`.
- Antes de importar, el importador aplica las migraciones pendientes.
- Es idempotente: hace un upsert por `airtable_id`.
- `--reemplazar` vacía clientes, cuentas y pagos antes de importar. Los usuarios y las sesiones se conservan.
- Al terminar, muestra los conteos y avisa de pagos sin cuenta o cuentas sin moneda.

## 4. Usuarios adicionales

```powershell
$env:DATABASE_URL = "<cadena>"
node scripts/crear-usuario.mjs mama --nombre="Mamá"
```

Pide la clave por consola. `--actualizar` cambia la clave de un usuario que ya existe. No hay registro público.

## 5. Antes de publicar

- El CI (`.github/workflows/ci.yml`) debe estar en verde. Ejecuta:
  - typecheck;
  - build;
  - tests con PGlite;
  - tests con Postgres 17;
  - la prueba de la función empaquetada.
- En local, `npm run verificar` y `npm run probar:funcion` deben pasar.
