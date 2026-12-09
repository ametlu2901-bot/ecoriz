// Seguridad de las rutas: quién inició sesión y qué rol tiene (D-05, D-10).
const jwt = require('jsonwebtoken');
const variables = require('../configuracion/variables');
const { crearError } = require('./errores');

// Roles que revisan reportes y organizan jornadas
const VALIDADORES = ['ENTIDAD', 'ORGANIZACION'];

// Revisa que la petición traiga un token de sesión válido.
// La página lo manda en la cabecera:  Authorization: Bearer <token>
// Si el token es válido, deja los datos del usuario en req.usuario.
function revisarSesion(req, res, next) {
  const cabecera = req.headers.authorization || '';
  const partes = cabecera.split(' ');
  const tipo = partes[0];
  const token = partes[1];

  if (tipo !== 'Bearer' || !token) {
    return next(crearError(401, 'NO_AUTENTICADO', 'Debes iniciar sesión.'));
  }

  try {
    const datos = jwt.verify(token, variables.secretoToken);
    req.usuario = { id: datos.id, nombre: datos.nombre, rol: datos.rol, organizacionId: datos.organizacionId };
    return next();
  } catch (error) {
    return next(crearError(401, 'TOKEN_INVALIDO', 'La sesión expiró o no es válida. Inicia sesión de nuevo.'));
  }
}

// Deja pasar solo a los ciudadanos
function soloCiudadanos(req, res, next) {
  if (req.usuario.rol !== 'CIUDADANO') {
    return next(crearError(403, 'PROHIBIDO', 'Tu rol no tiene permiso para esta operación.'));
  }
  return next();
}

// Deja pasar solo a las entidades y organizaciones
function soloValidadores(req, res, next) {
  if (!VALIDADORES.includes(req.usuario.rol)) {
    return next(crearError(403, 'PROHIBIDO', 'Tu rol no tiene permiso para esta operación.'));
  }
  return next();
}

module.exports = { VALIDADORES, revisarSesion, soloCiudadanos, soloValidadores };
