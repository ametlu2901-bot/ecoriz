import { useEffect, useRef } from 'react';

/**
 * Fondo del acceso: ilustración vectorial de Ciudad de Panamá dibujada a mano en SVG
 * (cielo, Cerro Ancón con la bandera, skyline con El Tornillo, bahía con veleros, costanera,
 * colinas, el pin de Ecoriz y contenedores de reciclaje), con capas animadas y paralaje.
 * variante "dia" (ciudadanos) o "noche" (personal): la noche tiene su propia paleta, no un filtro.
 * Decorativo: aria-hidden.
 */
const W = 1600;
const H = 900;

function aleatorio(semilla) {
  let s = semilla;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
const r = aleatorio(23);

// ---------- Paletas ----------
const PALETAS = {
  dia: {
    cielo: ['#8ed3d3', '#dcefe2', '#fde6b6'], halo: '#fff1bd', haloOp: 0.95,
    nube: ['#ffffff', '#e3f1ee'], lejos: '#a9cfc2', lejos2: '#92c1ae', bruma: '#eaf5ec',
    ancon: ['#7fbf8f', '#5ea877'], edif: ['#b3cfd4', '#98bcc6', '#86adba', '#c4dadb'], edifSombra: '#4f7d8e',
    ventana: '#ffffff', ventanaOp: 0.5, tornillo: ['#8cc7d3', '#3f7f97'], banda: '#e8f5f7',
    agua: ['#a6dde3', '#5fb3c9'], brilloAgua: '#ffffff', costa: '#d8cfa4', calle: '#f4efe0',
    colinaMedia: ['#7cc47b', '#4c9f5d'], colinaMedia2: ['#6fb974', '#3f8f53'], colinaCerca: ['#8fd16a', '#4ea64e'],
    sendero: '#e9dcae', copa: '#3f9a52', copaLuz: '#7fcf6b', copaSombra: '#2a7a43', tronco: '#7a5236',
    palma: '#3d9a55', palmaLuz: '#6cc06a', hoja: ['#5fbf5a', '#21803f'], hojaNervio: '#c8f0b8', pasto: '#3b8f47',
    pin: ['#ffe08a', '#f0a93b', '#c97a12'], sombra: '#1d5a35', cajas: ['#2fa865', '#2b7bd6', '#f2b632'],
    velaLuz: '#ffffff', velaSombra: '#d9e6ea', casco: '#c4553f',
  },
  noche: {
    cielo: ['#050f1b', '#0d2b42', '#24505b'], halo: '#d6ecff', haloOp: 0.35,
    nube: ['#3a5566', '#22394a'], lejos: '#1b3a48', lejos2: '#163340', bruma: '#1d4552',
    ancon: ['#1d4a45', '#143a36'], edif: ['#1f3a4a', '#1a3343', '#16303f', '#22404f'], edifSombra: '#0d2230',
    ventana: '#ffd27a', ventanaOp: 0.18, tornillo: ['#2b5266', '#1c3c4e'], banda: '#5d8ea3',
    agua: ['#1f4a5e', '#0c2233'], brilloAgua: '#ffe7a8', costa: '#3c4a3e', calle: '#8a8f7a',
    colinaMedia: ['#1d4a3c', '#123528'], colinaMedia2: ['#1a4537', '#0f3024'], colinaCerca: ['#22573e', '#123a28'],
    sendero: '#5b5a46', copa: '#17402f', copaLuz: '#2d6a48', copaSombra: '#0d2b1f', tronco: '#3a2c22',
    palma: '#1b4a36', palmaLuz: '#2e6c4a', hoja: ['#22603c', '#0e3522'], hojaNervio: '#4f8f68', pasto: '#1c4a33',
    pin: ['#ffe9a8', '#f4b13f', '#c97a12'], sombra: '#06180f', cajas: ['#2a8a57', '#2a64a8', '#c99a2e'],
    velaLuz: '#c7d6de', velaSombra: '#8ea6b2', casco: '#7a3a2e',
  },
};

// ---------- Datos fijos (siempre el mismo dibujo) ----------
const ESTRELLAS = Array.from({ length: 90 }, () => ({
  x: r() * W, y: 140 + r() * 360, rad: 0.6 + r() * 1.5, d: (r() * 4).toFixed(2), t: (2.4 + r() * 3).toFixed(2),
}));
// Skyline: [x, ancho, alto, tono, remate]  (remate: 0 plano, 1 antena, 2 escalonado, 3 inclinado)
const EDIFICIOS = [
  [470, 30, 120, 0, 0], [497, 26, 168, 1, 1], [525, 38, 132, 2, 2], [569, 30, 205, 3, 1], [601, 40, 150, 0, 3],
  [685, 34, 226, 1, 1], [723, 44, 178, 2, 2], [771, 28, 140, 3, 0], [803, 36, 244, 0, 1], [843, 30, 162, 1, 3],
  [877, 40, 120, 2, 0], [921, 28, 96, 3, 2], [953, 34, 78, 0, 0],
];
const BASE_CIUDAD = 612;
const VENTANAS_NOCHE = EDIFICIOS.flatMap(([x, w, h]) => Array.from({ length: Math.round(h / 14) }, () => ({
  x: x + 3 + Math.floor(r() * ((w - 8) / 7)) * 7, y: BASE_CIUDAD - h + 8 + Math.floor(r() * ((h - 16) / 9)) * 9,
  d: (r() * 6).toFixed(2),
})));
const HOJAS_CAEN = Array.from({ length: 11 }, (_, i) => ({
  x: 80 + i * 140 + r() * 60, d: (-r() * 14).toFixed(2), t: (12 + r() * 8).toFixed(2), s: 0.8 + r() * 0.7,
}));
const LUCIERNAGAS = Array.from({ length: 28 }, () => ({
  x: 30 + r() * 1100, y: 620 + r() * 260, d: (-r() * 8).toFixed(2), t: (5 + r() * 6).toFixed(2),
}));
const PIN = { x: 497, punta: 710 };

// ---------- Piezas ----------
function Nube({ x, y, s = 1, duracion, retraso }) {
  return (
    <g className="nube-dibujo" style={{ animationDuration: `${duracion}s`, animationDelay: `${retraso}s` }}>
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <ellipse cx="6" cy="22" rx="92" ry="10" fill="url(#g-nube-sombra)" />
        <path fill="url(#g-nube)" d="M-86 18C-96 2-80-14-60-10-56-34-28-42-8-28 2-52 44-54 56-28 76-36 98-20 92 0 104 4 104 20 92 22Z" />
        <path fill="#fff" opacity=".55" d="M-50-6C-44-22-26-28-12-20M8-30C18-44 40-44 50-28" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      </g>
    </g>
  );
}

function Arbusto({ x, y, s = 1, P }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="2" cy="2" rx="30" ry="6" fill={P.sombra} opacity=".25" />
      <circle cx="-14" cy="-14" r="16" fill={P.copaSombra} />
      <circle cx="12" cy="-16" r="17" fill={P.copaSombra} />
      <circle cx="-8" cy="-20" r="17" fill={P.copa} />
      <circle cx="10" cy="-26" r="16" fill={P.copa} />
      <circle cx="-2" cy="-34" r="13" fill={P.copa} />
      <circle cx="-6" cy="-38" r="6" fill={P.copaLuz} opacity=".8" />
      <circle cx="12" cy="-32" r="5" fill={P.copaLuz} opacity=".6" />
    </g>
  );
}

