// Consulta publica; conserva getJornadas() para codigo anterior.
async function publicGet(path, signal) {
  const response = await fetch(path, { signal });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || 'No se pudieron consultar las jornadas.');
    error.code = data.code;
    throw error;
  }
  return data;
}

export async function getJornadasConFiltros({ signal, filtros = {} } = {}) {
  const params = new URLSearchParams();
  for (const field of ['buscar', 'region', 'municipio', 'desde', 'hasta', 'lenguaId']) {
    const value = filtros[field];
    if (typeof value === 'string' && value.trim()) params.set(field, value.trim());
  }
  const suffix = params.toString();
  const data = await publicGet(`/api/jornadas${suffix ? `?${suffix}` : ''}`, signal);
  return {
    jornadas: Array.isArray(data.jornadas) ? data.jornadas : [],
    total: Number(data.total ?? data.jornadas?.length ?? 0)
  };
}

export const getOpcionesJornadas = ({ signal } = {}) => publicGet('/api/jornadas/opciones', signal);

export async function getJornadas({ signal } = {}) {
  const resultado = await getJornadasConFiltros({ signal });
  return resultado.jornadas;
}

async function authRequest(path, { method = 'GET', payload } = {}) {
  const response = await fetch(`/api/auth/${path}`, {
    method,
    credentials: 'same-origin',
    headers: payload ? { 'Content-Type': 'application/json' } : {},
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || 'No se pudo completar la solicitud.');
    error.code = data.code;
    throw error;
  }
  return data;
}
// Incremento E: el registro envía la declaración de edad y la aceptación del aviso (casillas marcadas por la persona).
export const register = (nombre, correo, password, { curp, aceptaAviso }) => authRequest('registro', { method: 'POST', payload: { nombre, correo, password, curp, aceptaAviso } });
export const registerInstitucion = (payload) => authRequest('registro-institucion', { method: 'POST', payload });
export const registrarAceptaciones = (payload) => authRequest('aceptaciones', { method: 'POST', payload });
export const verifyEmail = (token) => authRequest('verificar-correo', { method: 'POST', payload: { token } });
export const resendVerification = (correo) => authRequest('reenviar-verificacion', { method: 'POST', payload: { correo } });
export const login = (correo, password) => authRequest('login', { method: 'POST', payload: { correo, password } });
export const authMe = () => authRequest('me');
export const logout = () => authRequest('logout', { method: 'POST' });

export const requestPasswordReset = (correo) => authRequest('solicitar-recuperacion', { method: 'POST', payload: { correo } });
export const resetPassword = (token, password) => authRequest('restablecer-contrasena', { method: 'POST', payload: { token, password } });


// Incremento 3: datos privados del voluntario.
async function volunteerRequest(path, { method = 'GET', payload } = {}) {
  const response = await fetch(`/api/voluntarios/${path}`, {
    method,
    credentials: 'same-origin',
    headers: payload ? { 'Content-Type': 'application/json' } : {},
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || 'No fue posible consultar el voluntariado.');
    error.code = data.code;
    throw error;
  }
  return data;
}
export const getVolunteerCatalogs = () => volunteerRequest('catalogos');
export const getVolunteerProfile = () => volunteerRequest('me');
export const saveVolunteerProfile = (perfil) => volunteerRequest('me', { method: 'PUT', payload: perfil });

// Incremento 4.2: ficha publica de una jornada vigente.
export const getDetalleJornada = (id, { signal } = {}) => publicGet(`/api/jornadas/${encodeURIComponent(id)}`, signal);

// Incremento 4.3: postulaciones propias (requieren sesion).
async function postulacionesRequest(path, { method='GET', payload }={}) {
  const response = await fetch(`/api/postulaciones${path}`, {
    method, credentials:'same-origin',
    headers: payload ? { 'Content-Type':'application/json' } : {},
    body: payload ? JSON.stringify(payload) : undefined
  });
  const data=await response.json().catch(()=>({}));
  if (!response.ok) {
    const error=new Error(data.message||'No fue posible completar la solicitud.');
    error.code=data.code; throw error;
  }
  return data;
}
export const getMisPostulaciones=()=>postulacionesRequest('/mias');
export const postularJornada=(jornadaId)=>postulacionesRequest('/',{method:'POST',payload:{jornadaId}});
export const retirarPostulacion=(id)=>postulacionesRequest(`/${encodeURIComponent(id)}/retirar`,{method:'PATCH'});

