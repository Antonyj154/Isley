// Módulo virtual que genera scripts/empaquetar-api.mjs con el contenido de migraciones/*.sql.
declare module 'migraciones-embebidas' {
  const migraciones: { nombre: string; sql: string }[];
  export default migraciones;
}