function Arbol({ x, y, s = 1, P, retraso = 0 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="4" cy="2" rx="62" ry="10" fill={P.sombra} opacity=".28" />
      <path d="M-7 0C-5-30-9-60-2-92L6-92C10-60 6-30 9 0Z" fill={P.tronco} />
      <path d="M0-60C-14-72-26-76-36-90M3-70C14-80 24-86 32-100" stroke={P.tronco} strokeWidth="5" fill="none" strokeLinecap="round" />
      <g className="copa-dibujo" style={{ animationDelay: `${retraso}s` }}>
        <circle cx="-34" cy="-108" r="32" fill={P.copaSombra} />
        <circle cx="34" cy="-112" r="34" fill={P.copaSombra} />
        <circle cx="-20" cy="-128" r="36" fill={P.copa} />
        <circle cx="24" cy="-136" r="36" fill={P.copa} />
        <circle cx="0" cy="-160" r="32" fill={P.copa} />
        <circle cx="-44" cy="-128" r="22" fill={P.copa} />
        <circle cx="48" cy="-128" r="22" fill={P.copa} />
        <circle cx="-12" cy="-172" r="14" fill={P.copaLuz} opacity=".7" />
        <circle cx="-34" cy="-144" r="10" fill={P.copaLuz} opacity=".55" />
        <circle cx="20" cy="-158" r="9" fill={P.copaLuz} opacity=".5" />
      </g>
    </g>
  );
}

