import { useEffect, useRef } from 'react';
import L from 'leaflet';
import iconoUrl from 'leaflet/dist/images/marker-icon.png';
import icono2xUrl from 'leaflet/dist/images/marker-icon-2x.png';
import sombraUrl from 'leaflet/dist/images/marker-shadow.png';

// Vite no resuelve solo las rutas de los íconos de Leaflet.
// Además, Leaflet antepone su propia carpeta de imágenes a estas URL y las duplica;
// al quitar _getIconUrl usa las URL tal cual.
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({ iconUrl: iconoUrl, iconRetinaUrl: icono2xUrl, shadowUrl: sombraUrl });

const PANAMA = [8.9824, -79.5199];

// Pin con la marca de Ecoriz (en vez del marcador azul por defecto), con onda en la base
const ICONO_PIN = L.divIcon({
  className: 'pin-mapa',
  html: '<span class="pin-mapa-onda"></span><svg viewBox="0 0 40 52" width="40" height="52" aria-hidden="true">'
    + '<defs><linearGradient id="pmg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5fd18a"/><stop offset="1" stop-color="#14663f"/></linearGradient></defs>'
    + '<path d="M20 2C10.6 2 3.5 9.1 3.5 18.2 3.5 30 20 49 20 49s16.5-19 16.5-30.8C36.5 9.1 29.4 2 20 2Z" fill="url(#pmg)" stroke="#fff" stroke-width="2.5"/>'
    + '<path d="M13 23.5c-.6-7 4-11.6 12.6-11.7.1 7.7-4.3 12.1-12.6 11.7Z" fill="#fff"/><path d="M13.4 23.2c3-3.6 6.2-6.4 10-8.8" stroke="#2fa865" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>',
  iconSize: [40, 52],
  iconAnchor: [20, 50],
});

/**
 * Mapa con Leaflet + OpenStreetMap (D-11).
 *  - posicion: { lat, lng } del punto principal (o null)
 *  - onElegir(lat, lng): si se pasa, el clic en el mapa elige el punto (CU-01)
 *  - otros: [{ lat, lng, texto }] reportes cercanos
 */
export default function MapaReportes({ posicion, onElegir, otros = [], altura = 320, etiqueta = 'Mapa' }) {
  const contenedor = useRef(null);
  const mapa = useRef(null);
  const capa = useRef(null);
  const onElegirRef = useRef(onElegir);
  onElegirRef.current = onElegir;

  useEffect(() => {
    const m = L.map(contenedor.current).setView(posicion ? [posicion.lat, posicion.lng] : PANAMA, 16);
    // Stadia "OSM Bright" (datos de OpenStreetMap): {r} pide teselas @2x en pantallas de alta densidad,
    // así se ve nítido con el escalado de Windows o en celulares. En localhost no pide clave.
    // Si falla (otra máquina sin clave, sin red), se cambia solo al mapa estándar de OpenStreetMap.
    const hd = L.tileLayer('https://tiles.stadiamaps.com/tiles/osm_bright/{z}/{x}/{y}{r}.png', {
      maxZoom: 20,
      attribution: '&copy; <a href="https://stadiamaps.com/">Stadia Maps</a> &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    let fallos = 0;
    hd.on('tileerror', () => {
      fallos += 1;
      if (fallos !== 3) return;
      m.removeLayer(hd);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(m);
    });
    capa.current = L.layerGroup().addTo(m);
    m.on('click', (e) => { if (onElegirRef.current) onElegirRef.current(e.latlng.lat, e.latlng.lng); });
    mapa.current = m;
    return () => { m.remove(); mapa.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapa.current) return;
    capa.current.clearLayers();
    if (posicion) {
      L.marker([posicion.lat, posicion.lng], { icon: ICONO_PIN, keyboard: false }).addTo(capa.current);
      mapa.current.setView([posicion.lat, posicion.lng], mapa.current.getZoom());
    }
    otros.forEach((o) => {
      L.circleMarker([o.lat, o.lng], { radius: 9, color: '#fff', weight: 2.5, fillColor: '#f0a93b', fillOpacity: 0.95 })
        .bindTooltip(o.texto).addTo(capa.current);
    });
  }, [posicion, otros]);

  return <div ref={contenedor} className="mapa" style={{ height: altura }} role="region" aria-label={etiqueta} />;
}
