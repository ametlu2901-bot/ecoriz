import { useId, useMemo } from 'react';

const PIN = 'M32 6C20.4 6 12 14.6 12 25.6 12 39.6 32 57 32 57s20-17.4 20-31.4C52 14.6 43.6 6 32 6Z';
// Órbitas de las partículas: [radio, segundos por vuelta, tamaño, sentido]
const PARTICULAS = [[25, 5.5, 1.3, 1], [29.5, 8, 1, -1], [22, 4, 0.9, 1]];
const circulo = (r, sentido) => (sentido > 0
  ? `M${32 + r} 29A${r} ${r} 0 1 1 ${32 - r} 29A${r} ${r} 0 1 1 ${32 + r} 29`
  : `M${32 + r} 29A${r} ${r} 0 1 0 ${32 - r} 29A${r} ${r} 0 1 0 ${32 + r} 29`);

const sinMovimiento = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Marca de Ecoriz: pin de ubicación con una hoja, rodeado por un anillo de luz con un cometa.
 * Movimiento fluido y continuo (levitar, cometa, vena que se dibuja, partículas en órbita).
 * intro=true agrega la entrada (caída con rebote). Respeta prefers-reduced-motion.
 */
export function LogoMarca({ tamano = 40, animado = true, intro = false, className = '' }) {
  const id = useId().replace(/:/g, '');
  const quieto = useMemo(sinMovimiento, []);
  const detalle = animado && !quieto && tamano >= 44; // las partículas solo en tamaños grandes
  const clases = ['logo-marca', animado && 'logo-animado', intro && 'logo-intro', className].filter(Boolean).join(' ');

  return (
    <svg className={clases} width={tamano} height={tamano} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`pin-${id}`} x1="14" y1="6" x2="50" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#a3f5bb" />
          <stop offset=".5" stopColor="#2fa865" />
          <stop offset="1" stopColor="#0d5535" />
        </linearGradient>
        <linearGradient id={`cola-${id}`} x1="5" y1="29" x2="59" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffd36b" stopOpacity="0" />
          <stop offset=".55" stopColor="#ffd36b" stopOpacity=".55" />
          <stop offset="1" stopColor="#fff3c4" stopOpacity="1" />
        </linearGradient>
        <radialGradient id={`cabeza-${id}`}>
          <stop offset="0" stopColor="#fff" />
          <stop offset=".35" stopColor="#ffe9a8" />
          <stop offset="1" stopColor="#ffd36b" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`brillo-${id}`} cx=".33" cy=".22" r=".6">
          <stop offset="0" stopColor="#fff" stopOpacity=".6" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`aura-${id}`}>
          <stop offset=".45" stopColor="#8be8a4" stopOpacity=".5" />
          <stop offset="1" stopColor="#8be8a4" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`barrido-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".7" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`recorte-${id}`}><path d={PIN} /></clipPath>
      </defs>

      <circle className="logo-aura" cx="32" cy="29" r="31" fill={`url(#aura-${id})`} />

      {/* Ondas de ubicación */}
      <ellipse className="logo-onda" cx="32" cy="58.5" rx="15" ry="3.8" fill="none" stroke="#ffd36b" strokeWidth="1.2" />
      <ellipse className="logo-onda logo-onda-2" cx="32" cy="58.5" rx="15" ry="3.8" fill="none" stroke="#8be8a4" strokeWidth="1.2" />
      <ellipse className="logo-sombra" cx="32" cy="60.5" rx="9" ry="1.8" fill="currentColor" opacity=".2" />

      {/* Anillo de luz: base tenue + cometa con cola larga */}
      <g className="logo-entrada-orbita">
        <circle cx="32" cy="29" r="27" fill="none" stroke="#ffd36b" strokeWidth="1" opacity=".28" />
        <g className="logo-cometa">
          <path d="M5 29A27 27 0 0 1 59 29" fill="none" stroke={`url(#cola-${id})`} strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="59" cy="29" r="5" fill={`url(#cabeza-${id})`} />
          <circle cx="59" cy="29" r="1.6" fill="#fff" />
        </g>
        {detalle && PARTICULAS.map(([r, s, t, sentido]) => (
          <circle key={r} r={t} fill={sentido > 0 ? '#fff3c4' : '#b9f5cb'} opacity=".9">
            <animateMotion dur={`${s}s`} repeatCount="indefinite" path={circulo(r, sentido)} />
          </circle>
        ))}
      </g>

      {/* Pin: entrada > levitar > cuerpo */}
      <g className="logo-entrada-pin">
        <g className="logo-pin">
          <path d={PIN} fill={`url(#pin-${id})`} />
          <path d={PIN} fill={`url(#brillo-${id})`} />
          <g clipPath={`url(#recorte-${id})`}>
            <rect className="logo-barrido" x="-16" y="0" width="12" height="64" fill={`url(#barrido-${id})`} />
          </g>
          <g className="logo-entrada-hoja">
            <g className="logo-hoja">
              <path d="M22.5 34C21.6 23.4 28.6 16.6 41.5 16.4 41.6 28 35 34.6 22.5 34Z" fill="#f4fff6" />
              <path className="logo-vena" d="M23 33.6C27.6 28 32.4 23.8 38.2 20.2" fill="none" stroke="#2fa865"
                strokeWidth="1.8" strokeLinecap="round" pathLength="1" />
              <path className="logo-vena logo-vena-2" d="M29.5 27.6 29.8 22.4M33.6 24.6 37 25.4" fill="none" stroke="#2fa865"
                strokeWidth="1.3" strokeLinecap="round" pathLength="1" />
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}

/** Marca + nombre. tono "claro" para fondos oscuros, "oscuro" para fondos claros. */
export default function Logo({ tamano = 40, animado = true, intro = false, tono = 'oscuro', className = '' }) {
  return (
    <span className={`logo logo-${tono} ${intro ? 'logo-con-intro' : ''} ${className}`}>
      <LogoMarca tamano={tamano} animado={animado} intro={intro} />
      <span className="logo-texto" style={{ fontSize: tamano * 0.56 }}>
        Eco<span className="logo-riz">riz</span>
      </span>
    </span>
  );
}