function Palma({ x, y, s = 1, P, retraso = 0 }) {
  const frondas = [-150, -115, -80, -45, -10, 25];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 0C4-30 2-60 12-92" stroke={P.tronco} strokeWidth="6" fill="none" strokeLinecap="round" />
      <g className="palma-dibujo" style={{ animationDelay: `${retraso}s`, transformOrigin: '12px -92px' }}>
        {frondas.map((a, i) => (
          <path key={a} transform={`translate(12 -92) rotate(${a})`} fill={i % 2 ? P.palma : P.palmaLuz}
            d="M0 0C14-10 34-10 54 4C36 0 18 4 0 0Z" />
        ))}
        <circle cx="12" cy="-90" r="4" fill={P.tronco} />
      </g>
    </g>
  );
}

function Velero({ x, y, s = 1, P, duracion = 26, retraso = 0 }) {
  return (
    <g className="velero" style={{ animationDuration: `${duracion}s`, animationDelay: `${retraso}s` }}>
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <path d="M-22 0H22L16 8H-16Z" fill={P.casco} />
        <path d="M0-2V-46" stroke={P.velaSombra} strokeWidth="1.5" />
        <path d="M2-44L22-4H2Z" fill={P.velaLuz} />
        <path d="M-2-38L-18-4H-2Z" fill={P.velaSombra} />
        <path d="M-26 10H26" stroke={P.brilloAgua} strokeWidth="1.5" opacity=".5" />
      </g>
    </g>
  );
}

function HojaGrande({ x, y, giro, s = 1, P, retraso = 0, id }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${giro}) scale(${s})`}>
      <g className="hoja-mecer" style={{ animationDelay: `${retraso}s` }}>
        <path fill={`url(#${id})`} d="M0 0C30-46 120-70 220-40C150-6 70 20 0 0Z" />
        <path d="M0 0C70-22 140-36 220-40" stroke={P.hojaNervio} strokeWidth="2.5" fill="none" opacity=".7" />
        {[40, 80, 120, 160].map((t) => (
          <path key={t} d={`M${t} ${-t * 0.2}C${t + 16} ${-t * 0.2 - 18} ${t + 28} ${-t * 0.2 - 26} ${t + 40} ${-t * 0.2 - 30}`}
            stroke={P.hojaNervio} strokeWidth="1.4" fill="none" opacity=".45" />
        ))}
      </g>
    </g>
  );
}

function Edificio({ x, w, h, tono, remate, P }) {
  const y = BASE_CIUDAD - h;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h + 4} fill={P.edif[tono]} />
      <rect x={x + w * 0.7} y={y} width={w * 0.3} height={h + 4} fill={P.edifSombra} opacity=".35" />
      <rect x={x + 2} y={y + 6} width={w - 4} height={h - 8} fill="url(#g-ventanas)" />
      {remate === 1 && <path d={`M${x + w / 2} ${y}V${y - 22}`} stroke={P.edifSombra} strokeWidth="2" />}
      {remate === 2 && <rect x={x + w * 0.2} y={y - 12} width={w * 0.6} height="12" fill={P.edif[(tono + 1) % 4]} />}
      {remate === 3 && <path d={`M${x} ${y}L${x + w} ${y - 16}V${y}Z`} fill={P.edif[(tono + 2) % 4]} />}
    </g>
  );
}

/**
 * El Tornillo (F&F Tower): cada piso es una planta cuadrada girada ~9° respecto al de abajo.
 * Vista de frente, cada piso muestra dos caras de vidrio cuyo ancho cambia con el giro,
 * lo que da la silueta ondulada; las losas blancas marcan cada nivel.
 */
function Tornillo({ x, base, P }) {
  const pisos = 46; const alto = 6.2; const lado = 32; const cx = x + 20;
  const filas = Array.from({ length: pisos }, (_, i) => {
    const t = ((i * 9) % 90) * (Math.PI / 180);
    const izq = lado * Math.cos(t); const der = lado * Math.sin(t);
    const x0 = cx - (izq + der) / 2;
    return { i, y: base - (i + 1) * alto, x0, izq, der };
  });
  const tope = base - pisos * alto;
  return (
    <g>
      {filas.map(({ i, y, x0, izq, der }) => (
        <g key={i}>
          <rect x={x0} y={y} width={izq} height={alto} fill={P.tornillo[0]} />
          <rect x={x0 + izq} y={y} width={der} height={alto} fill={P.tornillo[1]} />
          <rect x={x0 + izq - 0.6} y={y} width="1.2" height={alto} fill={P.banda} opacity=".55" />
          <rect x={x0 - 0.5} y={y + alto - 1.3} width={izq + der + 1} height="1.3" fill={P.banda} />
        </g>
      ))}
      <rect x={cx - 15} y={tope - 3} width="30" height="3" fill={P.banda} />
      <path d={`M${cx} ${tope - 3}V${tope - 24}`} stroke={P.edifSombra} strokeWidth="1.6" />
      <rect x={cx - 13} y={base - pisos * alto} width="26" height={pisos * alto} fill="url(#g-reflejo)" opacity=".35" />
    </g>
  );
}

