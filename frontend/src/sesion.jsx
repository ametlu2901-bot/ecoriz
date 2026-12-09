// Sesión del usuario: quién inició sesión, y las funciones para entrar y salir.
// Se comparte con todas las páginas mediante un "contexto" de React.
import { createContext, useContext, useState } from 'react';
import { api, leerSesion, guardarSesion, borrarSesion } from './api.js';

const ContextoSesion = createContext(null);

// Cualquier página puede usar:  const { usuario, entrar, salir } = useSesion();
export function useSesion() {
  return useContext(ContextoSesion);
}

export function ProveedorSesion({ children }) {
  // Al abrir la página se recupera la sesión guardada en el navegador (si existe)
  const [sesion, setSesion] = useState(leerSesion());

  async function entrar(correo, contrasena, acceso) {
    const datos = await api.post('/auth/login', { correo, contrasena, acceso });
    guardarSesion(datos);
    setSesion(datos);
    return datos.usuario;
  }

  function salir() {
    borrarSesion();
    setSesion(null);
  }

  const usuario = sesion ? sesion.usuario : null;

  return (
    <ContextoSesion.Provider value={{ usuario, entrar, salir }}>
      {children}
    </ContextoSesion.Provider>
  );
}
