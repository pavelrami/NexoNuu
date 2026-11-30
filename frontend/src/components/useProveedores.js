import { useEffect, useState } from 'react';
import { getProveedores } from '../api.js';

// Consulta una sola vez cómo envía correos el servidor (terminal o correo real).
let consulta = null;
export function useProveedores() {
  const [datos, setDatos] = useState(null);
  useEffect(() => {
    let activo = true;
    consulta = consulta || getProveedores().catch(() => ({ correo: 'terminal' }));
    consulta.then((d) => { if (activo) setDatos(d); });
    return () => { activo = false; };
  }, []);
  return datos;
}