function Bandera({ x, y }) {
  return (
    <g>
      <path d={`M${x} ${y}V${y - 34}`} stroke="#6b6b6b" strokeWidth="1.8" />
      <g className="bandera" style={{ transformOrigin: `${x}px ${y - 34}px` }}>
        <rect x={x} y={y - 34} width="11" height="7" fill="#fff" />
        <rect x={x + 11} y={y - 34} width="11" height="7" fill="#d21034" />
        <rect x={x} y={y - 27} width="11" height="7" fill="#072357" />
        <rect x={x + 11} y={y - 27} width="11" height="7" fill="#fff" />
        <circle cx={x + 5.5} cy={y - 30.5} r="1.6" fill="#072357" />
        <circle cx={x + 16.5} cy={y - 23.5} r="1.6" fill="#d21034" />
      </g>
    </g>
  );
}

function PinGigante({ P }) {
  const { x, punta } = PIN;
  // El pin del logo (64x64) escalado: punta en (x, punta)
  const s = 2.3; const tx = x - 32 * s; const ty = punta - 57 * s;
  return (
    <g>
      <ellipse cx={x} cy={punta + 4} rx="42" ry="9" fill={P.sombra} opacity=".35" />
      <ellipse className="pin-onda-dibujo" cx={x} cy={punta + 2} rx="60" ry="14" />
      <ellipse className="pin-onda-dibujo" cx={x} cy={punta + 2} rx="60" ry="14" style={{ animationDelay: '-1.5s' }} />
      <circle className="resplandor-pin" cx={x} cy={punta - 80} r="120" fill="url(#g-resplandor)" />
      <g className="pin-flota">
        <g transform={`translate(${tx} ${ty}) scale(${s})`}>
          <path d="M32 6C20.4 6 12 14.6 12 25.6 12 39.6 32 57 32 57s20-17.4 20-31.4C52 14.6 43.6 6 32 6Z" fill="url(#g-pin)" />
          <path d="M32 6C20.4 6 12 14.6 12 25.6 12 39.6 32 57 32 57s20-17.4 20-31.4C52 14.6 43.6 6 32 6Z" fill="url(#g-brillo)" />
          <path d="M44 14C49 19 51 25 50 31" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity=".6" />
          <circle cx="32" cy="25.5" r="12.5" fill="#fffaf0" />
          <path d="M24.5 31C24 22.8 29.4 17.6 39.4 17.5 39.5 26.5 34.4 31.6 24.5 31Z" fill="#2fa865" />
          <path d="M25 30.6C28.6 26.2 32.3 23 36.8 20.2" stroke="#d9f7e1" strokeWidth="1.3" strokeLinecap="round" fill="none" />
        </g>
      </g>
    </g>
  );
}

function Contenedores({ x, y, P }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="46" cy="2" rx="62" ry="8" fill={P.sombra} opacity=".3" />
      {P.cajas.map((c, i) => (
        <g key={c} transform={`translate(${i * 32} 0)`}>
          <path d="M2-40H28L25 0H5Z" fill={c} />
          <path d="M18-40H28L25 0H21Z" fill="#000" opacity=".12" />
          <rect x="0" y="-46" width="30" height="7" rx="2" fill={c} />
          <rect x="10" y="-49" width="10" height="4" rx="1.5" fill={c} />
          <circle cx="15" cy="-20" r="6" fill="none" stroke="#fff" strokeWidth="1.8" strokeDasharray="7 3" opacity=".9" />
        </g>
      ))}
    </g>
  );
}