// Incremento 5.1: solicitudes institucionales (cuenta verificada, sin permisos automaticos).
async function institutionRequest(path, { method='GET', payload }={}) {
  const response=await fetch(`/api/instituciones/${path}`, {
    method, credentials:'same-origin',
    headers: payload ? { 'Content-Type':'application/json' } : {},
    body: payload ? JSON.stringify(payload) : undefined
  });
  const data=await response.json().catch(()=>({}));
  if (!response.ok) {
    const error=new Error(data.message || 'No se pudo procesar la solicitud institucional.');
    error.code=data.code; throw error;
  }
  return data;
}
export const getInstitutionRequests=()=>institutionRequest('mis-solicitudes');

// Incremento 5.2: exclusivamente administradores (validacion real en Express).
async function adminRequest(path,{method='GET',payload}={}) {
  const response=await fetch(`/api/admin/${path}`,{
    method,credentials:'same-origin',
    headers:payload?{'Content-Type':'application/json'}:{},
    body:payload?JSON.stringify(payload):undefined
  });
  const data=await response.json().catch(()=>({}));
  if(!response.ok){const e=new Error(data.message||'Acceso denegado.');e.code=data.code;throw e;}
  return data;
}
export const getAdminInstitutions=()=>adminRequest('instituciones');
export const decideInstitution=(id,accion,motivo)=>adminRequest(`instituciones/${encodeURIComponent(id)}/decision`,{method:'PATCH',payload:{accion,motivo}});
export const decideRepresentative=(id,usuarioId,accion,motivo)=>adminRequest(`instituciones/${encodeURIComponent(id)}/representantes/${encodeURIComponent(usuarioId)}`,{method:'PATCH',payload:{accion,motivo}});

// Incremento 5.3: representante autorizado. Todas las operaciones se protegen en Express.
async function representativeRequest(path,{method='GET',payload}={}){
 const response=await fetch(`/api/panel-institucional/${path}`,{method,credentials:'same-origin',headers:payload?{'Content-Type':'application/json'}:{},body:payload?JSON.stringify(payload):undefined});
 const data=await response.json().catch(()=>({}));
 if(!response.ok){const e=new Error(data.message||'Error de gestion institucional.');e.code=data.code;throw e;}
 return data;
}
export const getRepresentativeInstitutions=()=>representativeRequest('instituciones');
export const getRepresentativeCommunities=()=>representativeRequest('comunidades');
export const getRepresentativeMunicipios=()=>representativeRequest('municipios');
export const getRepresentativeLenguas=()=>representativeRequest('lenguas');
export const getRepresentativeJornadas=id=>representativeRequest(`instituciones/${encodeURIComponent(id)}/jornadas`);
export const createRepresentativeJornada=(id,payload)=>representativeRequest(`instituciones/${encodeURIComponent(id)}/jornadas`,{method:'POST',payload});
export const publishRepresentativeDemo=(id,jornadaId)=>representativeRequest(`instituciones/${encodeURIComponent(id)}/jornadas/${encodeURIComponent(jornadaId)}/publicar`,{method:'PATCH'});

// Incremento 5.4: consultas y decisiones exclusivas de representantes.
export const getRepresentativeApplications=(id,jornadaId)=>representativeRequest(`instituciones/${encodeURIComponent(id)}/jornadas/${encodeURIComponent(jornadaId)}/postulaciones`);
// RN-19: al aceptar, la institución confirma que comprobó la mayoría de edad (edadComprobada).
export const decideRepresentativeApplication=(id,jornadaId,postulacionId,estado,edadComprobada=false)=>representativeRequest(`instituciones/${encodeURIComponent(id)}/jornadas/${encodeURIComponent(jornadaId)}/postulaciones/${encodeURIComponent(postulacionId)}/decision`,{method:'PATCH',payload:{estado,edadComprobada}});

// Incremento 5.5: ciclo de vida DEMO con validacion de permisos y auditoria.
export const editRepresentativeDraft = (institutionId, jornadaId, payload) =>
  representativeRequest(`instituciones/${encodeURIComponent(institutionId)}/jornadas/${encodeURIComponent(jornadaId)}/editar`, { method: 'PATCH', payload });
export const transitionRepresentativeDemo = (institutionId, jornadaId, accion, motivo, extra = {}) =>
  representativeRequest(`instituciones/${encodeURIComponent(institutionId)}/jornadas/${encodeURIComponent(jornadaId)}/transicion`, { method: 'PATCH', payload: { accion, motivo, ...extra } });
export const getRepresentativeJornadaHistory = (institutionId, jornadaId) =>
  representativeRequest(`instituciones/${encodeURIComponent(institutionId)}/jornadas/${encodeURIComponent(jornadaId)}/historial`);

