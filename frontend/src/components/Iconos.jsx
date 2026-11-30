/** Íconos de trazo propios (24x24). Decorativos: aria-hidden. */
const TRAZOS = {
  pin: <><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  camara: <><path d="M4 8h3l1.5-2h7L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  etiqueta: <><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="8.5" r="1.5" /></>,
  texto: <><path d="M5 6h14M5 11h14M5 16h9" /></>,
  calendario: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></>,
  reloj: <><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></>,
  usuarios: <><circle cx="9" cy="9" r="3" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 6.5a3 3 0 0 1 0 5.6M17.5 19a5 5 0 0 0-2.4-4.3" /></>,
  edificio: <><path d="M4 20V6l8-3v17M12 9h8v11M8 8v.01M8 12v.01M8 16v.01M16 13v.01M16 17v.01" /><path d="M2 20h20" /></>,
  check: <><path d="m5 12.5 4.5 4.5L19 7.5" /></>,
  x: <><path d="M6 6l12 12M18 6 6 18" /></>,
  copia: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></>,
  pausa: <><circle cx="12" cy="12" r="8" /><path d="M10 9v6M14 9v6" /></>,
  bandeja: <><path d="M4 13l2.5-7h11L20 13v6H4z" /><path d="M4 13h4.5l1 2h5l1-2H20" /></>,
  megafono: <><path d="M4 10v4h3l7 4V6l-7 4z" /><path d="M17 9.5a3.5 3.5 0 0 1 0 5M7 14l1 5h2.5" /></>,
  escoba: <><path d="M14 3l-3 9M7.5 12h7l2 9H5.5z" /><path d="M9 16v5M12 16v5" /></>,
  reciclaje: <><path d="M7 11 4.5 15.5A2 2 0 0 0 6.2 18.5H10M17 13l2.5 2.5a2 2 0 0 1-1.7 3H14M9 5.5l1.3-2.2a2 2 0 0 1 3.4 0L16 7.3" /><path d="m8 18.5 2 2v-4zM14 18.5l-2-2v4zM6 9l1-3.3 3.3 1" /></>,
  documento: <><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4M9 12h6M9 16h6" /></>,
  chispa: <><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" /></>,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 8v.01" /></>,
  flecha: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
  hoja: <><path d="M5 19C4 9 10 4 20 4c0 10-5 16-15 15Z" /><path d="M5 19 13 11" /></>,
  filtro: <><path d="M4 5h16l-6 8v6l-4-2v-4z" /></>,
  subir: <><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v4h16v-4" /></>,
  ruta: <><circle cx="6" cy="18" r="2.5" /><circle cx="18" cy="6" r="2.5" /><path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5" /></>,
};

export default function Icono({ nombre, tamano = 18, className = '' }) {
  return (
    <svg className={`icono ${className}`} width={tamano} height={tamano} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {TRAZOS[nombre]}
    </svg>
  );
}

/** Encabezado de página: ícono en una pastilla + título + descripción corta. */
export function Encabezado({ icono, titulo, descripcion, children, nivel = 1 }) {
  const Titulo = nivel === 1 ? 'h1' : 'h2';
  return (
    <header className="encabezado">
      <span className="encabezado-icono"><Icono nombre={icono} tamano={22} /></span>
      <div className="encabezado-texto">
        <Titulo>{titulo}{children}</Titulo>
        {descripcion && <p>{descripcion}</p>}
      </div>
    </header>
  );
}

/** Estado vacío ilustrado. */
export function Vacio({ icono = 'hoja', titulo, children }) {
  return (
    <div className="vacio">
      <span className="vacio-icono"><Icono nombre={icono} tamano={28} /></span>
      <p className="vacio-titulo">{titulo}</p>
      {children && <p className="nota">{children}</p>}
    </div>
  );
}

/** Chip del tipo de residuo con su color. */
export function ChipResiduo({ tipo, etiqueta }) {
  return <span className={`chip-residuo residuo-${tipo || 'NINGUNO'}`}>{etiqueta}</span>;
}

/**
 * Íconos ilustrados a dos tonos para la navegación: relleno suave + trazo,
 * con un detalle de color (verde o dorado) que se enciende cuando la pestaña está activa.
 */
const DUO = {
  reporte: (
    <>
      <path className="duo-relleno" d="M4.5 9.5h3.2L15 5.2v13.6l-7.3-4.3H4.5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z" />
      <path d="M4.5 9.5h3.2L15 5.2v13.6l-7.3-4.3H4.5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z" />
      <path d="M7.7 14.5l1.1 4.3a1.2 1.2 0 0 0 1.2.9h1" />
      <path className="duo-acento" d="M18 9.2a4 4 0 0 1 0 5.6M20.3 7a7.2 7.2 0 0 1 0 10" />
    </>
  ),
  jornadas: (
    <>
      <rect className="duo-relleno" x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path className="duo-banda" d="M3.5 8a3 3 0 0 1 3-3h11a3 3 0 0 1 3 3v2h-17Z" />
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
      <path className="duo-acento" d="M9.2 15.3c-.3-2.6 1.4-4.2 4.6-4.2 0 2.8-1.6 4.4-4.6 4.2ZM9.4 15.1l2.6-2.4" />
    </>
  ),
  validar: (
    <>
      <rect className="duo-relleno" x="4.5" y="4.5" width="15" height="16.5" rx="2.5" />
      <rect x="4.5" y="4.5" width="15" height="16.5" rx="2.5" />
      <path className="duo-banda" d="M9 3h6a1 1 0 0 1 1 1v1.6a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
      <path d="M9 3h6a1 1 0 0 1 1 1v1.6a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
      <path className="duo-acento" d="m8.6 13.6 2.4 2.4 4.6-4.8" />
    </>
  ),
  crear: (
    <>
      <path className="duo-relleno" d="M7 12.5h8.6l2.1 8H4.9Z" />
      <path d="M7 12.5h8.6l2.1 8H4.9Z" />
      <path d="M13.8 3.2 11.4 12.5M8.7 16.2v4.3M11.3 16.2v4.3M13.9 16.2v4.3" />
      <path className="duo-acento" d="M19 3.5v4M17 5.5h4" />
    </>
  ),
};

export function IconoDuo({ nombre, tamano = 22 }) {
  return (
    <svg className="icono-duo" width={tamano} height={tamano} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {DUO[nombre]}
    </svg>
  );
}
