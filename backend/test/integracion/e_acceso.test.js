// Incremento E: acceso institucional, edad, aviso de privacidad y contraseña (RN-14, 15, 16, 19, 27; RNF-08).
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { omitir, levantar, navegador, crearCuenta, crearInstitucion, correoNuevo, entrar, CLAVE, curpFicticia } from './entorno.js';

let api, pool, base, admin, adminNav;
const orgValida = () => ({ nombre: `Centro Comunitario Prueba ${Date.now()}${Math.random().toString(36).slice(2, 6)}`, tipo: 'Asociación civil',
  descripcion: 'Organización ficticia que acompaña actividades de lectura comunitaria.', sitioWeb: '', cluni: '' });
const sesionesDe = async (id) => Number((await pool.query('SELECT COUNT(*) FROM sesiones_usuario WHERE usuario_id=$1 AND revocado_en IS NULL', [id])).rows[0].count);
const rolesDe = async (id) => (await pool.query('SELECT r.codigo FROM usuario_rol ur JOIN roles r ON r.id=ur.rol_id WHERE ur.usuario_id=$1 ORDER BY 1', [id])).rows.map((r) => r.codigo);

before(async () => {
  if (omitir) return;
  api = await levantar(); pool = api.pool; base = api.base;
  admin = await crearCuenta(pool, { roles: ['administrador'] });
  adminNav = navegador(base);
  assert.equal((await entrar(adminNav, admin)).status, 200);
});
after(async () => { if (api) await api.cerrar(); });
beforeEach(async () => { if (!omitir) (await import('../../src/lib/limits.js')).reiniciarLimitesParaPruebas(); });

async function registrarInstitucion(extra = {}) {
  const correo = correoNuevo('inst');
  const nav = navegador(base);
  const r = await nav.pedir('POST', '/api/auth/registro-institucion', { nombre: 'Representante de prueba', correo, password: CLAVE, aceptaAviso: true, institucion: orgValida(), ...extra });
  const usuario = (await pool.query('SELECT id FROM usuarios WHERE correo=$1', [correo])).rows[0];
  const inst = usuario && (await pool.query('SELECT institucion_id FROM institucion_usuario WHERE usuario_id=$1', [usuario.id])).rows[0];
  return { r, nav, correo, id: usuario && String(usuario.id), institucionId: inst && String(inst.institucion_id), cuenta: { correo, clave: CLAVE } };
}
const confirmarCorreo = (id) => pool.query('UPDATE usuarios SET correo_verificado_en=now() WHERE id=$1', [id]);

test('RN-27: el registro sin aceptar el aviso se rechaza y el servidor fija la versión', { skip: omitir }, async () => {
  const nav = navegador(base);
  const sin = await nav.pedir('POST', '/api/auth/registro', { nombre: 'Persona Prueba', correo: correoNuevo(), password: CLAVE, curp: await curpFicticia() });
  assert.equal(sin.status, 422);
  assert.equal(sin.datos.code, 'ACEPTACION_REQUERIDA');
  const correo = correoNuevo();
  const con = await nav.pedir('POST', '/api/auth/registro', { nombre: 'Persona Prueba', correo, password: CLAVE, curp: await curpFicticia(), aceptaAviso: true, avisoVersion: 'falsa', rol: 'administrador' });
  assert.equal(con.status, 201);
  const fila = (await pool.query('SELECT id, aviso_version, mayor_edad_declarada_en FROM usuarios WHERE correo=$1', [correo])).rows[0];
  const { AVISO_VERSION } = await import('../../src/lib/aceptaciones.js');
  assert.equal(fila.aviso_version, AVISO_VERSION);
  assert.ok(fila.mayor_edad_declarada_en);
  // Enviar `rol` en el cuerpo no da permisos.
  assert.deepEqual(await rolesDe(fila.id), ['voluntario']);
});

