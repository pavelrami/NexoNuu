// Aplica una migración de backend/database. Todas son repetibles: se pueden volver a ejecutar.
// Uso: node src/scripts/migrar.js 010_acceso_y_privacidad.sql
import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { pool } from '../db.js';

const archivo = process.argv[2] || '';
if (!/^0\d\d_[a-z_]+\.sql$/.test(archivo)) { console.error('Indica el nombre de la migración, por ejemplo 010_acceso_y_privacidad.sql'); process.exit(1); }
if (!pool) { console.error('DATABASE_URL no configurada'); process.exit(1); }
const destino = new URL(process.env.DATABASE_URL);
console.log(`Base: ${destino.hostname}:${destino.port || 5432}/${destino.pathname.slice(1)} (usuario ${decodeURIComponent(destino.username)})`);
try {
  const sql = await readFile(fileURLToPath(new URL(`../../database/${archivo}`, import.meta.url)), 'utf8');
  await pool.query(sql);
  console.log(`Migración ${archivo} aplicada.`);
} catch (e) {
  console.error(`No se aplicó la migración ${archivo}:`, e.message);
  process.exitCode = 1;
} finally { await pool.end(); }
