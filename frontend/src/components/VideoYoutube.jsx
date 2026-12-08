import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icons.jsx';

// Reproductor de YouTube (Incremento H). Hasta pulsar «Cargar video» NO hay ninguna conexión con YouTube:
// ni iframe ni miniatura. Después se usa youtube-nocookie.com, con título y la política de referencia
// estricta. El identificador ya viene validado por el servidor; aquí se vuelve a comprobar el formato.
const ID = /^[A-Za-z0-9_-]{11}$/;

export default function VideoYoutube({ id, titulo }) {
  const [cargado, setCargado] = useState(false);
  if (!ID.test(id || '')) return null;
  if (!cargado) {
    return <div className="video-yt video-yt--espera">
      <p><Icon name="info" size={17} /> Este material tiene un video de YouTube. Al cargarlo, Google puede recibir tu dirección IP y datos de tu navegador
        (consulta el <Link to="/aviso-de-privacidad">aviso de privacidad</Link>). Si prefieres no cargarlo, el resumen de abajo tiene lo esencial.</p>
      <button type="button" className="btn btn-primary btn-sm" onClick={() => setCargado(true)}>Cargar video</button>
    </div>;
  }
  return <div className="video-yt">
    <iframe src={`https://www.youtube-nocookie.com/embed/${id}`} title={`Video: ${titulo}`} loading="lazy"
      referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
  </div>;
}
