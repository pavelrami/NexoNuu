// Base común de las pruebas de integración: levanta `app` en un puerto temporal contra PostgreSQL real.
// Reglas de seguridad:
//  - Solo se conecta a TEST_DATABASE_URL; nunca usa DATABASE_URL.
//  - Se niega a correr si el nombre de la base no termina en _test (borra y recrea su esquema).
//  - Sin TEST_DATABASE_URL las pruebas se marcan como omitidas, para no romper el despliegue.
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const url = process.env.TEST_DATABASE_URL || '';
const nombreBase = (() => { try { return new URL(url).pathname.slice(1); } catch { return ''; } })();

/** Motivo para omitir las pruebas, o false si se pueden correr. Se usa en test(..., { skip }). */
export const omitir = !url
  ? 'Sin TEST_DATABASE_URL: pruebas de integración NO ejecutadas'
  : !nombreBase.endsWith('_test') ? `La base «${nombreBase}» no termina en _test: no se toca` : false;

const dir = fileURLToPath(new URL('../../database/', import.meta.url));

async function reconstruirBase() {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await client.query(await readFile(`${dir}schema.sql`, 'utf8'));
    const migraciones = (await readdir(dir)).filter((f) => /^0\d\d_.*\.sql$/.test(f)).sort();
    for (const f of migraciones) await client.query(await readFile(`${dir}${f}`, 'utf8'));
  } finally { await client.end(); }
}

/** Prepara una base limpia y levanta la API. Devuelve { base, pool, cerrar }. */
export async function levantar() {
  if (omitir) throw new Error(omitir);
  // Antes de importar la app: así db.js crea el pool con la base de prueba y dotenv no la reemplaza.
  process.env.DATABASE_URL = url;
  process.env.NODE_ENV = 'test';
  process.env.EMAIL_MODE = 'console';
  process.env.APP_URL = 'http://localhost:5173';
  process.env.ALLOW_DEMO_POSTULACIONES = '1';
  console.info = () => {}; // los correos en modo consola solo harían ruido
  await reconstruirBase();
  const { default: app } = await import('../../src/app.js');
  const { pool } = await import('../../src/db.js');
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, pool, cerrar: async () => { await new Promise((r) => server.close(r)); await pool.end(); } };
}

/** Navegador mínimo: guarda la cookie de sesión entre peticiones. */
export function navegador(base) {
  let cookie = '';
  return {
    get cookie() { return cookie; },
    set cookie(v) { cookie = v; },
    async pedir(metodo, ruta, cuerpo) {
      const r = await fetch(`${base}${ruta}`, {
        method: metodo, redirect: 'manual',
        headers: { ...(cuerpo ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
        body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      });
      const nueva = (r.headers.getSetCookie?.() || []).find((c) => c.startsWith('nexo_sesion='));
      if (nueva) cookie = nueva.split(';')[0];
      const datos = await r.json().catch(() => ({}));
      return { status: r.status, datos };
    },
  };
}

// ----- Datos de prueba creados directo en la base (más rápido que pasar por la API) -----
let contador = 0;
export const correoNuevo = (prefijo = 'persona') => `${prefijo}${++contador}.${Date.now()}@pruebas.mx`;
export const CLAVE = 'Clave-de-prueba-2026';
// CURP ficticia (empieza con XEXA) con formato y dígito verificador correctos; cada llamada da una distinta.
// Nace en 1990 (adulta); con `menor` nace en 2010.
const CONSONANTES = 'BCDFGHJKLMNPQRSTVWXZ';
export async function curpFicticia({ menor = false } = {}) {
  const { digitoVerificador } = await import('../../src/lib/curp.js');
  const n = ++contador; // distinto en cada llamada dentro de la misma corrida
  const c = (i) => CONSONANTES[Math.floor(n / 20 ** i) % 20];
  const base = `XEXA${menor ? '10' : '90'}0215HOC${c(0)}${c(1)}${c(2)}${menor ? 'A' : '0'}`;
  return base + digitoVerificador(base);
}

export async function crearCuenta(pool, { roles = [], tipo = 'voluntariado', verificado = true, aceptado = true, clave = CLAVE, correo = correoNuevo() } = {}) {
  const { hashPassword } = await import('../../src/lib/security.js');
  const { AVISO_VERSION } = await import('../../src/lib/aceptaciones.js');
  const u = (await pool.query(`INSERT INTO usuarios (nombre, correo, password_hash, estado, tipo_registro, correo_verificado_en,
      aviso_version, aviso_aceptado_en, mayor_edad_declarada_en)
    VALUES ('Persona de prueba', $1, $2, 'activo', $3::varchar, CASE WHEN $4::boolean THEN now() END,
      CASE WHEN $5::boolean THEN $6 END, CASE WHEN $5::boolean THEN now() END, CASE WHEN $5::boolean AND $3::varchar='voluntariado' THEN now() END) RETURNING id`,
  [correo, await hashPassword(clave), tipo, verificado, aceptado, AVISO_VERSION])).rows[0];
  for (const r of roles) await pool.query('INSERT INTO usuario_rol (usuario_id, rol_id) SELECT $1, id FROM roles WHERE codigo=$2', [u.id, r]);
  return { id: String(u.id), correo, clave };
}

export async function crearInstitucion(pool, { estado = 'verificada', representante = null, vinculo = 'activo', nombre = `Institución de prueba ${++contador}` } = {}) {
  const i = (await pool.query(`INSERT INTO instituciones (nombre, tipo, descripcion, estado_verificacion)
    VALUES ($1, 'Institución ficticia de prueba', 'Institución ficticia creada por las pruebas automáticas.', $2) RETURNING id`, [nombre, estado])).rows[0];
  if (representante) await pool.query('INSERT INTO institucion_usuario (institucion_id, usuario_id, estado) VALUES ($1,$2,$3)', [i.id, representante, vinculo]);
  return String(i.id);
}

export async function entrar(nav, cuenta) {
  return nav.pedir('POST', '/api/auth/login', { correo: cuenta.correo, password: cuenta.clave });
}
