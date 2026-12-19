# CAMBIOS: réplica web de «El Cuaderno de Isley»

## 1. Qué se construyó

**Común a todas las páginas**

- **Inicio de sesión** propio: usuario y clave. Sin sesión, la API responde 401 y la app muestra la pantalla de login verde.
- **Barra lateral** verde con las páginas en el orden del original. Al pie tiene el usuario y estas opciones:
  - «Cambiar clave»;
  - «Cerrar sesión»;
  - el botón «<<» para contraer la barra.
- **En el celular**, la barra lateral se abre con un botón de menú.
- **Encabezado** «Interfaz › página».
- **Grillas** que no se editan en línea:
  - se pueden agrupar;
  - tienen el menú «Altura de fila» (Corta, Mediana, Alta, Extra alta);
  - tienen búsqueda;
  - al pasar el ratón por una fila aparece «Abrir ›»;
  - muestran un pie con el conteo.
- **Paneles laterales** apilados, reflejados en la URL (`?registro=…`). Su barra tiene:
  - ∧ ∨ para moverse entre registros;
  - imprimir;
  - copiar enlace;
  - ⤢ para ampliar;
  - ✕ y la tecla Escape para cerrar.
- **Píldoras** con los colores y emojis de §3.3.
- **Formatos:** dinero `$1,234`, fechas m/d/aaaa y Registro dd/mm/aaaa.

**Por página**

- **👤Clientes:**
  - Grilla con Nombre, Capital Prestado, Intereses Sumados (▼) y Total.
  - «Añadir cliente» abre el modal «Crear Nuevo Cliente».
  - Panel de cliente:
    - Nombre editable.
    - 4 KPI 2 × 2 (durazno para pesos, verde para dólares). Cada uno tiene ↗, que abre su vista ampliada con Filtrar/Ordenar.
    - «Todas las Cuentas ACTIVAS», con tarjetas.
    - Gráfico de barras por Estado Prestamo, también ampliable.
- **💵Cuentas:**
  - Pestañas Prestamos Activos, Prestamos Cerrados y Todas las cuentas.
  - Agrupación por 📒Cuaderno con su barra de color.
  - «Nuevo Préstamo».
  - Panel de cuenta:
    - Estado Prestamo, Cliente, Fecha Préstamo, 📒Cuaderno, Moneda y Préstamo editables.
    - 🤖InterésAuto de solo lectura.
    - Tarjetas de pagos con la casilla Pagado.
    - «Agregar pago».
    - «Suma de Intereses pagados».
    - «Eliminar cuenta», con confirmación; también borra los pagos.
- **⌛Pagos pendientes:**
  - Pestañas Intereses Atrasados y Todos los pagos, agrupadas por Estado de pago.
  - Un clic en una fila abre la cuenta vinculada.
  - Menú ⋯ con impresión.
- **📊Tablero:**
  - «Cuentas Generales» tiene:
    - Pesos, Dólares y Todas las cuentas;
    - 15 KPI, con las etiquetas y los colores de cada fila;
    - barras horizontales apiladas por mes y cuaderno, con totales.
  - «Prestamos por cuaderno» tiene:
    - chips de Moneda, 📒Cuaderno (multiselección) y Estado Prestamo;
    - KPI Prestado y Suma;
    - una grilla;
    - una «Tabla dinámica» con conteo por cliente, ampliable.
- **📅Calendario:**
  - Pestañas Sólo Pagos Pendientes y Todos los pagos.
  - Controles:
    - ‹ › y «Hoy»;
    - selector de mes;
    - escala (día, 3 días, semana, 2 semanas, mes, personalizado);
    - fines de semana (mostrar, contraer, ocultar).
  - Eventos «Cliente · $Interés» con el color de su Estado de pago, y «+N más».
  - El popover es de solo lectura; ⤢ abre el panel «Detalle de Pago», que tiene:
    - fecha editable;
    - Pagado;
    - Notas;
    - «Eliminar pago».
  - «Ver pagos» abre una lista lateral.

**Formularios**

- Crear Nuevo Cliente, Crear Nueva Cuenta y Agregar Pago.
- Tienen «Limpiar formulario», «Crear» y los textos de ayuda del original.
- Marcan con asterisco los campos obligatorios.
- Crear Nueva Cuenta trae estos valores por defecto: Fecha = hoy, Moneda = Pesos.

**Impresión**

- Se imprime la página o el panel abierto, con `window.print`.
- La opción «Imprimir todos los pagos» está desactivada y muestra el aviso del original.

## 2. Cómo ejecutarlo y probarlo

```powershell
npm install
copy .env.example .env      # pon una clave de prueba en ADMIN_CLAVE_INICIAL
npm run seed:dev
npm run dev                 # http://localhost:5173
```