/** Sol realista: núcleo de luz sin borde, resplandor atmosférico en capas, rayos difusos y destello de lente sutil. */
function Sol({ x, y, r: rad }) {
  const origen = { transformOrigin: `${x}px ${y}px` };
  const rayos = Array.from({ length: 12 }, (_, i) => i * 30 + (i % 2 ? 8 : 0));
  // Destello de lente en diagonal: [distancia, radio, opacidad]
  const destellos = [[170, 10, 0.16], [260, 22, 0.07], [330, 6, 0.2], [420, 34, 0.05]];
  return (
    <g className="sol">
      <defs>
        <radialGradient id="sol-atmosfera">
          <stop offset="0" stopColor="#fff8dc" stopOpacity=".9" />
          <stop offset=".18" stopColor="#ffefb8" stopOpacity=".55" />
          <stop offset=".45" stopColor="#ffe6a0" stopOpacity=".18" />
          <stop offset="1" stopColor="#ffe6a0" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sol-corona">
          <stop offset=".45" stopColor="#ffffff" stopOpacity=".95" />
          <stop offset=".7" stopColor="#fff4c9" stopOpacity=".45" />
          <stop offset="1" stopColor="#fff4c9" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sol-nucleo" cx=".45" cy=".42" r=".6">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".55" stopColor="#fffbe9" />
          <stop offset=".85" stopColor="#ffefb0" />
          <stop offset="1" stopColor="#ffe28a" />
        </radialGradient>
        <linearGradient id="sol-haz" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff6d6" stopOpacity=".55" />
          <stop offset="1" stopColor="#fff6d6" stopOpacity="0" />
        </linearGradient>
        <filter id="sol-difuso" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10" /></filter>
        <filter id="sol-suave" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6" /></filter>
      </defs>

      <circle className="sol-bloom" cx={x} cy={y} r={rad * 8} fill="url(#sol-atmosfera)" />
      <g className="sol-haces" style={origen} filter="url(#sol-difuso)">
        {rayos.map((a, i) => (
          <path key={a} transform={`rotate(${a} ${x} ${y})`} fill="url(#sol-haz)" opacity={i % 2 ? 0.5 : 0.85}
            d={`M${x - 10} ${y}L${x - 34} ${y + (i % 2 ? 300 : 430)}L${x + 34} ${y + (i % 2 ? 300 : 430)}L${x + 10} ${y}Z`} />
        ))}
      </g>
      <circle cx={x} cy={y} r={rad * 1.9} fill="url(#sol-corona)" />
      <g className="sol-cuerpo">
        <circle cx={x} cy={y} r={rad} fill="url(#sol-nucleo)" filter="url(#sol-suave)" />
      </g>
      <g className="sol-destellos">
        {destellos.map(([d, rr, o]) => (
          <circle key={d} cx={x + d * 0.86} cy={y + d * 0.5} r={rr} fill="#fff2c4" opacity={o} />
        ))}
        <path d={`M${x + 380 * 0.86} ${y + 380 * 0.5 - 14}l12 7v14l-12 7l-12-7v-14Z`} fill="#fff2c4" opacity=".08" />
      </g>
    </g>
  );
}

function Luna({ x, y }) {
  return (
    <g>
      <circle className="astro-halo" cx={x} cy={y} r="260" fill="url(#halo)" />
      <circle cx={x} cy={y} r="46" fill="#f5f0d8" />
      <circle cx={x + 14} cy={y - 8} r="44" fill="#000" opacity=".0" />
      <circle cx={x - 14} cy={y - 10} r="8" fill="#e3dcc0" />
      <circle cx={x + 16} cy={y + 14} r="6" fill="#e3dcc0" />
      <circle cx={x + 6} cy={y - 22} r="4" fill="#e3dcc0" />
    </g>
  );
}

