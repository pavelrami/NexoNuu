// Prueba que schema.sql y todas las migraciones se puedan aplicar DOS veces seguidas.
// Solo trabaja sobre TEST_DATABASE_URL y se niega si el nombre de la base no termina en _test.
// Uso: TEST_DATABASE_URL=postgresql://...nexo_nuu_test node src/scripts/probarMigraciones.js [--desde-cero]
//   --desde-cero  borra el esquema public de esa base de prueba antes de empezar.
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const url = process.env.TEST_DATABASE_URL;
if (!url) { console.error('Falta TEST_DATABASE_URL.'); process.exit(1); }
const base = new URL(url).pathname.slice(1);
if (!base.endsWith('_test')) { console.error(`La base «${base}» no termina en _test: no se toca.`); process.exit(1); }
const dir = fileURLToPath(new URL('../../database/', import.meta.url));
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  console.log(`Base de prueba: ${new URL(url).hostname}/${base}`);
  if (process.argv.includes('--desde-cero')) {
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    console.log('Esquema vaciado.');
  }
  const hayTablas = (await client.query("SELECT to_regclass('public.usuarios') IS NOT NULL AS hay")).rows[0].hay;
  if (!hayTablas) { await client.query(await readFile(`${dir}schema.sql`, 'utf8')); console.log('schema.sql aplicado.'); }
  const migraciones = (await readdir(dir)).filter((f) => /^0\d\d_.*\.sql$/.test(f)).sort();
  for (const vuelta of [1, 2]) {
    for (const f of migraciones) await client.query(await readFile(`${dir}${f}`, 'utf8'));
    console.log(`Vuelta ${vuelta}: ${migraciones.length} migraciones aplicadas (${migraciones[0]} a ${migraciones.at(-1)}).`);
  }
  const t = await client.query("SELECT COUNT(*)::int AS n FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'");
  console.log(`Tablas: ${t.rows[0].n}`);
} catch (e) {
  console.error('Falló la prueba de migraciones:', e.message);
  process.exitCode = 1;
} finally { await client.end(); }