Pruebas:

```powershell
npm run verificar           # typecheck + build + tests (PGlite en memoria)
npm run probar:funcion      # función de Vercel empaquetada, con Node puro
```

Para probar contra Postgres, usa una base **desechable**, porque los tests borran las tablas:

```powershell
$env:TEST_DATABASE_URL = "postgres://usuario:clave@localhost:5432/isley_test"; $env:DATABASE_SSL = "false"; npm test
```

Por seguridad, si `TEST_DATABASE_URL` no apunta a localhost, los tests se niegan a ejecutarse. Para permitirlo, define `TEST_DB_DESECHABLE=1`.

## 3. Variables de entorno

| Variable | Valor esperado |
|---|---|
| `DATABASE_URL` | Cadena del Session pooler de Supabase (puerto 5432). Vacía en local = PGlite en `./data/pglite`. |
| `DATABASE_SSL_CA` | (Opcional) CA en PEM, con `\n` en lugar de los saltos de línea. Activa la verificación de la cadena. |
| `DATABASE_POOL_MAX` | `1` en Vercel (es el valor por defecto si existe `VERCEL`); en local, 5. |
| `DATABASE_SSL` | (Opcional) `false` solo para un Postgres local sin TLS. |
| `DB_PATH` | (Opcional) ruta de PGlite; `memoria` = en RAM. |
| `ADMIN_USUARIO` | Usuario administrador inicial (por defecto `admin`). |
| `ADMIN_CLAVE_INICIAL` | Clave inicial; solo se usa si no existe ningún usuario. Si falta, se genera una temporal, que solo aparece en los logs. |
| `SESION_HORAS` | Duración de la sesión (por defecto 12). |
| `COOKIE_SECURE` | (Opcional) `false` solo para pruebas por HTTP. En producción y en Vercel es `true`. |
| `TRUST_PROXY` | (Opcional) por defecto 1 en producción y en Vercel. |
| `PORT` | Solo para el servidor local (por defecto 3001). |
| `NODE_ENV` | `production` en Vercel. |
| `ZONA_HORARIA` | (Opcional) por defecto `America/Guayaquil`. Ver Desviaciones. |

En Vercel, solo hacen falta `DATABASE_URL`, `ADMIN_USUARIO`, `ADMIN_CLAVE_INICIAL` y `NODE_ENV` (más `DATABASE_SSL_CA` si quieres verificar el certificado). Los detalles están en `docs/DESPLIEGUE.md`.

## 4. Migraciones

| Archivo | Qué crea |
|---|---|
| `migraciones/0001_esquema.sql` | Enums `moneda`, `cuaderno` y `estado_prestamo`. Función `hoy_local()` en `America/Guayaquil`. Tablas `clientes`, `cuentas` y `pagos_mensuales`, con `on delete cascade` de cuenta a pagos. Índices. Vistas `v_pagos`, `v_cuentas`, `v_clientes` y `v_tablero_cuadernos` (`security_invoker`). RLS activado en todas las tablas. |
| `migraciones/0002_usuarios.sql` | Tablas `usuarios` (usuario único, nombre, `clave_hash` bcrypt, activo, creado_en) y `sesiones` (hash del token, usuario_id, expira_en), con RLS. |

- La tabla de control `isley_migraciones` la crea el aplicador, también con RLS.
- Cada migración se aplica en su propia transacción, con `pg_advisory_xact_lock`. Así es compatible con el pooler.
- `npm run build` las incrusta en `server/handler.js`. Si falta alguna, o si el paquete contiene PGlite, el build falla.

## 5. Importar datos

- **Semillas de desarrollo:** `npm run seed:dev`. Carga `datos/semillas_dev/`: 760 clientes, 788 cuentas y 5 147 pagos.
  - Los datos son los anonimizados del paquete, sin cambios.
  - El importador avisa de 5 pagos sin cuenta y 1 cuenta sin moneda, igual que en los datos de origen.
- **Datos reales:** `node scripts/importar_airtable.mjs <carpeta> [--reemplazar]`, con `DATABASE_URL` apuntando a Supabase.
  - La carpeta debe tener `clientes.csv`, `cuentas.csv` y `pagos.csv`.
  - El importador aplica las migraciones pendientes.
  - Es idempotente: hace un upsert por `airtable_id`.
  - `--reemplazar` vacía clientes, cuentas y pagos, pero conserva usuarios y sesiones.
  - Los CSV reales nunca deben entrar al repositorio. `.gitignore` ya excluye `datos/reales/`, `**/*_reales*.csv` y `capturas/`.

## 6. Desviaciones respecto de la especificación