export default function EscenaLogin({ variante = 'dia' }) {
  const ref = useRef(null);
  const noche = variante === 'noche';
  const P = PALETAS[noche ? 'noche' : 'dia'];

  useEffect(() => {
    const svg = ref.current;
    if (!svg || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let cuadro = 0;
    const mover = (e) => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(() => {
        svg.style.setProperty('--mx', ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
        svg.style.setProperty('--my', ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
      });
    };
    window.addEventListener('pointermove', mover);
    return () => { window.removeEventListener('pointermove', mover); cancelAnimationFrame(cuadro); };
  }, []);

  return (
    <svg ref={ref} className={`escena escena-${variante}`} viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="g-cielo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={P.cielo[0]} /><stop offset=".45" stopColor={P.cielo[1]} /><stop offset=".68" stopColor={P.cielo[2]} />
        </linearGradient>
        <radialGradient id="halo"><stop offset="0" stopColor={P.halo} stopOpacity={P.haloOp} /><stop offset="1" stopColor={P.halo} stopOpacity="0" /></radialGradient>
        <linearGradient id="g-nube" x1="0" y1="0" x2="0" y2="1"><stop offset=".2" stopColor={P.nube[0]} /><stop offset="1" stopColor={P.nube[1]} /></linearGradient>
        <radialGradient id="g-nube-sombra"><stop offset="0" stopColor="#000" stopOpacity=".08" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
        <linearGradient id="g-ancon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={P.ancon[0]} /><stop offset="1" stopColor={P.ancon[1]} /></linearGradient>
        <linearGradient id="g-bruma" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={P.bruma} stopOpacity="0" /><stop offset="1" stopColor={P.bruma} stopOpacity=".75" /></linearGradient>
        <linearGradient id="g-agua" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={P.agua[0]} /><stop offset="1" stopColor={P.agua[1]} /></linearGradient>
        <linearGradient id="g-colina-media" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={P.colinaMedia[0]} /><stop offset="1" stopColor={P.colinaMedia[1]} /></linearGradient>
        <linearGradient id="g-colina-media2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={P.colinaMedia2[0]} /><stop offset="1" stopColor={P.colinaMedia2[1]} /></linearGradient>
        <linearGradient id="g-colina-cerca" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={P.colinaCerca[0]} /><stop offset="1" stopColor={P.colinaCerca[1]} /></linearGradient>
        <linearGradient id="g-hoja" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={P.hoja[1]} /><stop offset="1" stopColor={P.hoja[0]} /></linearGradient>
        <linearGradient id="g-hoja2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={P.hoja[1]} /><stop offset=".7" stopColor={P.hoja[0]} /><stop offset="1" stopColor={P.colinaCerca[0]} /></linearGradient>
        <linearGradient id="g-pin" x1="14" y1="6" x2="50" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={P.pin[0]} /><stop offset=".55" stopColor={P.pin[1]} /><stop offset="1" stopColor={P.pin[2]} />
        </linearGradient>
        <radialGradient id="g-brillo" cx=".32" cy=".22" r=".6"><stop offset="0" stopColor="#fff" stopOpacity=".7" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <radialGradient id="g-resplandor"><stop offset="0" stopColor="#ffd36b" stopOpacity=".7" /><stop offset=".45" stopColor="#ffd36b" stopOpacity=".18" /><stop offset="1" stopColor="#ffd36b" stopOpacity="0" /></radialGradient>
        <pattern id="g-ventanas" width="7" height="9" patternUnits="userSpaceOnUse">
          <rect x="1.5" y="2" width="3.4" height="4.6" fill={P.ventana} opacity={P.ventanaOp} />
        </pattern>
        {/* Sol */}
        <radialGradient id="sol-bloom"><stop offset="0" stopColor="#fff6cf" stopOpacity=".95" /><stop offset=".25" stopColor="#ffe8a0" stopOpacity=".5" /><stop offset="1" stopColor="#ffe8a0" stopOpacity="0" /></radialGradient>
        <radialGradient id="sol-cuerpo" cx=".36" cy=".3" r=".78">
          <stop offset="0" stopColor="#fffbe8" /><stop offset=".3" stopColor="#ffe88f" /><stop offset=".68" stopColor="#ffc548" /><stop offset="1" stopColor="#f29a1c" />
        </radialGradient>
        <radialGradient id="sol-sombra" cx=".72" cy=".78" r=".62"><stop offset="0" stopColor="#e2780a" stopOpacity=".38" /><stop offset="1" stopColor="#e2780a" stopOpacity="0" /></radialGradient>
        <linearGradient id="sol-rayo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff3c4" stopOpacity="0" /><stop offset="1" stopColor="#fff3c4" stopOpacity=".85" /></linearGradient>
        <linearGradient id="sol-petalo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe08a" /><stop offset="1" stopColor="#ffb93d" /></linearGradient>
        <linearGradient id="g-reflejo" x1="0" y1="0" x2="1" y2="1">
          <stop offset=".2" stopColor="#ffffff" stopOpacity="0" /><stop offset=".45" stopColor="#ffffff" stopOpacity=".7" />
          <stop offset=".55" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <filter id="desenfoque"><feGaussianBlur stdDeviation="3" /></filter>
      </defs>

      {/* Cielo */}
      <rect width={W} height={H} fill="url(#g-cielo)" />
      <g className="capa" style={{ '--prof': 0.05 }}>
        {noche ? <Luna x={720} y={250} /> : <Sol x={720} y={250} r={56} />}
        {noche && ESTRELLAS.map((e, i) => (
          <circle key={i} className="estrella" cx={e.x} cy={e.y} r={e.rad} fill="#fff"
            style={{ animationDelay: `${e.d}s`, animationDuration: `${e.t}s` }} />
        ))}
      </g>
      <g className="capa" style={{ '--prof': 0.12 }} opacity={noche ? 0.5 : 1}>
        <Nube x={180} y={260} s={1.1} duracion={110} retraso={-30} />
        <Nube x={420} y={340} s={0.7} duracion={90} retraso={-70} />
        <Nube x={60} y={200} s={0.85} duracion={140} retraso={-110} />
      </g>
      {!noche && (
        <g className="pajaros">
          <path d="M0 0q8-8 16 0q8-8 16 0" /><path d="M40 16q7-7 14 0q7-7 14 0" /><path d="M-26 26q6-6 12 0q6-6 12 0" />
        </g>
      )}

      {/* Montañas lejanas y Cerro Ancón */}
      <g className="capa" style={{ '--prof': 0.18 }}>
        <path fill={P.lejos} d="M-40 560C80 520 160 500 260 512C360 524 420 470 540 478C660 486 720 520 820 512C940 502 1020 470 1140 486C1260 502 1380 530 1640 520V640H-40Z" />
        <path fill={P.lejos2} d="M-40 590C120 560 220 556 330 566C460 578 560 548 700 556C840 564 980 586 1120 572C1280 556 1440 572 1640 566V650H-40Z" />
        <path fill="url(#g-ancon)" d="M60 612C180 540 280 446 372 430C410 424 448 440 500 476C580 530 660 590 760 612Z" />
        <path d="M300 520C330 490 350 470 372 456" stroke="#fff" strokeWidth="2" opacity={noche ? 0.1 : 0.25} fill="none" />
        <Bandera x={372} y={432} />
      </g>

      {/* Skyline con El Tornillo */}
      <g className="capa" style={{ '--prof': 0.26 }}>
        {EDIFICIOS.slice(0, 5).map(([x, w, h, t, rm]) => <Edificio key={x} x={x} w={w} h={h} tono={t} remate={rm} P={P} />)}
        <Tornillo x={645} base={BASE_CIUDAD} P={P} />
        {EDIFICIOS.slice(5).map(([x, w, h, t, rm]) => <Edificio key={x} x={x} w={w} h={h} tono={t} remate={rm} P={P} />)}
        {noche && VENTANAS_NOCHE.map((v, i) => (
          <rect key={i} className="ventana" x={v.x} y={v.y} width="3.4" height="4.6" fill="#ffd27a" style={{ animationDelay: `${v.d}s` }} />
        ))}
        <rect x="420" y="540" width="640" height="80" fill="url(#g-bruma)" opacity=".7" />
      </g>

      {/* Bahía, veleros y costanera */}
      <g className="capa" style={{ '--prof': 0.34 }}>
        <rect x="-40" y="606" width="1700" height="320" fill="url(#g-agua)" />
        <path className="agua-brillo" stroke={P.brilloAgua} d="M1180 662h90M1340 690h140M1220 724h80M1420 742h110M1260 778h150M1150 806h70" />
        <Velero x={1250} y={668} s={0.9} P={P} duracion={34} />
        <Velero x={1460} y={720} s={0.7} P={P} duracion={42} retraso={-12} />
        <path fill={P.costa} d="M860 616C980 622 1100 640 1240 640C1380 640 1500 630 1640 634V646C1500 644 1380 654 1240 654C1100 654 980 638 860 630Z" />
        <path stroke={P.calle} strokeWidth="2" fill="none" opacity=".8" d="M880 622C1000 628 1110 645 1240 645C1380 645 1500 636 1640 639" />
        {[930, 1010, 1090, 1170, 1250, 1330, 1410, 1490, 1570].map((x, i) => (
          <Palma key={x} x={x} y={630 + (x > 1200 ? 10 : (x - 900) / 30)} s={0.38} P={P} retraso={-i * 0.4} />
        ))}
      </g>

      {/* Colinas medias */}
      <g className="capa" style={{ '--prof': 0.48 }}>
        <path fill={P.copaSombra} opacity=".55" d={'M-40 640' + Array.from({ length: 34 }, (_, i) => `a16 13 0 0 1 32 0`).join('') + 'V700H-40Z'} />
        <path fill="url(#g-colina-media)" d="M-40 650C120 600 300 590 500 612C680 632 800 650 960 640C1040 636 1080 660 1090 720V920H-40Z" />
        <path d="M-40 650C120 600 300 590 500 612C680 632 800 650 960 640" stroke={P.copaLuz} strokeWidth="3" fill="none" opacity=".45" />
        <Arbusto x={150} y={624} s={1} P={P} />
        <Arbusto x={230} y={612} s={0.8} P={P} />
        <Arbusto x={640} y={634} s={0.9} P={P} />
        <Arbusto x={760} y={648} s={1.1} P={P} />
        <Arbusto x={880} y={646} s={0.85} P={P} />
        <Palma x={700} y={640} s={0.8} P={P} retraso={-1} />
        <Palma x={980} y={650} s={0.9} P={P} retraso={-2.2} />
        <path fill="url(#g-colina-media2)" d="M1060 840C1200 790 1380 770 1640 790V920H1060Z" />
      </g>

      {/* Colina cercana: pin, contenedores, árbol y sendero */}
      <g className="capa" style={{ '--prof': 0.7 }}>
        <path fill="url(#g-colina-cerca)" d="M-40 770C120 700 320 688 520 708C720 728 880 770 1020 840C1070 866 1090 890 1096 920H-40Z" />
        <path d="M-40 770C120 700 320 688 520 708C720 728 880 770 1020 840" stroke={P.copaLuz} strokeWidth="4" fill="none" opacity=".5" />
        {[[110, 830], [200, 812], [380, 790], [560, 808], [690, 836], [860, 858], [250, 868], [470, 860]].map(([fx, fy], i) => (
          <g key={fx} transform={`translate(${fx} ${fy})`}>
            {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="0" cy="-4" rx="2.6" ry="4" transform={`rotate(${a})`} fill={['#fff4c2', '#ffd1dc', '#ffffff'][i % 3]} opacity={noche ? 0.35 : 0.95} />)}
            <circle r="2" fill="#f0a93b" />
          </g>
        ))}
        <path fill={P.sendero} opacity=".9" d="M250 920C300 850 400 796 462 760C486 744 494 728 490 716L508 716C514 732 507 752 484 770C432 810 362 860 340 920Z" />
        <Arbol x={150} y={760} s={1.25} P={P} retraso={-1.2} />
        <Arbusto x={330} y={736} s={0.9} P={P} />
        <Arbusto x={800} y={790} s={1.2} P={P} />
        <PinGigante P={P} />
        <Contenedores x={580} y={746} P={P} />
        {[60, 280, 420, 660, 740, 900].map((x, i) => (
          <path key={x} className="pasto-dibujo" style={{ animationDelay: `${-i * 0.5}s` }} stroke={P.pasto}
            d={`M${x} ${770 + (x > 600 ? 30 : 0)}q-4 -18 -10 -28M${x} ${770 + (x > 600 ? 30 : 0)}q2 -22 6 -34M${x} ${770 + (x > 600 ? 30 : 0)}q7 -14 16 -22`} />
        ))}
      </g>

      {/* Primer plano: hojas tropicales grandes */}
      <g className="capa" style={{ '--prof': 1 }}>
        <HojaGrande id="g-hoja" x={-30} y={900} giro={-38} s={1.15} P={P} />
        <HojaGrande id="g-hoja2" x={-40} y={860} giro={-12} s={0.95} P={P} retraso={-1.5} />
        <HojaGrande id="g-hoja" x={60} y={910} giro={-62} s={0.8} P={P} retraso={-0.8} />
        <HojaGrande id="g-hoja2" x={1640} y={900} giro={-148} s={1.1} P={P} retraso={-2} />
        <HojaGrande id="g-hoja" x={1650} y={850} giro={-170} s={0.85} P={P} retraso={-0.4} />
      </g>

      {/* Partículas */}
      {noche
        ? LUCIERNAGAS.map((l, i) => (
          <g key={i} transform={`translate(${l.x} ${l.y})`}>
            <circle className="luciernaga" r="3" fill="#f6f29a" filter="url(#desenfoque)"
              style={{ animationDelay: `${l.d}s`, animationDuration: `${l.t}s` }} />
          </g>
        ))
        : HOJAS_CAEN.map((h, i) => (
          <g key={i} transform={`translate(${h.x} 0) scale(${h.s})`}>
            <path className="hoja-cae" d="M0 0C-7 -9 -5 -21 7 -26 12 -14 9 -5 0 0Z"
              style={{ animationDelay: `${h.d}s`, animationDuration: `${h.t}s` }} />
          </g>
        ))}
    </svg>
  );
}