// Incremento 6.1: registro de avances de coordinación de jornadas DEMO.
export const getRepresentativeSeguimientos = (institutionId, jornadaId) =>
  representativeRequest(`instituciones/${encodeURIComponent(institutionId)}/jornadas/${encodeURIComponent(jornadaId)}/seguimientos`);
export const createRepresentativeSeguimiento = (institutionId, jornadaId, payload) =>
  representativeRequest(`instituciones/${encodeURIComponent(institutionId)}/jornadas/${encodeURIComponent(jornadaId)}/seguimientos`, { method: 'POST', payload });

// Incremento 7: indicadores publicos agregados y referencia historica.
export const getEstadisticas = ({ signal } = {}) => publicGet('/api/estadisticas', signal);
export const getJornadasHistoricas = ({ signal } = {}) => publicGet('/api/jornadas/historicas', signal);

// Incremento 8: modo de envío de correo.
export const getProveedores = () => authRequest('proveedores');

// Incremento 8: administracion general.
export const getAdminResumen = () => adminRequest('resumen');
export const getAdminUsuarios = (buscar = '') => adminRequest(`usuarios${buscar ? `?buscar=${encodeURIComponent(buscar)}` : ''}`);
export const setAdminUsuarioEstado = (id, estado, motivo) => adminRequest(`usuarios/${encodeURIComponent(id)}/estado`, { method: 'PATCH', payload: { estado, motivo } });
export const setAdminUsuarioAdmin = (id, accion, motivo) => adminRequest(`usuarios/${encodeURIComponent(id)}/admin`, { method: 'PATCH', payload: { accion, motivo } });
export const revokeInstitution = (id, motivo) => adminRequest(`instituciones/${encodeURIComponent(id)}/revocar`, { method: 'PATCH', payload: { motivo } });
export const getAdminJornadas = () => adminRequest('jornadas');
export const cancelAdminJornada = (id, motivo) => adminRequest(`jornadas/${encodeURIComponent(id)}/cancelar`, { method: 'PATCH', payload: { motivo } });