test('RN-19: el registro de voluntariado pide CURP de una persona de 18 años o más, sin guardarla', { skip: omitir }, async () => {
  const nav = navegador(base);
  const datos = () => ({ nombre: 'Persona Prueba', correo: correoNuevo(), password: CLAVE, aceptaAviso: true });
  const sin = await nav.pedir('POST', '/api/auth/registro', datos());
  assert.equal(sin.status, 400);
  assert.equal(sin.datos.code, 'CURP_INVALIDA');
  const malDigito = (await curpFicticia()).slice(0, 17) + 'X';
  assert.equal((await nav.pedir('POST', '/api/auth/registro', { ...datos(), curp: malDigito })).status, 400);
  const menor = await nav.pedir('POST', '/api/auth/registro', { ...datos(), curp: await curpFicticia({ menor: true }) });
  assert.equal(menor.status, 422);
  assert.equal(menor.datos.code, 'MENOR_DE_EDAD');
  const soloNombre = await nav.pedir('POST', '/api/auth/registro', { ...datos(), nombre: 'Persona', curp: await curpFicticia() });
  assert.equal(soloNombre.status, 400, 'pide al menos un apellido');
  // Con CURP válida se crea la cuenta; la CURP no aparece en ninguna columna, solo su huella.
  const curp = await curpFicticia();
  const d = datos();
  assert.equal((await nav.pedir('POST', '/api/auth/registro', { ...d, curp: curp.toLowerCase() })).status, 201);
  const fila = (await pool.query('SELECT row_to_json(u)::text AS todo, curp_huella FROM usuarios u WHERE correo=$1', [d.correo])).rows[0];
  assert.match(fila.curp_huella, /^[0-9a-f]{64}$/);
  assert.ok(!fila.todo.includes(curp), 'la CURP completa no se guarda');
  // La misma CURP no puede abrir una segunda cuenta.
  const otra = await nav.pedir('POST', '/api/auth/registro', { ...datos(), curp });
  assert.equal(otra.status, 409);
  assert.equal(otra.datos.code, 'CURP_REGISTRADA');
});

test('RNF-08: contraseñas nuevas de 15 caracteres; las anteriores siguen entrando', { skip: omitir }, async () => {
  const nav = navegador(base);
  const corta = await nav.pedir('POST', '/api/auth/registro', { nombre: 'Persona Prueba', correo: correoNuevo(), password: 'a'.repeat(14), curp: await curpFicticia(), aceptaAviso: true });
  assert.equal(corta.status, 400);
  const justa = await nav.pedir('POST', '/api/auth/registro', { nombre: 'Persona Prueba', correo: correoNuevo(), password: 'a'.repeat(15), curp: await curpFicticia(), aceptaAviso: true });
  assert.equal(justa.status, 201);
  const antigua = await crearCuenta(pool, { roles: ['voluntario'], clave: 'Doce-12-ok!!' });
  assert.equal((await entrar(navegador(base), antigua)).status, 200);
  const restablecer = await nav.pedir('POST', '/api/auth/restablecer-contrasena', { token: 'x'.repeat(43), password: 'a'.repeat(14) });
  assert.equal(restablecer.status, 400);
});

test('RN-14: la institución pendiente recibe 403 con contraseña y no se crea sesión', { skip: omitir }, async () => {
  const i = await registrarInstitucion({ usuario_id: admin.id, rol: 'representante' });
  assert.equal(i.r.status, 201);
  assert.deepEqual(await rolesDe(i.id), [], 'nace sin ningún rol');
  const estado = (await pool.query('SELECT i.estado_verificacion, iu.estado FROM instituciones i JOIN institucion_usuario iu ON iu.institucion_id=i.id WHERE iu.usuario_id=$1', [i.id])).rows[0];
  assert.deepEqual(estado, { estado_verificacion: 'pendiente', estado: 'pendiente' });
  const sinConfirmar = await entrar(i.nav, i.cuenta);
  assert.equal(sinConfirmar.status, 403);
  assert.equal(sinConfirmar.datos.code, 'CORREO_PENDIENTE');
  await confirmarCorreo(i.id);
  const r = await entrar(i.nav, i.cuenta);
  assert.equal(r.status, 403);
  assert.equal(r.datos.code, 'INSTITUCION_EN_REVISION');
  assert.equal(await sesionesDe(i.id), 0, 'no existe ninguna sesión suya en la base');
  // Con contraseña incorrecta la respuesta es la genérica: no revela el estado de la cuenta.
  const mala = await i.nav.pedir('POST', '/api/auth/login', { correo: i.correo, password: 'otra-contrasena-cualquiera' });
  assert.equal(mala.status, 401);
  assert.equal(mala.datos.code, 'CREDENCIALES_INVALIDAS');
});

