// Carga o actualiza el catálogo de municipios y su tasa de analfabetismo (DEC-03).
// Uso: npm.cmd run db:import:municipios -- datos/municipios.csv
// Columnas: clave_inegi,nombre,region,tasa   (ver datos/LEEME_DATOS.md: de dónde sale el dato oficial)
// - Valida TODO el archivo antes de escribir; si hay errores no escribe nada y los muestra por línea.
// - Escribe en una sola transacción. Se puede repetir: actualiza lo que ya existe.
// - Una tasa vacía NO se rellena: el municipio queda «sin dato» y no se puede elegir.
// - La tasa se guarda con la fuente vigente (fuentes_indicador.vigente = TRUE).
import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { pool } from '../db.js';
import { validarMunicipios } from '../lib/importCsv.js';

const archivo = process.argv[2];
if (!archivo) { console.error('Indica el archivo CSV, por ejemplo: npm.cmd run db:import:municipios -- datos/municipios.csv'); process.exit(1); }
if (!pool) { console.error('DATABASE_URL no configurada'); process.exit(1); }
const destino = new URL(process.env.DATABASE_URL);
console.log(`Base: ${destino.hostname}:${destino.port || 5432}/${destino.pathname.slice(1)} (usuario ${decodeURIComponent(destino.username)})`);

const revision = validarMunicipios(await readFile(archivo, 'utf8'));
if (!revision.ok) {
  console.error(`El archivo tiene ${revision.errores.length} error(es). No se escribió nada:`);
  for (const e of revision.errores) console.error(`  línea ${e.linea}: ${e.mensaje}`);
  await pool.end(); process.exit(1);
}

const client = await pool.connect();
try {
  await client.query('BEGIN');
  const fuente = (await client.query('SELECT id, nombre, anio FROM fuentes_indicador WHERE vigente')).rows[0];
  if (!fuente) throw new Error('No hay una fuente vigente en fuentes_indicador: aplica la migración 011.');
  let nuevos = 0, conTasa = 0, sinDato = 0;
  for (const f of revision.filas) {
    // Vincula por nombre las filas que ya estaban cargadas (por ejemplo, las de la migración 011).
    const m = (await client.query(`INSERT INTO municipios (clave_inegi, nombre, region) VALUES ($1,$2,$3)
      ON CONFLICT (nombre) DO UPDATE SET region=EXCLUDED.region, clave_inegi=COALESCE(EXCLUDED.clave_inegi, municipios.clave_inegi)
      RETURNING id, (xmax = 0) AS nuevo`, [f.claveInegi, f.nombre, f.region])).rows[0];
    if (m.nuevo) nuevos += 1;
    if (f.tasa === null) { sinDato += 1; continue; }
    await client.query(`INSERT INTO municipio_tasa (municipio_id, fuente_id, tasa) VALUES ($1,$2,$3)
      ON CONFLICT (municipio_id, fuente_id) DO UPDATE SET tasa=EXCLUDED.tasa`, [m.id, fuente.id, f.tasa]);
    conTasa += 1;
    await client.query('UPDATE comunidades SET municipio_id=$1 WHERE municipio_id IS NULL AND municipio=$2', [m.id, f.nombre]);
  }
  await client.query('COMMIT');
  console.log(`Listo (${fuente.nombre} ${fuente.anio}): ${revision.filas.length} filas, ${nuevos} municipios nuevos, ${conTasa} con tasa, ${sinDato} sin dato.`);
} catch (e) {
  await client.query('ROLLBACK').catch(() => {});
  console.error('No se cargó el catálogo (no se escribió nada):', e.message);
  process.exitCode = 1;
} finally { client.release(); await pool.end(); }
