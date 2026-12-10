import 'dotenv/config';
import express from 'express';
import { pool } from './db.js';
import authRoutes from './routes/auth.js';
import phoneRoutes from './routes/phone.js';
import volunteerRoutes from './routes/voluntarios.js';
import jornadasRoutes from './routes/jornadas.js';
import postulacionesRoutes from './routes/postulaciones.js';
import institucionesRoutes from './routes/instituciones.js';
import adminRoutes from './routes/admin.js';
import revisionCirculosRoutes from './routes/revisionCirculos.js';
import panelInstitucionalRoutes from './routes/panelInstitucional.js';
import panelCirculosRoutes from './routes/panelCirculos.js';
import circulosRoutes from './routes/circulos.js';
import postulacionesAsesorRoutes from './routes/postulacionesAsesor.js';
import panelCapacitacionRoutes from './routes/panelCapacitacion.js';
import contenidosRoutes from './routes/contenidos.js';
import capacitacionesRoutes from './routes/capacitaciones.js';
import revisionRoutes from './routes/revision.js';
import ubicacionesRoutes from './routes/ubicaciones.js';
import estadisticasRoutes from './routes/estadisticas.js';
import googleRoutes from './routes/google.js';

// La aplicación se arma aquí y se exporta sin abrir el puerto: así las pruebas de integración
// pueden levantarla en un puerto temporal. index.js es quien llama a listen().
const app = express();
app.disable('x-powered-by');
// Detrás de nginx en el VPS: la IP real llega en X-Forwarded-For desde el propio servidor.
app.set('trust proxy', 'loopback');
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', async (_req, res) => {
  if (!pool) return res.json({ api: 'conectada', database: 'sin_configurar' });
  try {
    await pool.query('SELECT 1');
    res.json({ api: 'conectada', database: 'conectada' });
  } catch {
    res.json({ api: 'conectada', database: 'no_disponible' });
  }
});

// Incremento 8: acceso con Google (antes del router general de autenticación).
app.use('/api/auth/google', googleRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/auth/telefono', phoneRoutes);
app.use('/api/voluntarios', volunteerRoutes);

// Incremento 4.1: búsqueda pública de jornadas y sus filtros.
app.use('/api/jornadas', jornadasRoutes);
app.use('/api/postulaciones', postulacionesRoutes);
app.use('/api/instituciones', institucionesRoutes);
app.use('/api/admin/circulos', revisionCirculosRoutes);
app.use('/api/admin', adminRoutes);
// Versión 2 · Incremento G: círculos de estudio. Va antes del panel general; las rutas que no coinciden siguen de largo.
app.use('/api/panel-institucional/instituciones/:id', panelCirculosRoutes);
app.use('/api/panel-institucional/instituciones/:id', panelCapacitacionRoutes);
app.use('/api/panel-institucional', panelInstitucionalRoutes);
app.use('/api/circulos', circulosRoutes);
app.use('/api/postulaciones-asesor', postulacionesAsesorRoutes);
app.use('/api/contenidos', contenidosRoutes);
app.use('/api/capacitaciones', capacitacionesRoutes);
app.use('/api/revision', revisionRoutes);
// Incremento K: ubicación real, solo para personas aceptadas y la institución.
app.use('/api/ubicaciones', ubicacionesRoutes);
// Incremento 7: indicadores publicos agregados (sin datos personales).
app.use('/api/estadisticas', estadisticasRoutes);

app.use((req, res) => res.status(404).json({ code: 'NO_ENCONTRADO', message: 'Ruta no encontrada' }));
// Errores no previstos (por ejemplo, JSON mal formado): respuesta { code, message } sin detalles técnicos.
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ code: 'JSON_INVALIDO', message: 'La solicitud no tiene un formato válido.' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ code: 'DEMASIADO_GRANDE', message: 'La solicitud es demasiado grande.' });
  console.error('Error no controlado:', err?.code || err?.message);
  return res.status(500).json({ code: 'ERROR_INTERNO', message: 'Ocurrió un error. Intenta más tarde.' });
});
export default app;