test('aprobar exige correo confirmado y asigna representante directamente (RN-15)', { skip: omitir }, async () => {
  const i = await registrarInstitucion();
  const motivo = { accion: 'aprobar', motivo: 'Documentación revisada y completa.' };
  const antes = await adminNav.pedir('PATCH', `/api/admin/instituciones/${i.institucionId}/decision`, motivo);
  assert.equal(antes.status, 409);
  assert.equal(antes.datos.code, 'CORREO_SIN_CONFIRMAR');
  await confirmarCorreo(i.id);
  const ok = await adminNav.pedir('PATCH', `/api/admin/instituciones/${i.institucionId}/decision`, motivo);
  assert.equal(ok.status, 200);
  assert.deepEqual(await rolesDe(i.id), ['representante'], 'nunca pasa por voluntariado');
  assert.equal((await entrar(i.nav, i.cuenta)).status, 200);
  // RN-15: la base de datos rechaza sumar el rol de voluntariado.
  await assert.rejects(pool.query(`INSERT INTO usuario_rol (usuario_id, rol_id) SELECT $1, id FROM roles WHERE codigo='voluntario'`, [i.id]),
    (e) => e.code === '23514' && /RN-15/.test(e.message));
});

test('RN-16: al revocar se cierran las sesiones, no recibe otro rol y el ingreso responde 403', { skip: omitir }, async () => {
  const i = await registrarInstitucion();
  await confirmarCorreo(i.id);
  await adminNav.pedir('PATCH', `/api/admin/instituciones/${i.institucionId}/decision`, { accion: 'aprobar', motivo: 'Documentación revisada y completa.' });
  assert.equal((await entrar(i.nav, i.cuenta)).status, 200);
  const sesionVieja = i.nav.cookie;
  const rev = await adminNav.pedir('PATCH', `/api/admin/instituciones/${i.institucionId}/revocar`, { motivo: 'La institución dejó de operar en Oaxaca.' });
  assert.equal(rev.status, 200);
  assert.equal(await sesionesDe(i.id), 0);
  assert.deepEqual(await rolesDe(i.id), []);
  // La sesión antigua ya no sirve.
  const viejo = navegador(base); viejo.cookie = sesionVieja;
  assert.equal((await viejo.pedir('GET', '/api/panel-institucional/instituciones')).status, 401);
  assert.equal((await viejo.pedir('GET', '/api/auth/me')).datos.user, null);
  const otraVez = await entrar(navegador(base), i.cuenta);
  assert.equal(otraVez.status, 403);
  assert.equal(otraVez.datos.code, 'INSTITUCION_SIN_ACCESO');
});

test('RN-16: rechazar una institución deja la cuenta sin acceso', { skip: omitir }, async () => {
  const i = await registrarInstitucion();
  await confirmarCorreo(i.id);
  const r = await adminNav.pedir('PATCH', `/api/admin/instituciones/${i.institucionId}/decision`, { accion: 'rechazar', motivo: 'No se pudo verificar la organización.' });
  assert.equal(r.status, 200);
  const login = await entrar(navegador(base), i.cuenta);
  assert.equal(login.status, 403);
  assert.equal(login.datos.code, 'INSTITUCION_SIN_ACCESO');
});

