import { useEffect, useRef } from 'react';
import ilustracion from '../assets/escena-ecoriz.webp';

/**
 * Fondo del acceso: ilustración 3D (cerros, río, el Tornillo, vecinos limpiando) sobre un
 * cielo y una bahía dibujados en SVG, con capas animadas y paralaje al mover el puntero.
 * Todo usa las coordenadas de la imagen (1672 x 941) para que los efectos caigan en su sitio.
 * variante "dia" (ciudadanos) o "noche" (personal). Decorativo: aria-hidden.
 */
const W = 1672;
const H = 941;

function aleatorio(semilla) {
  let s = semilla;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
const r = aleatorio(11);
const ESTRELLAS = Array.from({ length: 80 }, () => ({
  x: r() * W, y: r() * 420, rad: 0.7 + r() * 1.6, d: (r() * 4).toFixed(2), t: (2.4 + r() * 3).toFixed(2),
}));
// Zonas aproximadas de los edificios en la ilustración, para las ventanas encendidas de noche
const EDIFICIOS = [[548, 442, 24, 70], [598, 462, 44, 58], [660, 395, 26, 130], [705, 448, 62, 92],
  [832, 488, 26, 56], [918, 470, 50, 98], [1012, 525, 60, 52]];
const VENTANAS = EDIFICIOS.flatMap(([x, y, w, h]) => Array.from({ length: Math.round((w * h) / 260) }, () => ({
  x: x + r() * w, y: y + r() * h, d: (r() * 6).toFixed(2),
})));
const HOJAS = Array.from({ length: 12 }, (_, i) => ({
  x: 120 + i * 130 + r() * 70, d: (-r() * 14).toFixed(2), t: (11 + r() * 8).toFixed(2), s: 0.8 + r() * 0.8,
}));
const LUCIERNAGAS = Array.from({ length: 26 }, () => ({
  x: 40 + r() * 1500, y: 560 + r() * 340, d: (-r() * 8).toFixed(2), t: (5 + r() * 6).toFixed(2),
}));
const DESTELLOS = [[300, 400, 0], [470, 380, -1.2], [455, 560, -2.1], [300, 545, -0.6]];
const PIN = { x: 378, y: 485, base: 600 }; // centro del pin y su base sobre la roca

function Nube({ y, escala = 1, duracion, retraso }) {
  return (
    <g className="nube" style={{ animationDuration: `${duracion}s`, animationDelay: `${retraso}s` }}>
      <g transform={`translate(0 ${y}) scale(${escala})`}>
        <ellipse cx="0" cy="0" rx="80" ry="24" />
        <ellipse cx="-38" cy="-12" rx="38" ry="27" />
        <ellipse cx="26" cy="-22" rx="46" ry="34" />
      </g>
    </g>
  );
}

/** Sol con volumen (estilo clay), dos coronas de rayos en sentidos opuestos, anillos de calor y destellos de lente. */
function Sol({ x, y, r }) {
  const origen = { transformOrigin: `${x}px ${y}px` };
  const largos = Array.from({ length: 16 }, (_, i) => i * 22.5);
  const petalos = Array.from({ length: 12 }, (_, i) => i * 30 + 15);
  // Destellos de lente en diagonal hacia abajo a la derecha: [distancia, radio, opacidad]
  const destellos = [[150, 16, 0.22], [230, 7, 0.35], [300, 28, 0.12], [390, 11, 0.25], [470, 40, 0.07]];
  return (
    <g className="sol">
      <defs>
        <radialGradient id="sol-bloom">
          <stop offset="0" stopColor="#fff6cf" stopOpacity=".95" />
          <stop offset=".25" stopColor="#ffe8a0" stopOpacity=".5" />
          <stop offset="1" stopColor="#ffe8a0" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sol-cuerpo" cx=".36" cy=".3" r=".78">
          <stop offset="0" stopColor="#fffbe8" />
          <stop offset=".3" stopColor="#ffe88f" />
          <stop offset=".68" stopColor="#ffc548" />
          <stop offset="1" stopColor="#f29a1c" />
        </radialGradient>
        <radialGradient id="sol-sombra" cx=".72" cy=".78" r=".62">
          <stop offset="0" stopColor="#e2780a" stopOpacity=".38" />
          <stop offset="1" stopColor="#e2780a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sol-rayo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3c4" stopOpacity="0" />
          <stop offset="1" stopColor="#fff3c4" stopOpacity=".85" />
        </linearGradient>
        <linearGradient id="sol-petalo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe08a" />
          <stop offset="1" stopColor="#ffb93d" />
        </linearGradient>
      </defs>

      <circle className="sol-bloom" cx={x} cy={y} r={r * 5.2} fill="url(#sol-bloom)" />

      <g className="sol-rayos-largos" style={origen}>
        {largos.map((a, i) => (
          <path key={a} d={`M${x - 3.5} ${y - r - 12}L${x} ${y - r - (i % 2 ? 105 : 175)}L${x + 3.5} ${y - r - 12}Z`}
            fill="url(#sol-rayo)" transform={`rotate(${a} ${x} ${y})`} />
        ))}
      </g>

      <g className="sol-petalos" style={origen}>
        {petalos.map((a) => (
          <path key={a} transform={`rotate(${a} ${x} ${y})`} fill="url(#sol-petalo)"
            d={`M${x} ${y - r - 30}C${x + 9} ${y - r - 21} ${x + 8} ${y - r - 7} ${x} ${y - r - 2}C${x - 8} ${y - r - 7} ${x - 9} ${y - r - 21} ${x} ${y - r - 30}Z`} />
        ))}
      </g>

      <circle className="sol-anillo" cx={x} cy={y} r={r + 4} />
      <circle className="sol-anillo sol-anillo-2" cx={x} cy={y} r={r + 4} />

      <g className="sol-cuerpo">
        <circle cx={x} cy={y} r={r} fill="url(#sol-cuerpo)" />
        <circle cx={x} cy={y} r={r} fill="url(#sol-sombra)" />
        <path d={`M${x - r * 0.78} ${y - r * 0.18}A${r * 0.8} ${r * 0.8} 0 0 1 ${x - r * 0.1} ${y - r * 0.8}`}
          fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".55" />
        <ellipse cx={x - r * 0.34} cy={y - r * 0.4} rx={r * 0.26} ry={r * 0.15} fill="#fff" opacity=".75"
          transform={`rotate(-35 ${x - r * 0.34} ${y - r * 0.4})`} />
      </g>

      <g className="sol-destellos">
        {destellos.map(([d, rad, o]) => (
          <circle key={d} cx={x + d * 0.82} cy={y + d * 0.57} r={rad} fill="#fff2bf" opacity={o} />
        ))}
      </g>
    </g>
  );
}

export default function EscenaLogin({ variante = 'dia' }) {
  const ref = useRef(null);
  const noche = variante === 'noche';
  const astro = noche ? { x: 740, y: 115, r: 48 } : { x: 745, y: 150, r: 60 };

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
      preserveAspectRatio="xMinYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1">
          <stop className="cielo-1" offset="0" />
          <stop className="cielo-2" offset=".5" />
          <stop className="cielo-3" offset=".68" />
        </linearGradient>
        <radialGradient id="halo"><stop className="halo-1" offset="0" /><stop className="halo-2" offset="1" /></radialGradient>
        <linearGradient id="bahia" x1="0" y1="0" x2="0" y2="1">
          <stop className="bahia-1" offset="0" /><stop className="bahia-2" offset="1" />
        </linearGradient>
        <linearGradient id="rayo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff6d2" stopOpacity=".55" /><stop offset="1" stopColor="#fff6d2" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="resplandor">
          <stop offset="0" stopColor="#ffd36b" stopOpacity=".75" /><stop offset=".4" stopColor="#ffd36b" stopOpacity=".25" />
          <stop offset="1" stopColor="#ffd36b" stopOpacity="0" />
        </radialGradient>
        <filter id="nocturno" colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values=".26 .07 .03 0 0  .05 .33 .07 0 .01  .07 .16 .44 0 .04  0 0 0 1 0" />
        </filter>
        <filter id="desenfoque"><feGaussianBlur stdDeviation="3" /></filter>
      </defs>

      <rect width={W} height={H} fill="url(#cielo)" />

      {/* Sol diseñado (día) o luna (noche) */}
      <g className="capa" style={{ '--prof': 0.06 }}>
        {noche ? (
          <>
            <circle className="astro-halo" cx={astro.x} cy={astro.y} r="300" fill="url(#halo)" />
            <circle className="astro" cx={astro.x} cy={astro.y} r={astro.r} />
            <circle className="crater" cx={astro.x - 16} cy={astro.y - 12} r="9" />
            <circle className="crater" cx={astro.x + 18} cy={astro.y + 16} r="6" />
          </>
        ) : <Sol x={astro.x} y={astro.y} r={astro.r} />}
      </g>

      {noche && (
        <g className="capa" style={{ '--prof': 0.04 }}>
          {ESTRELLAS.map((e, i) => (
            <circle key={i} className="estrella" cx={e.x} cy={e.y} r={e.rad}
              style={{ animationDelay: `${e.d}s`, animationDuration: `${e.t}s` }} />
          ))}
        </g>
      )}

      <g className="capa" style={{ '--prof': 0.14 }}>
        <Nube y={130} escala={1.15} duracion={100} retraso={-25} />
        <Nube y={250} escala={0.75} duracion={75} retraso={-60} />
        <Nube y={90} escala={0.85} duracion={130} retraso={-100} />
      </g>

      {!noche && (
        <g className="pajaros">
          <path d="M0 0q8-8 16 0q8-8 16 0" /><path d="M40 16q7-7 14 0q7-7 14 0" /><path d="M-26 26q6-6 12 0q6-6 12 0" />
        </g>
      )}

      {/* Bahía y cerros lejanos detrás de la ilustración */}
      <g className="capa" style={{ '--prof': 0.2 }}>
        <path className="cerro-lejos" d="M940 600 C1060 548 1150 566 1240 556 C1340 544 1420 520 1520 540 C1600 552 1660 548 1760 560 V640 H940Z" />
        <rect x="900" y="596" width="900" height="360" fill="url(#bahia)" />
        <path className="bahia-brillo" d="M1240 650 h120 M1420 690 h160 M1290 735 h110 M1500 770 h90 M1230 800 h140" />
      </g>

      {/* Ilustración principal, con respiración lenta y paralaje */}
      <g className="capa" style={{ '--prof': 0.35 }}>
        <g className="respirar">
          <image href={ilustracion} x="0" y="0" width={W} height={H} filter={noche ? 'url(#nocturno)' : undefined} />

          {/* Pin vivo: resplandor, ondas en la base y destellos */}
          <circle className="resplandor-pin" cx={PIN.x} cy={PIN.y} r="150" fill="url(#resplandor)" />
          <ellipse className="pin-onda" cx={PIN.x} cy={PIN.base} rx="70" ry="16" />
          <ellipse className="pin-onda" cx={PIN.x} cy={PIN.base} rx="70" ry="16" style={{ animationDelay: '-1.4s' }} />
          {DESTELLOS.map(([x, y, d]) => (
            <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
              <path className="destello" d="M0 -9L2.2 -2.2 9 0 2.2 2.2 0 9-2.2 2.2-9 0-2.2-2.2Z" style={{ animationDelay: `${d}s` }} />
            </g>
          ))}

          {/* Brillos del río */}
          <path className="rio-brillo" d="M880 664 C930 652 990 662 1050 684" />
          <path className="rio-brillo" d="M940 700 C1000 708 1060 716 1130 708" style={{ animationDelay: '-1.2s' }} />

          {noche && VENTANAS.map((v, i) => (
            <rect key={i} className="ventana" x={v.x} y={v.y} width="3" height="3.5" style={{ animationDelay: `${v.d}s` }} />
          ))}
        </g>
      </g>

      {/* Partículas al frente */}
      <g className="capa" style={{ '--prof': 0.9 }}>
        {noche
          ? LUCIERNAGAS.map((l, i) => (
            <g key={i} transform={`translate(${l.x} ${l.y})`}>
              <circle className="luciernaga" r="3" filter="url(#desenfoque)"
                style={{ animationDelay: `${l.d}s`, animationDuration: `${l.t}s` }} />
            </g>
          ))
          : HOJAS.map((h, i) => (
            <g key={i} transform={`translate(${h.x} 0) scale(${h.s})`}>
              <path className="hoja-cae" d="M0 0C-7 -9 -5 -21 7 -26 12 -14 9 -5 0 0Z"
                style={{ animationDelay: `${h.d}s`, animationDuration: `${h.t}s` }} />
            </g>
          ))}
      </g>
    </svg>
  );
}
