import { Navigate, Route, Routes } from 'react-router-dom';
import { useSesion } from './sesion.jsx';
import Layout from './componentes/Layout.jsx';
import Login from './paginas/Login.jsx';
import NuevoReporte from './paginas/NuevoReporte.jsx';
import BandejaValidacion from './paginas/BandejaValidacion.jsx';
import CrearJornada from './paginas/CrearJornada.jsx';
import Jornadas from './paginas/Jornadas.jsx';
import ReporteDetalle from './paginas/ReporteDetalle.jsx';

const VALIDADORES = ['ENTIDAD', 'ORGANIZACION'];

// Primera pantalla de cada rol al iniciar sesión
export function inicioPorRol(rol) {
  if (VALIDADORES.includes(rol)) return '/bandeja';       // entidad u organización: validar reportes
  if (rol === 'CIUDADANO') return '/reportes/nuevo';      // ciudadano: reportar
  return '/jornadas';                                      // universidad o comunidad: consultar jornadas
}

/** El cliente oculta lo que no corresponde al rol, pero la autorización real la hace el servidor (D-05). */
function Protegida({ roles, children }) {
  const { usuario } = useSesion();
  // Sin sesión todo va al acceso de ciudadanos: /personal no se anuncia en ninguna redirección
  if (!usuario) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(usuario.rol)) return <Navigate to={inicioPorRol(usuario.rol)} replace />;
  return <Layout>{children}</Layout>;
}

export default function App() {
  const { usuario } = useSesion();
  return (
    <Routes>
      <Route path="/login" element={<Login key="ciudadano" acceso="CIUDADANO" />} />
      <Route path="/personal" element={<Login key="personal" acceso="PERSONAL" />} />
      <Route path="/reportes/nuevo" element={<Protegida roles={['CIUDADANO']}><NuevoReporte /></Protegida>} />
      <Route path="/reportes/:id" element={<Protegida><ReporteDetalle /></Protegida>} />
      <Route path="/bandeja" element={<Protegida roles={VALIDADORES}><BandejaValidacion /></Protegida>} />
      <Route path="/jornadas/nueva" element={<Protegida roles={VALIDADORES}><CrearJornada /></Protegida>} />
      <Route path="/jornadas" element={<Protegida><Jornadas /></Protegida>} />
      <Route path="*" element={<Navigate to={usuario ? inicioPorRol(usuario.rol) : '/login'} replace />} />
    </Routes>
  );
}
