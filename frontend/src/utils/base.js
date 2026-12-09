import { useLocation } from 'react-router-dom';

// Con sesión de voluntariado, jornadas, círculos y sedes se abren DENTRO del panel (/mi-espacio/...).
// Las mismas páginas sirven para el visitante (sin prefijo) y para el panel (con prefijo).
export const BASE_PANEL = '/mi-espacio';

export function useBase() {
  const { pathname } = useLocation();
  return pathname.startsWith(`${BASE_PANEL}/`) ? BASE_PANEL : '';
}
