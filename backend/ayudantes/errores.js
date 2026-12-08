// Errores de Ecoriz y cómo se le responden a la página.
//
// Todas las respuestas de error tienen la misma forma:
//   { "error": "CODIGO", "mensaje": "Texto para el usuario", ...datos extra }

// Crea un error "conocido": trae el código HTTP (400, 401, 403, 404, 409, 422)
// y un mensaje que se le puede mostrar al usuario.
function crearError(codigoHttp, codigo, mensaje, extra = {}) {
  const error = new Error(mensaje);
  error.codigoHttp = codigoHttp;
  error.codigo = codigo;
  error.extra = extra;
  return error;
}

// Error 400 cuando hay campos mal llenados.
// campos es una lista como: [{ campo: 'descripcion', motivo: 'La descripción es obligatoria.' }]
function errorDeCampos(campos) {
  return crearError(400, 'VALIDACION', 'Hay campos inválidos', { campos });
}

// Se usa cuando nadie atendió la ruta pedida.
function rutaNoEncontrada(req, res, next) {
  next(crearError(404, 'NO_ENCONTRADO', 'La ruta no existe.'));
}

// Último paso de Express: convierte cualquier error en una respuesta JSON.
// Express reconoce que es el manejador de errores porque recibe 4 parámetros.
// eslint-disable-next-line no-unused-vars
function manejarErrores(error, req, res, next) {
  // 1. Errores que nosotros mismos creamos con crearError
  if (error.codigoHttp) {
    return res.status(error.codigoHttp).json({ error: error.codigo, mensaje: error.message, ...error.extra });
  }

  // 2. La foto no se pudo recibir (muy pesada o en un campo equivocado)
  if (error.name === 'MulterError') {
    let motivo = 'No se pudo leer la foto adjunta.';
    if (error.code === 'LIMIT_FILE_SIZE') motivo = 'La foto no puede superar 5 MB.';
    return res.status(400).json({ error: 'VALIDACION', mensaje: 'Hay campos inválidos', campos: [{ campo: 'foto', motivo }] });
  }

  // 3. La página mandó un JSON mal escrito
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON_INVALIDO', mensaje: 'El cuerpo de la petición no es JSON válido.' });
  }

  // 4. Cualquier otro error es un fallo inesperado: se anota en la consola
  console.error('[error inesperado]', error);
  return res.status(500).json({ error: 'ERROR_INTERNO', mensaje: 'No se pudo completar la operación. Intenta de nuevo.' });
}

module.exports = { crearError, errorDeCampos, rutaNoEncontrada, manejarErrores };
