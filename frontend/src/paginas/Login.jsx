import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useSesion } from '../sesion.jsx';
import { inicioPorRol } from '../App.jsx';
import Logo from '../componentes/Logo.jsx';
import EscenaLogin from '../componentes/EscenaLogin.jsx';

// Dos accesos separados: ciudadanos en /login y personal en /personal.
// El servidor también revisa que la cuenta corresponda al acceso usado.

// Acceso rápido con las cuentas de demostración (backend/base-de-datos/instalar.js), para probar y presentar.
// Solo en desarrollo (npm run dev / vite) o si se compila con VITE_MODO_DEMO=1; en producción no aparece.
const MODO_DEMO = import.meta.env.DEV || import.meta.env.VITE_MODO_DEMO === '1';
const CLAVE_DEMO = 'Ecoriz2026!';
const CUENTAS_DEMO = [
  { correo: 'ciudadano@ecoriz.test', nombre: 'Carla Ciudadana', rol: 'Ciudadano', acceso: 'CIUDADANO' },
  { correo: 'ciudadano2@ecoriz.test', nombre: 'Mario Vecino', rol: 'Ciudadano', acceso: 'CIUDADANO' },
  { correo: 'entidad@ecoriz.test', nombre: 'Elena Entidad', rol: 'Entidad', acceso: 'PERSONAL' },
  { correo: 'organizacion@ecoriz.test', nombre: 'Oscar Organización', rol: 'Organización', acceso: 'PERSONAL' },
  { correo: 'universidad@ecoriz.test', nombre: 'Uma Universidad', rol: 'Universidad', acceso: 'PERSONAL' },
];
const iniciales = (n) => n.split(' ').slice(0, 2).map((p) => p[0]).join('');
const TEXTOS = {
  CIUDADANO: {
    etiqueta: null,
    titulo: ['Tu ciudad más limpia,', 'un reporte a la vez.'],
    descripcion: 'Reporta acumulaciones de residuos y sigue las jornadas de limpieza.',
    puntos: ['Ubicación en el mapa', 'Foto del lugar', 'Jornadas de limpieza'],
    saludo: 'Inicia sesión para reportar',
  },
  PERSONAL: {
    etiqueta: 'Panel de gestión',
    titulo: ['Cada reporte,', 'convertido en acción.'],
    descripcion: 'Acceso para entidades y organizaciones que validan reportes y coordinan jornadas.',
    puntos: ['Bandeja de validación', 'Clasificación por residuo', 'Jornadas y cierre'],
    saludo: 'Acceso del personal',
  },
};

export default function Login({ acceso = 'CIUDADANO' }) {
  const { usuario, entrar } = useSesion();
  const navegar = useNavigate();
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [verClave, setVerClave] = useState(false);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [entrandoDemo, setEntrandoDemo] = useState('');
  const t = TEXTOS[acceso];
  const personal = acceso === 'PERSONAL';

  if (usuario) return <Navigate to={inicioPorRol(usuario.rol)} replace />;

  async function enviar(e) {
    e.preventDefault();
    setError(''); setEnviando(true);
    try {
      const u = await entrar(correo, contrasena, acceso);
      navegar(inicioPorRol(u.rol));
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  // Entra con la cuenta de prueba elegida, cada una por su propio acceso
  async function entrarDemo(c) {
    setError(''); setEntrandoDemo(c.correo);
    try {
      const u = await entrar(c.correo, CLAVE_DEMO, c.acceso);
      navegar(inicioPorRol(u.rol));
    } catch (err) {
      setError(err.message);
    } finally {
      setEntrandoDemo('');
    }
  }

  return (
    <div className={`acceso ${personal ? 'acceso-personal' : 'acceso-ciudadano'} ${MODO_DEMO ? 'con-demo' : ''}`}>
      <EscenaLogin variante={personal ? 'noche' : 'dia'} />
      <div className="acceso-velo" aria-hidden="true" />

      <div className="acceso-contenido">
        <section className="acceso-hero">
          <Logo tamano={64} intro tono={personal ? "claro" : "oscuro"} />
          <h1 className="acceso-titulo">
            <span>{t.titulo[0]}</span>
            <span className="acceso-titulo-acento">{t.titulo[1]}</span>
          </h1>
          <p className="acceso-descripcion">{t.descripcion}</p>
          <ul className="acceso-puntos">
            {t.puntos.map((p) => <li key={p}>{p}</li>)}
          </ul>
        </section>

        <div className={personal ? 'login login-personal' : 'login'}>
          {t.etiqueta && <span className="etiqueta-acceso">{t.etiqueta}</span>}
          <h2 className="login-titulo">{t.saludo}</h2>
          <p className="login-sub">Usa el correo y la contraseña de tu cuenta.</p>
          <form onSubmit={enviar} noValidate>
            <div className="campo">
              <label htmlFor="correo">Correo</label>
              <div className="entrada-icono">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v12H4z" /><path d="m4 7 8 6 8-6" /></svg>
                <input id="correo" type="email" value={correo} onChange={(e) => setCorreo(e.target.value)}
                  autoComplete="username" placeholder="tu@correo.com" />
              </div>
            </div>
            <div className="campo">
              <label htmlFor="contrasena">Contraseña</label>
              <div className="entrada-icono">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
                <input id="contrasena" type={verClave ? 'text' : 'password'} value={contrasena}
                  onChange={(e) => setContrasena(e.target.value)} autoComplete="current-password" placeholder="••••••••" />
                <button type="button" className="ver-clave" onClick={() => setVerClave((v) => !v)}
                  aria-pressed={verClave} aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
                  {verClave ? 'Ocultar' : 'Ver'}
                </button>
              </div>
            </div>
            {error && <p className="error" role="alert">{error}</p>}
            <button type="submit" className="primario boton-entrar" disabled={enviando}>
              {enviando ? <><span className="girando" aria-hidden="true" />Entrando…</> : 'Entrar'}
            </button>
          </form>

          {MODO_DEMO && (
            <div className="demo">
              <p className="demo-titulo"><span>Acceso rápido de prueba</span></p>
              <div className="demo-cuentas">
                {CUENTAS_DEMO.map((c) => (
                  <button key={c.correo} type="button" className="demo-cuenta" disabled={!!entrandoDemo || enviando}
                    onClick={() => entrarDemo(c)} aria-label={`Entrar como ${c.nombre} (${c.rol})`}>
                    <span className={`demo-avatar demo-${c.acceso}`} aria-hidden="true">
                      {entrandoDemo === c.correo ? <span className="girando" /> : iniciales(c.nombre)}
                    </span>
                    <span className="demo-datos">
                      <strong>{c.nombre}</strong>
                      <span>{c.rol}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