// Incremento G: círculos de estudio. Público, voluntariado (postulación como asesor) y panel institucional.
export const getCirculos = ({ signal } = {}) => publicGet('/api/circulos', signal);
export const getCirculo = (id, { signal } = {}) => publicGet(`/api/circulos/${encodeURIComponent(id)}`, signal);
async function asesorRequest(path, { method = 'GET', payload } = {}) {
  const response = await fetch(`/api/postulaciones-asesor${path}`, {
    method, credentials: 'same-origin',
    headers: payload ? { 'Content-Type': 'application/json' } : {},
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) { const e = new Error(data.message || 'No fue posible completar la solicitud.'); e.code = data.code; throw e; }
  return data;
}
export const getMisPostulacionesAsesor = () => asesorRequest('/mias');
export const postularAsesor = (etapaId) => asesorRequest('', { method: 'POST', payload: { etapaId } });
export const retirarPostulacionAsesor = (id) => asesorRequest(`/${encodeURIComponent(id)}/retirar`, { method: 'PATCH' });
export const bajaPostulacionAsesor = (id) => asesorRequest(`/${encodeURIComponent(id)}/baja`, { method: 'PATCH' });

const circ = (inst, path) => `instituciones/${encodeURIComponent(inst)}/${path}`;
export const getPanelCirculos = (inst) => representativeRequest(circ(inst, 'circulos'));
export const createPanelCirculo = (inst, payload) => representativeRequest(circ(inst, 'circulos'), { method: 'POST', payload });
export const editPanelCirculo = (inst, id, payload) => representativeRequest(circ(inst, `circulos/${encodeURIComponent(id)}`), { method: 'PUT', payload });
export const estadoPanelCirculo = (inst, id, accion, motivo) => representativeRequest(circ(inst, `circulos/${encodeURIComponent(id)}/estado`), { method: 'PATCH', payload: { accion, motivo } });
export const cerrarPanelEtapa = (inst, etapaId, payload) => representativeRequest(circ(inst, `etapas/${encodeURIComponent(etapaId)}/cerrar`), { method: 'PATCH', payload });
export const getPanelEtapaPostulaciones = (inst, etapaId) => representativeRequest(circ(inst, `etapas/${encodeURIComponent(etapaId)}/postulaciones`));
export const decidirAsesor = (inst, id, estado, requisitosConfirmados) => representativeRequest(circ(inst, `postulaciones-asesor/${encodeURIComponent(id)}/decision`), { method: 'PATCH', payload: { estado, requisitosConfirmados } });
export const confirmarFormacionAsesor = (inst, id, payload) => representativeRequest(circ(inst, `postulaciones-asesor/${encodeURIComponent(id)}/formacion`), { method: 'PATCH', payload });
export const bajaAsesorPanel = (inst, id, motivo) => representativeRequest(circ(inst, `postulaciones-asesor/${encodeURIComponent(id)}/baja`), { method: 'PATCH', payload: { motivo } });

// Incremento H: biblioteca, capacitación, revisión de contenido y evaluación de asesores.
async function jsonRequest(url, { method = 'GET', payload } = {}) {
  const response = await fetch(url, {
    method, credentials: 'same-origin',
    headers: payload ? { 'Content-Type': 'application/json' } : {},
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) { const e = new Error(data.message || 'No fue posible completar la solicitud.'); e.code = data.code; throw e; }
  return data;
}
const enc = encodeURIComponent;
export const getBiblioteca = ({ signal } = {}) => publicGet('/api/contenidos', signal);
export const getRecurso = (id, { signal } = {}) => publicGet(`/api/contenidos/${enc(id)}`, signal);
export const getMisCapacitaciones = () => jsonRequest('/api/capacitaciones');
export const getMiCapacitacion = (id) => jsonRequest(`/api/capacitaciones/${enc(id)}`);
export const marcarPasoVisto = (id, pasoId) => jsonRequest(`/api/capacitaciones/${enc(id)}/pasos/${enc(pasoId)}/visto`, { method: 'POST' });
export const getMisEvaluaciones = () => jsonRequest('/api/voluntarios/me/evaluaciones');
export const setCompartirEvaluaciones = (compartir) => jsonRequest('/api/voluntarios/me/compartir-evaluaciones', { method: 'PATCH', payload: { compartir } });
export const getRevision = () => jsonRequest('/api/revision/contenidos');
export const decidirRevision = (id, payload) => jsonRequest(`/api/revision/contenidos/${enc(id)}`, { method: 'PATCH', payload });
export const getPanelContenidos = (inst) => representativeRequest(circ(inst, 'contenidos'));
export const createPanelContenido = (inst, payload) => representativeRequest(circ(inst, 'contenidos'), { method: 'POST', payload });
export const editPanelContenido = (inst, id, payload) => representativeRequest(circ(inst, `contenidos/${enc(id)}`), { method: 'PUT', payload });
export const getPanelCapacitaciones = (inst) => representativeRequest(circ(inst, 'capacitaciones'));
export const createPanelCapacitacion = (inst, payload) => representativeRequest(circ(inst, 'capacitaciones'), { method: 'POST', payload });
export const editPanelCapacitacion = (inst, id, payload) => representativeRequest(circ(inst, `capacitaciones/${enc(id)}`), { method: 'PUT', payload });
export const evaluarAsesor = (inst, id, payload) => representativeRequest(circ(inst, `postulaciones-asesor/${enc(id)}/evaluacion`), { method: 'POST', payload });
export const getResumenEvaluaciones = (inst, id) => representativeRequest(circ(inst, `postulaciones-asesor/${enc(id)}/resumen-evaluaciones`));
// Incremento K: avance de lectura, materiales de la administración y ubicación real.
export const getMisTerminados = () => jsonRequest('/api/contenidos/mios/terminados');
export const marcarTerminado = (id, terminado) => jsonRequest(`/api/contenidos/${enc(id)}/terminado`, { method: terminado ? 'POST' : 'DELETE' });
export const crearMaterialAdmin = (payload) => jsonRequest('/api/revision/contenidos', { method: 'POST', payload });
export const getUbicacion = (tipo, id) => jsonRequest(`/api/ubicaciones/${tipo}/${enc(id)}`);
export const guardarUbicacion = (inst, tipo, id, payload) => jsonRequest(`/api/ubicaciones/instituciones/${enc(inst)}/${tipo}/${enc(id)}`, { method: 'PUT', payload });
// Ajuste del 2026-12-09: buscador de direcciones y revisión de círculos por la administración.
export const buscarLugar = (q) => jsonRequest(`/api/ubicaciones/buscar?q=${enc(q)}`);
export const lugarDePunto = (lat, lng) => jsonRequest(`/api/ubicaciones/inverso?lat=${enc(lat)}&lng=${enc(lng)}`);
export const getCirculosRevision = () => jsonRequest('/api/admin/circulos');
export const decidirCirculoRevision = (id, payload) => jsonRequest(`/api/admin/circulos/${enc(id)}`, { method: 'PATCH', payload });
