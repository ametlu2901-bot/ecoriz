// Cliente HTTP: envía el token JWT en cada petición (Figura 2, capa de presentación).
const CLAVE = 'ecoriz.sesion';

export function leerSesion() {
  try { return JSON.parse(localStorage.getItem(CLAVE)); } catch { return null; }
}
export function guardarSesion(sesion) { localStorage.setItem(CLAVE, JSON.stringify(sesion)); }
export function borrarSesion() { localStorage.removeItem(CLAVE); }

/** Ciudadanos entran por /login; el personal (entidades y organizaciones) por /personal. */
export const loginPorRol = (rol) => (rol && rol !== 'CIUDADANO' ? '/personal' : '/login');

// Error que devuelve la API: trae el código HTTP (status), el mensaje y los campos con error.
export class ApiError extends Error {
  constructor(status, cuerpo) {
    const datos = cuerpo || {};
    super(datos.mensaje || 'No se pudo completar la operación.');
    this.status = status;
    this.codigo = datos.error;
    this.campos = datos.campos || [];

    // porCampo = { descripcion: 'La descripción es obligatoria.' } para marcar el campo exacto (flujo A2)
    this.porCampo = {};
    for (const c of this.campos) {
      this.porCampo[c.campo] = c.motivo;
    }
  }
}

async function pedir(metodo, ruta, cuerpo) {
  const sesion = leerSesion();
  const headers = {};
  if (sesion && sesion.token) headers.Authorization = `Bearer ${sesion.token}`;
  let body;
  if (cuerpo instanceof FormData) body = cuerpo;
  else if (cuerpo !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(cuerpo); }

  // Tiempo máximo de espera: más largo cuando se sube una foto, para señales débiles de celular.
  const limiteMs = body instanceof FormData ? 90000 : 30000;
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), limiteMs);
  let respuesta;
  try {
    respuesta = await fetch(`/api${ruta}`, { method: metodo, headers, body, signal: control.signal });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new ApiError(0, { mensaje: body instanceof FormData
        ? 'La subida tardó demasiado. Revisa tu señal o conéctate a Wi-Fi e intenta de nuevo.'
        : 'El servidor tardó demasiado en responder. Intenta de nuevo.' });
    }
    throw new ApiError(0, { mensaje: navigator.onLine === false
      ? 'Estás sin conexión a internet. Conéctate e intenta de nuevo.'
      : 'No se pudo conectar con el servidor. Intenta de nuevo en unos segundos.' });
  } finally {
    clearTimeout(reloj);
  }
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    if (respuesta.status === 401 && sesion) { borrarSesion(); window.location.assign(loginPorRol(sesion.usuario.rol)); }
    throw new ApiError(respuesta.status, datos);
  }
  return datos;
}

export const api = {
  get: (ruta) => pedir('GET', ruta),
  post: (ruta, cuerpo) => pedir('POST', ruta, cuerpo),
  put: (ruta, cuerpo) => pedir('PUT', ruta, cuerpo),
};

export const ETIQUETA_TIPO_RESIDUO = {
  PLASTICO: 'Plástico', VIDRIO: 'Vidrio', PAPEL_CARTON: 'Papel y cartón', METAL: 'Metal',
  ORGANICO: 'Orgánico', ESCOMBROS: 'Escombros', ELECTRONICO: 'Electrónico', OTRO: 'Otro',
};
export const ETIQUETA_ESTADO = {
  PENDIENTE: 'Pendiente', VALIDADO: 'Validado', RECHAZADO: 'Rechazado', DUPLICADO: 'Duplicado', CERRADO: 'Cerrado',
};
export const formatearFecha = (iso) =>
  iso ? new Date(iso).toLocaleString('es-PA', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
