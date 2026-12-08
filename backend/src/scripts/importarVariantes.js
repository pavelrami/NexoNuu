// Carga variantes lingüísticas (DEC-04). Solo variantes VERIFICADAS en el Catálogo de las Lenguas
// Indígenas Nacionales del INALI. Uso: npm.cmd run db:import:variantes -- datos/variantes_inali.csv
// Columnas: lengua,variante. La lengua debe existir ya en la tabla lenguas.
// Valida todo antes de escribir, usa una transacción y se puede repetir (no duplica).
import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { pool } from '../db.js';
import { validarVariantes } from '../lib/importCsv.js';

const archivo = process.argv[2];
if (!archivo) { console.error('Indica el archivo CSV, por ejemplo: npm.cmd run db:import:variantes -- datos/variantes_inali.csv'); process.exit(1); }
if (!pool) { console.error('DATABASE_URL no configurada'); process.exit(1); }
const destino = new URL(process.env.DATABASE_URL);
console.log(`Base: ${destino.hostname}:${destino.port || 5432}/${destino.pathname.slice(1)} (usuario ${decodeURIComponent(destino.username)})`);

const revision = validarVariantes(await readFile(archivo, 'utf8'));
if (!revision.ok) {
  console.error(`El archivo tiene ${revision.errores.length} error(es). No se escribió nada:`);
  for (const e of revision.errores) console.error(`  línea ${e.linea}: ${e.mensaje}`);
  await pool.end(); process.exit(1);
}
if (!revision.filas.length) {
  console.log('El archivo no tiene variantes: no se cargó nada. AVISO: sin variantes no se pueden crear círculos bilingües.');
  await pool.end(); process.exit(0);
}

const client = await pool.connect();
try {
  await client.query('BEGIN');
  const lenguas = new Map((await client.query('SELECT id, nombre FROM lenguas')).rows.map((l) => [l.nombre.toLocaleLowerCase('es'), l.id]));
  const faltan = revision.filas.filter((f) => !lenguas.has(f.lengua.toLocaleLowerCase('es')));
  if (faltan.length) {
    for (const f of faltan) console.error(`  línea ${f.linea}: la lengua «${f.lengua}» no existe en el catálogo.`);
    throw new Error('Hay lenguas desconocidas.');
  }
  let nuevas = 0;
  for (const f of revision.filas) {
    const r = await client.query('INSERT INTO variantes (lengua_id, nombre) VALUES ($1,$2) ON CONFLICT (lengua_id, nombre) DO NOTHING',
      [lenguas.get(f.lengua.toLocaleLowerCase('es')), f.variante]);
    nuevas += r.rowCount;
  }
  await client.query('COMMIT');
  console.log(`Listo: ${revision.filas.length} filas, ${nuevas} variantes nuevas.`);
} catch (e) {
  await client.query('ROLLBACK').catch(() => {});
  console.error('No se cargaron las variantes (no se escribió nada):', e.message);
  process.exitCode = 1;
} finally { client.release(); await pool.end(); }