test('RN-16: revocar a un representante individual tampoco devuelve el rol de voluntariado', { skip: omitir }, async () => {
  const rep = await crearCuenta(pool, { roles: ['representante'], tipo: 'institucion' });
  const inst = await crearInstitucion(pool, { representante: rep.id });
  const nav = navegador(base);
  assert.equal((await entrar(nav, rep)).status, 200);
  const r = await adminNav.pedir('PATCH', `/api/admin/instituciones/${inst}/representantes/${rep.id}`, { accion: 'revocar', motivo: 'Dejó de colaborar con la institución.' });
  assert.equal(r.status, 200);
  assert.deepEqual(await rolesDe(rep.id), []);
  assert.equal(await sesionesDe(rep.id), 0);
});

test('solicitud antigua desde una cuenta de voluntariado: no se aprueba; al rechazarla conserva su cuenta', { skip: omitir }, async () => {
  const vol = await crearCuenta(pool, { roles: ['voluntario'] });
  const inst = await crearInstitucion(pool, { estado: 'pendiente', representante: vol.id, vinculo: 'pendiente' });
  const aprobar = await adminNav.pedir('PATCH', `/api/admin/instituciones/${inst}/decision`, { accion: 'aprobar', motivo: 'Documentación revisada y completa.' });
  assert.equal(aprobar.status, 409);
  assert.equal(aprobar.datos.code, 'SOLICITUD_ANTIGUA');
  const rechazar = await adminNav.pedir('PATCH', `/api/admin/instituciones/${inst}/decision`, { accion: 'rechazar', motivo: 'Debe registrarse como institución con otro correo.' });
  assert.equal(rechazar.status, 200);
  assert.deepEqual(await rolesDe(vol.id), ['voluntario']);
  assert.equal((await entrar(navegador(base), vol)).status, 200);
});

test('solicitud antigua de representante en una institución verificada: no se autoriza; se puede cancelar sin quitarle su cuenta', { skip: omitir }, async () => {
  const vol = await crearCuenta(pool, { roles: ['voluntario'] });
  const inst = await crearInstitucion(pool, { estado: 'verificada', representante: vol.id, vinculo: 'pendiente' });
  const ruta = `/api/admin/instituciones/${inst}/representantes/${vol.id}`;
  const autorizar = await adminNav.pedir('PATCH', ruta, { accion: 'autorizar', motivo: 'Documentación revisada y completa.' });
  assert.equal(autorizar.status, 409);
  assert.equal(autorizar.datos.code, 'SOLICITUD_ANTIGUA');
  const nav = navegador(base);
  assert.equal((await entrar(nav, vol)).status, 200);
  const cancelar = await adminNav.pedir('PATCH', ruta, { accion: 'revocar', motivo: 'Debe registrarse como institución con otro correo.' });
  assert.equal(cancelar.status, 200);
  assert.deepEqual(await rolesDe(vol.id), ['voluntario']);
  assert.equal((await nav.pedir('GET', '/api/auth/me')).datos.user?.id, vol.id, 'su sesión de voluntariado sigue abierta');
  const vinculo = (await pool.query('SELECT estado FROM institucion_usuario WHERE institucion_id=$1 AND usuario_id=$2', [inst, vol.id])).rows[0];
  assert.equal(vinculo.estado, 'revocado');
});

test('la ruta antigua de solicitudes responde 410 REGISTRO_SEPARADO', { skip: omitir }, async () => {
  const r = await navegador(base).pedir('POST', '/api/instituciones/solicitudes', orgValida());
  assert.equal(r.status, 410);
  assert.equal(r.datos.code, 'REGISTRO_SEPARADO');
});

