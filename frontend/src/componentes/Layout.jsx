import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useSesion } from '../sesion.jsx';
import { loginPorRol } from '../api.js';
import Logo from './Logo.jsx';
import { IconoDuo } from './Iconos.jsx';

const ROLES = { CIUDADANO: 'Ciudadano', ENTIDAD: 'Entidad', ORGANIZACION: 'Organización', UNIVERSIDAD: 'Universidad o comunidad' };
const iniciales = (nombre = '') => nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');

// [ruta, texto, ícono]
const VALIDADOR = [['/bandeja', 'Validar reportes', 'validar'], ['/jornadas/nueva', 'Crear jornada', 'crear'], ['/jornadas', 'Jornadas', 'jornadas']];
const ENLACES = {
  CIUDADANO: [['/reportes/nuevo', 'Nuevo reporte', 'reporte'], ['/jornadas', 'Jornadas', 'jornadas']],
  ENTIDAD: VALIDADOR,
  ORGANIZACION: VALIDADOR,
};

/** Perfil: al tocarlo se abre un menú con «Cerrar sesión». Se cierra con Escape o tocando afuera. */
function MenuPerfil({ usuario, alSalir }) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef(null);

  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => { if (caja.current && !caja.current.contains(e.target)) setAbierto(false); };
    const tecla = (e) => { if (e.key === 'Escape') setAbierto(false); };
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', tecla); };
  }, [abierto]);

  return (
    <div className="sesion" ref={caja}>
      <button type="button" className="perfil" aria-haspopup="menu" aria-expanded={abierto}
        aria-label={`Perfil de ${usuario.nombre}`} onClick={() => setAbierto((a) => !a)}>
        <span className="avatar" aria-hidden="true">{iniciales(usuario.nombre)}</span>
        <span className="sesion-datos">
          <span className="sesion-nombre">{usuario.nombre}</span>
          <span className="sesion-rol">{ROLES[usuario.rol] || usuario.rol}</span>
        </span>
        <svg className="perfil-flecha" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m7 10 5 5 5-5" /></svg>
      </button>
      {abierto && (
        <div className="perfil-menu" role="menu">
          <div className="perfil-menu-cabeza">
            <span className="avatar avatar-grande" aria-hidden="true">{iniciales(usuario.nombre)}</span>
            <span>
              <strong>{usuario.nombre}</strong>
              <span className="nota">{usuario.correo || ROLES[usuario.rol]}</span>
            </span>
          </div>
          <button type="button" role="menuitem" className="perfil-salir" onClick={alSalir}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10" /></svg>
            Cerrar sesión
          </button>
        </div>
      )}
    </div>
  );
}

export default function Layout({ children }) {
  const { usuario, salir } = useSesion();
  const navegar = useNavigate();
  const { pathname } = useLocation();
  const enlaces = ENLACES[usuario.rol] || [['/jornadas', 'Jornadas', 'jornadas']];

  return (
    <div className="pagina">
      <header className="cabecera">
        <span className="marca"><Logo tamano={34} tono="claro" /></span>
        {/* En celular este menú pasa a ser una barra flotante abajo */}
        <nav aria-label="Principal" className="menu">
          {enlaces.map(([ruta, texto, icono]) => (
            <NavLink key={ruta} to={ruta} end className={({ isActive }) => (isActive ? 'activo' : undefined)}>
              <span className="menu-icono"><IconoDuo nombre={icono} /></span>
              <span className="menu-texto">{texto}</span>
            </NavLink>
          ))}
        </nav>
        <MenuPerfil usuario={usuario} alSalir={() => { const destino = loginPorRol(usuario.rol); salir(); navegar(destino); }} />
      </header>
      <main className="contenido" key={pathname}>{children}</main>
    </div>
  );
}
