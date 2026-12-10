import { useEffect, useRef, useState } from 'react';

// Mapa de un solo punto (incremento K). Con `onElegir` la institución toca el mapa para marcar el lugar;
// sin él solo se muestra el punto. Leaflet se carga aparte para no pesar en las demás páginas.
const CENTRO_OAXACA = [17.06, -96.72];

export default function MapaPunto({ lat, lng, onElegir, alto = 280 }) {
  const caja = useRef(null);
  const mapa = useRef(null);
  const marca = useRef(null);
  const Lref = useRef(null);
  const elegir = useRef(onElegir);
  const punto = useRef({ lat, lng });
  elegir.current = onElegir;
  punto.current = { lat, lng };
  const [listo, setListo] = useState(false);
  const [error, setError] = useState(false);

  // Crea el mapa una sola vez.
  useEffect(() => {
    let vivo = true;
    Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]).then(([{ default: L }]) => {
      if (!vivo || !caja.current || mapa.current) return;
      Lref.current = L;
      const m = L.map(caja.current, { center: CENTRO_OAXACA, zoom: 8, scrollWheelZoom: false });
      m.attributionControl.setPrefix(false);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
      }).addTo(m);
      m.on('click', (e) => elegir.current?.(Math.round(e.latlng.lat * 1e6) / 1e6, Math.round(e.latlng.lng * 1e6) / 1e6));
      m.on('focus click', () => m.scrollWheelZoom.enable());
      m.on('blur mouseout', () => m.scrollWheelZoom.disable());
      mapa.current = m;
      setTimeout(() => vivo && m.invalidateSize(), 60);
      setListo(true);
    }).catch(() => vivo && setError(true));
    return () => { vivo = false; mapa.current?.remove(); mapa.current = null; marca.current = null; };
  }, []);

  // Pone, mueve o quita el marcador cuando cambia el punto.
  useEffect(() => {
    const L = Lref.current, m = mapa.current;
    if (!listo || !L || !m) return;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) { marca.current?.remove(); marca.current = null; return; }
    if (marca.current) marca.current.setLatLng([lat, lng]);
    else {
      const icono = L.divIcon({ className: 'mapa-punto-marca', html: '<span></span>', iconSize: [22, 22], iconAnchor: [11, 11] });
      marca.current = L.marker([lat, lng], { icon: icono, keyboard: false }).addTo(m);
    }
    // Se centra si es solo lectura, si el mapa está lejos o si el punto quedó fuera de la vista (por ejemplo, al buscar).
    if (!elegir.current || m.getZoom() < 13 || !m.getBounds().contains([lat, lng])) m.setView([lat, lng], Math.max(m.getZoom(), 15));
  }, [listo, lat, lng]);

  if (error) return <p className="p-msg p-msg--error" role="alert">No se pudo cargar el mapa.</p>;
  return <div ref={caja} className="mapa-punto" style={{ height: alto }}
    aria-label={onElegir ? 'Mapa: toca el lugar exacto' : 'Mapa con el lugar exacto'} />;
}

/** Dirección de OpenStreetMap con la ruta hasta el punto; el punto de salida lo elige la persona. */
export const enlaceComoLlegar = (lat, lng) => `https://www.openstreetmap.org/directions?route=%3B${lat}%2C${lng}#map=16/${lat}/${lng}`;
