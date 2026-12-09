import { Link } from 'react-router-dom';
import Brand from './Brand.jsx';

export default function Footer() {
  return <footer className="footer footer--simple">
    <div className="container footer-fila">
      <Brand />
      <nav aria-label="Pie de página" className="footer-enlaces">
        <Link to="/jornadas">Jornadas</Link>
        <Link to="/circulos">Círculos</Link>
        <Link to="/biblioteca">Materiales</Link>
        <Link to="/sedes">Sedes</Link>
        <Link to="/programas">Otros programas</Link>
        <Link to="/aviso-de-privacidad">Aviso de privacidad</Link>
        <a href="mailto:22161118@itoaxaca.edu.mx">Contacto</a>
      </nav>
    </div>
    <p className="container footer-legal">© {new Date().getFullYear()} Nexo Ñuu · Proyecto integrador, Ingeniería en Sistemas Computacionales. No imparte clases ni sustituye a las instituciones educativas.</p>
  </footer>;
}
