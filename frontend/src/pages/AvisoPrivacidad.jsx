import { Link } from 'react-router-dom';
import { AVISO_VERSION } from '../utils/reglas.js';

// Aviso de privacidad integral (DEC-02). Estructura pedida por la LFPDPPP (Cámara de Diputados, 2025).
// IMPORTANTE: los datos marcados [completar] los debe llenar el equipo responsable. El sitio NO se
// publica mientras quede alguno vacío. Si cambia el texto, cambia también AVISO_VERSION en el
// backend (lib/aceptaciones.js) y en utils/reglas.js: el sistema volverá a pedir la aceptación.
const Pendiente = ({ children }) => <mark className="aviso-pendiente">[completar: {children}]</mark>;

export default function AvisoPrivacidad() {
  return <section className="container inner-page aviso-privacidad">
    <span className="section-kicker">Nexo Ñuu · Privacidad</span>
    <h1>Aviso de privacidad</h1>
    <p className="page-intro">Versión {AVISO_VERSION}. Explica qué datos personales trata Nexo Ñuu, para qué los usa, quién los ve y cómo puedes ejercer tus derechos.</p>

    <h2>1. Quién es responsable de tus datos</h2>
    <p>Responsable: <Pendiente>nombre de la persona o institución responsable</Pendiente>.</p>
    <p>Domicilio: <Pendiente>domicilio para oír y recibir notificaciones</Pendiente>.</p>
    <p>Medio de contacto para privacidad: <Pendiente>correo electrónico o teléfono</Pendiente>.</p>

    <h2>2. Qué datos tratamos</h2>
    <ul>
      <li><strong>Cuenta:</strong> nombre, correo electrónico, contraseña protegida (nunca la guardamos en claro) y, si la usas, el identificador de tu cuenta de Google.</li>
      <li><strong>CURP (solo voluntariado):</strong> la usamos al registrarte para confirmar que tiene un formato válido, que tienes 18 años o más y que no tienes otra cuenta. <strong>No guardamos la CURP:</strong> guardamos solo una huella cifrada que no permite conocerla y que sirve para impedir cuentas repetidas. No consultamos al RENAPO.</li>
      <li><strong>Declaraciones:</strong> la fecha en que comprobamos tu mayoría de edad y la versión del aviso que aceptaste. No guardamos copias de identificaciones ni de comprobantes de estudios.</li>
      <li><strong>Perfil de voluntariado (opcional):</strong> comunidad de referencia, disponibilidad, habilidades, lenguas y variantes que hablas y una presentación breve.</li>
      <li><strong>Participación:</strong> tus postulaciones a jornadas y a etapas de círculos de estudio, su estado, las horas de formación inicial que la institución confirmó y tu avance en las capacitaciones (qué pasos marcaste como vistos).</li>
      <li><strong>Evaluaciones como persona asesora:</strong> al terminar una etapa, la institución organizadora califica asistencia, trato y cumplimiento de 1 a 3, sin comentarios escritos. Tú las ves completas en «Mis evaluaciones».</li>
      <li><strong>Instituciones:</strong> nombre, tipo, descripción, sitio web y CLUNI de la organización, y el nombre y correo de la persona que la representa.</li>
      <li><strong>Datos técnicos de seguridad:</strong> sesiones abiertas y su vigencia.</li>
    </ul>
    <p>No tratamos datos de las personas que aprenden: Nexo Ñuu no tiene un padrón de personas beneficiarias, solo totales sin nombres. No tratamos datos personales sensibles.</p>

    <h2>3. Para qué los usamos</h2>
    <ul>
      <li>Crear y proteger tu cuenta, confirmar tu correo y recuperar el acceso.</li>
      <li>Permitir que te postules a jornadas y que la institución organizadora revise tu postulación.</li>
      <li>Verificar a las instituciones antes de que publiquen jornadas.</li>
      <li>Enviarte avisos sobre tus postulaciones o sobre tu cuenta.</li>
      <li>Mostrarte capacitaciones y guardar tu avance. La capacitación orienta: no sustituye la formación inicial ni genera constancia.</li>
    </ul>
    <p>No usamos tus datos para publicidad ni los vendemos.</p>

    <h2>4. Quién ve tus datos</h2>
    <ul>
      <li>La institución a la que te postulas ve tu nombre y el perfil que decidiste compartir. Tu correo solo lo ve después de aceptarte.</li>
      <li>La administración de Nexo Ñuu ve los datos de las cuentas para verificar instituciones y atender problemas.</li>
      <li><strong>Resumen de evaluaciones:</strong> otra institución solo ve el promedio de cada criterio y cuántas evaluaciones tienes si tú lo autorizas en «Mis evaluaciones» y te postulaste a uno de sus círculos. Puedes retirar ese permiso cuando quieras y tiene efecto inmediato. Si no lo autorizas, la institución no sabe si tienes evaluaciones.</li>
      <li><strong>YouTube (Google):</strong> algunos materiales de capacitación son videos de YouTube. Nexo Ñuu no se conecta con YouTube hasta que pulsas «Cargar video»; entonces el video se carga desde youtube-nocookie.com y Google puede recibir tu dirección IP y datos de tu navegador según sus propias políticas. Si no pulsas el botón, puedes leer el resumen del material sin conectarte.</li>
      <li>El proveedor de correo electrónico recibe tu dirección solo para entregarte los mensajes. <Pendiente>nombre del proveedor de correo y del hospedaje</Pendiente></li>
    </ul>
    <p>No transferimos tus datos a otras organizaciones sin tu consentimiento, salvo en los casos que la ley permite.</p>

    <h2>5. Tus derechos y cómo ejercerlos</h2>
    <p>Puedes pedir acceso a tus datos, su rectificación, su cancelación u oponerte a su tratamiento (derechos ARCO). Escribe al medio de contacto del punto 1 indicando tu nombre, el correo de tu cuenta y lo que solicitas. <Pendiente>plazo de respuesta y procedimiento</Pendiente></p>

    <h2>6. Cómo retirar tu consentimiento</h2>
    <p>Puedes retirar tu consentimiento en cualquier momento escribiendo al medio de contacto del punto 1. Si lo retiras, dejaremos de tratar tus datos para las finalidades de este aviso y tu cuenta dejará de poder usarse.</p>

    <h2>7. Cambios a este aviso</h2>
    <p>Si este aviso cambia, publicaremos la nueva versión en esta página y te pediremos aceptarla la próxima vez que entres.</p>

    <p className="aviso-nota">Fundamento: Ley Federal de Protección de Datos Personales en Posesión de los Particulares (Cámara de Diputados, 2025). [verificar: cotejar este texto con los artículos 14 y 15 de la ley vigente antes de publicarlo]</p>
    <p><Link className="btn btn-outline" to="/registro">Volver al registro</Link></p>
  </section>;
}