1. **KPI «Prestado» y «Suma» de Prestamos por cuaderno:** respetan **todos** los filtros (Moneda, 📒Cuaderno y Estado Prestamo), como pide §9.1.
   - En el original, los KPI ignoraban el filtro de cuaderno y mostraban 60 199 500 / 7 223 940 aunque hubiera un cuaderno filtrado.
   - En la réplica, esos valores salen con el filtro 📒Cuaderno vacío, que es como se abre la página.
2. **«Cambiar clave»** es una opción nueva en el menú del usuario de la barra lateral. El original no la tiene, porque Airtable gestiona las cuentas, pero hace falta para que tus padres cambien la clave inicial sin tocar la base.
3. **`ZONA_HORARIA`:** se acepta la variable, pero «hoy» siempre se calcula en la base con `hoy_local()`, fija en `America/Guayaquil` (instrucciones §3). Así, la API y la base nunca discrepan.
   - Si la variable tiene otro valor, el servidor lo avisa en el log.
   - Para cambiar de zona haría falta una migración nueva.
4. **«Ver pagos» del Calendario:** se implementó como una lista lateral con los pagos del periodo visible. En las capturas no se ve qué abre exactamente.
5. **⤢ (ampliar)** aparece en la barra de todos los paneles, y en el celular se oculta porque el panel ya ocupa toda la pantalla. En el original, su presencia variaba según el panel.
6. **Listas desplegables** (Estado Prestamo, Moneda, 📒Cuaderno) **sin la opción vacía:** una vez elegido un valor, se puede cambiar, pero no dejar en blanco.
7. **«Ver historial de cambios»** no está implementado: es opcional según las instrucciones §6.5, así que se omitió.
8. **Fuentes:** Inter va incluida en el paquete (sin CDN, por la CSP), solo con los subconjuntos latinos.

## 7. Dudas pendientes y valores por defecto usados

| Duda | Valor usado |
|---|---|
| Estado de una cuenta nueva | `✅Prestamo Activo` |
| ¿Crear el pago del mes siguiente al marcar uno como pagado? | No. Los pagos se crean solo a mano, con «Agregar pago». |
| Borrar cuenta | Borra también sus pagos, previa confirmación («Se eliminará «X» y sus N pagos…») |
| Gráfico de barras del Tablero | Incluye las cuentas de **todos** los estados, filtradas por la moneda de la pestaña |
| Grupo «Atrasado» en ⌛Pagos pendientes › Intereses Atrasados | Empieza **contraído**, como en la captura |
| KPI de Prestamos por cuaderno | Respetan todos los filtros (ver Desviaciones 1) |
| Historial de cambios | Omitido |
| Cuentas cerradas con pagos atrasados | Siguen sumando a Debe de Intereses e Intereses Sumados (§2.5) |
| «Todas las Cuentas ACTIVAS» del panel de cliente | Muestra todas las cuentas vinculadas, también las cerradas, igual que el original |

## 8. Checklist de criterios de aceptación (§10)