test('RN-19: postularse sin aceptaciones responde 403; aceptar exige comprobar la edad', { skip: omitir }, async () => {
  const rep = await crearCuenta(pool, { roles: ['representante'], tipo: 'institucion' });
  const inst = await crearInstitucion(pool, { representante: rep.id });
  const j = (await pool.query(`INSERT INTO jornadas (institucion_id, comunidad_id, creado_por, titulo, descripcion, inicio, fin, cupo, estado, postulaciones_habilitadas)
    VALUES ($1, (SELECT id FROM comunidades LIMIT 1), $2, 'Jornada de prueba de difusión', 'Jornada ficticia creada por las pruebas automáticas del sistema.',
      now() + INTERVAL '10 days', now() + INTERVAL '10 days 4 hours', 5, 'publicada', TRUE) RETURNING id`, [inst, rep.id])).rows[0].id;
  const antigua = await crearCuenta(pool, { roles: ['voluntario'], aceptado: false });
  const nav = navegador(base);
  assert.equal((await entrar(nav, antigua)).status, 200, 'las cuentas anteriores sí pueden entrar');
  const me = await nav.pedir('GET', '/api/auth/me');
  assert.equal(me.datos.user.aceptaciones.completas, false);
  const sin = await nav.pedir('POST', '/api/postulaciones', { jornadaId: String(j) });
  assert.equal(sin.status, 403);
  assert.equal(sin.datos.code, 'ACEPTACION_PENDIENTE');
  assert.equal((await nav.pedir('POST', '/api/auth/aceptaciones', { aceptaAviso: true })).status, 400, 'falta la CURP');
  assert.equal((await nav.pedir('POST', '/api/auth/aceptaciones', { aceptaAviso: true, curp: await curpFicticia() })).status, 200);
  const post = await nav.pedir('POST', '/api/postulaciones', { jornadaId: String(j) });
  assert.equal(post.status, 201);
  const repNav = navegador(base);
  await entrar(repNav, rep);
  const ruta = `/api/panel-institucional/instituciones/${inst}/jornadas/${j}/postulaciones/${post.datos.postulacion.id}/decision`;
  const sinEdad = await repNav.pedir('PATCH', ruta, { estado: 'aceptada' });
  assert.equal(sinEdad.status, 422);
  assert.equal(sinEdad.datos.code, 'EDAD_NO_COMPROBADA');
  assert.equal((await repNav.pedir('PATCH', ruta, { estado: 'aceptada', edadComprobada: true })).status, 200);
  const fila = (await pool.query('SELECT edad_comprobada_por, edad_comprobada_en FROM postulaciones WHERE id=$1', [post.datos.postulacion.id])).rows[0];
  assert.equal(String(fila.edad_comprobada_por), rep.id);
  assert.ok(fila.edad_comprobada_en);
});

test('permisos: visitante 401, rol equivocado 403, institución A sobre B 403, cuenta sin rol 403', { skip: omitir }, async () => {
  const visitante = navegador(base);
  assert.equal((await visitante.pedir('GET', '/api/panel-institucional/instituciones')).status, 401);
  assert.equal((await visitante.pedir('GET', '/api/admin/resumen')).status, 401);
  assert.equal((await visitante.pedir('GET', '/api/instituciones/mis-solicitudes')).status, 401);
  const vol = await crearCuenta(pool, { roles: ['voluntario'] });
  const volNav = navegador(base); await entrar(volNav, vol);
  assert.equal((await volNav.pedir('GET', '/api/panel-institucional/instituciones')).status, 403);
  assert.equal((await volNav.pedir('GET', '/api/admin/resumen')).status, 403);
  const repA = await crearCuenta(pool, { roles: ['representante'], tipo: 'institucion' });
  await crearInstitucion(pool, { representante: repA.id });
  const repB = await crearCuenta(pool, { roles: ['representante'], tipo: 'institucion' });
  const instB = await crearInstitucion(pool, { representante: repB.id });
  const aNav = navegador(base); await entrar(aNav, repA);
  assert.equal((await aNav.pedir('GET', `/api/panel-institucional/instituciones/${instB}/jornadas`)).status, 403);
  assert.equal((await aNav.pedir('POST', '/api/postulaciones', { jornadaId: '1' })).status, 403, 'un representante no se postula');
  // Cuenta que perdió su rol pero conserva una sesión antigua.
  const sinRol = await crearCuenta(pool, { roles: ['voluntario'] });
  const sNav = navegador(base); await entrar(sNav, sinRol);
  await pool.query('DELETE FROM usuario_rol WHERE usuario_id=$1', [sinRol.id]);
  const r = await sNav.pedir('GET', '/api/instituciones/mis-solicitudes');
  assert.equal(r.status, 403);
  assert.equal(r.datos.code, 'CUENTA_SIN_ROL');
});