| Criterio | Estado | Dónde |
|---|---|---|
| **Generales** | | |
| Inicio de sesión obligatorio; sin sesión no se ve ningún dato | Hecho | `server/app.ts` (401), `src/paginas/Login.tsx`; tests «autenticación» |
| Barra lateral verde en el orden indicado; se abre 👤Clientes | Hecho | `src/componentes/estructura.tsx`, `src/App.tsx` |
| Dinero `$1,234`; fechas m/d/aaaa; Registro dd/mm/aaaa | Hecho | `shared/formato.ts`; `tests/reglas.test.ts` |
| Píldoras con los colores y emojis de §3.3 | Hecho | `shared/opciones.ts`, `.pildora` en `src/estilos.css` |
| Grillas no editables; un clic abre el panel | Hecho | `src/componentes/Grilla.tsx` |
| Campos calculados según §2.3, con «hoy» en Guayaquil | Hecho | Vistas en `0001_esquema.sql`, `shared/reglas.ts`; tests «reglas» y «formularios y reglas calculadas» |
| Textos en inglés traducidos según §4 | Hecho | Todas las pantallas, formularios y menús |
| Celular: navegar y usar todas las pantallas | Hecho | Media queries `<768px` en `src/estilos.css`; revisado a 375 × 812 |
| **👤Clientes** | | |
| Columnas, orden por Intereses Sumados ▼, pie «N clientes» | Hecho | `src/paginas/Clientes.tsx`; test «👤Clientes: 760…» |
| «Añadir cliente» abre Crear Nuevo Cliente | Hecho | `src/paneles/Formularios.tsx` |
| Búsqueda por nombre | Hecho | `Busqueda` en `estructura.tsx` |
| Panel: Nombre editable, 4 KPI con ↗, tarjetas y gráfico | Hecho | `src/paneles/PanelCliente.tsx`, `src/componentes/graficos.tsx` |
| Clic en tarjeta de cuenta abre la cuenta | Hecho | `PanelCliente.tsx` |
| **💵Cuentas** | | |
| Pestañas Activos (por defecto), Cerrados y Todas, con sus filtros | Hecho | `src/paginas/Cuentas.tsx`; test 253/531/788 |
| Agrupado por 📒Cuaderno en Activos y Cerrados, sin agrupar en Todas | Hecho | `Cuentas.tsx`; test de conteo por grupo |
| Columnas, Fecha ▼, barra de color por cuaderno, pie | Hecho | `Cuentas.tsx` |
| «Nuevo Préstamo» con obligatorios y valores por defecto de §7.2 | Hecho | `FormCuenta` en `Formularios.tsx` |
| Panel de cuenta completo | Parcial | `src/paneles/PanelCuenta.tsx`. Las listas no tienen opción vacía (Desviaciones 6). |
| **⌛Pagos pendientes** | | |
| Solo préstamos activos; pestañas Atrasados (por defecto) y Todos | Hecho | `src/paginas/PagosPendientes.tsx`; test 146/2 775 |
| Agrupado por Estado de pago; columnas; Fecha ▼; pie | Hecho | `PagosPendientes.tsx` |
| Clic en fila abre la cuenta vinculada | Hecho | `PagosPendientes.tsx` |
| Menú ⋯ con impresión | Hecho | `MenuImprimir` en `estructura.tsx` |
| **📊Tablero** | | |
| Cuentas Generales, 3 pestañas, 15 KPI iguales a §2.4 | Hecho | `src/paginas/Tablero.tsx`, `tableroGeneral` en `server/consultas.ts`; test «los 15 KPI» |
| Barras horizontales apiladas por mes y cuaderno, con totales | Hecho | `BarrasHorizontales` en `graficos.tsx`; test «barras por mes» |
| Prestamos por cuaderno: chips, KPI, grilla y Tabla dinámica | Hecho | `Tablero.tsx`, `tableroCuaderno`; test 60 199 500 / 7 223 940 |
| **📅Calendario** | | |
| Pestañas Pendientes (por defecto) y Todos; solo activos | Hecho | `src/paginas/Calendario.tsx` |
| Vista mensual desde domingo, hoy marcado, fines de semana con otro fondo, controles | Hecho | `Calendario.tsx` |
| Eventos «Cliente · $Interés» por color; «+N más» | Hecho | `Calendario.tsx` |
| Popover de solo lectura; ⤢ abre el panel del pago (Eliminar, Pagado, Notas) | Hecho | `Calendario.tsx`, `src/paneles/PanelPago.tsx` |
| **Formularios y datos** | | |
| Los tres formularios crean registros con los vínculos correctos | Hecho | `server/app.ts`; tests «formularios y reglas calculadas» |
| Agregar Pago se vincula a su cuenta y calcula solo el interés | Hecho | `POST /api/cuentas/:id/pagos`; test «Agregar Pago» |
| Importación de Airtable | Hecho | `scripts/importar_airtable.mjs`; test de idempotencia y `--reemplazar` |

## 9. Resultado de la verificación

Se ejecutó en Windows con **Node 26.13.1**, que es el que hay instalado; el proyecto pide 22.x. En el CI y en Vercel se usará Node 22 (`.nvmrc`).

- `npm run verificar` → **OK**:
  - `tsc` sin errores;
  - `vite build` + `server/handler.js` (37 KB, con 2 migraciones incrustadas y sin PGlite);
  - **31/31 tests** sobre PGlite.
- Los mismos **31/31 tests** también pasaron con `TEST_DATABASE_URL`, es decir, a través del driver `pg` y del protocolo Postgres.
  - No había Postgres ni Docker en la máquina, así que el servidor fue PGlite expuesto por socket (`pglite-server`).
  - La prueba contra **Postgres 17 real** la hará el CI (`.github/workflows/ci.yml`).
- `node scripts/probar-funcion-node.mjs` → **OK** (11 comprobaciones):
  - arranque con base vacía: migraciones y admin;
  - 401 sin sesión; 403 sin `X-Isley`;
  - login con cookie HttpOnly;
  - rutas de varios segmentos vía `/api?__ruta=…`;
  - 404 JSON;
  - la clave inicial nunca aparece en las respuestas.
- Revisión manual en el navegador, con las semillas, contra las capturas:
  - login;
  - las 5 páginas;
  - paneles de cliente, cuenta y pago;
  - crear cuenta y agregar pago;
  - marcar como pagado;
  - eliminar cuenta;
  - vista de celular.
- Los conteos que dependen de la fecha (146 atrasados, 252 pendientes) se calcularon con hoy = 18/12/2026. En los tests, esa fecha queda fija.
