// Revisión de los datos que llegan de los formularios (D-09).
// El servidor vuelve a revisar todo aunque la página ya lo haya hecho.
//
// Cada función devuelve una lista de errores: [{ campo, motivo }].
// Si la lista está vacía, los datos están bien.

const TIPOS_RESIDUO = ['PLASTICO', 'VIDRIO', 'PAPEL_CARTON', 'METAL', 'ORGANICO', 'ESCOMBROS', 'ELECTRONICO', 'OTRO'];
const PRIORIDADES = ['ALTA', 'MEDIA', 'BAJA'];
const TIPOS_JORNADA = ['LIMPIEZA', 'RECICLAJE'];
const DECISIONES = ['VALIDAR', 'RECHAZAR', 'DUPLICADO', 'SEGUIMIENTO'];
const TAMANO_MAXIMO_FOTO = 5 * 1024 * 1024; // 5 MB

// true si el valor no trae nada (undefined, null o solo espacios)
function estaVacio(valor) {
  return valor === undefined || valor === null || String(valor).trim() === '';
}

// Revisa los primeros bytes del archivo para saber si de verdad es una imagen
// (no basta con que el nombre termine en .jpg).
function esImagenReal(foto) {
  const b = foto.buffer;
  if (foto.mimetype === 'image/jpeg') {
    return b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  }
  // PNG: empieza con los bytes 89 50 4E 47
  return b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
}

// Latitud entre -90 y 90; longitud entre -180 y 180
function validarUbicacion(latitud, longitud) {
  const errores = [];
  const lat = Number(latitud);
  const lng = Number(longitud);
  if (estaVacio(latitud) || !Number.isFinite(lat) || lat < -90 || lat > 90) {
    errores.push({ campo: 'latitud', motivo: 'La ubicación es obligatoria (latitud entre -90 y 90).' });
  }
  if (estaVacio(longitud) || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    errores.push({ campo: 'longitud', motivo: 'La ubicación es obligatoria (longitud entre -180 y 180).' });
  }
  return errores;
}

// CU-01 · RF-01: nuevo reporte. La foto viene de multer: { buffer, mimetype, size }
function validarNuevoReporte(datos, foto) {
  const errores = [];

  if (validarUbicacion(datos.latitud, datos.longitud).length > 0) {
    errores.push({ campo: 'ubicacion', motivo: 'La ubicación es obligatoria: usa tu ubicación o elige un punto en el mapa.' });
  }

  if (estaVacio(datos.descripcion)) {
    errores.push({ campo: 'descripcion', motivo: 'La descripción es obligatoria.' });
  } else if (String(datos.descripcion).trim().length > 1000) {
    errores.push({ campo: 'descripcion', motivo: 'La descripción no puede superar 1000 caracteres.' });
  }

  if (!estaVacio(datos.tipoResiduo) && !TIPOS_RESIDUO.includes(datos.tipoResiduo)) {
    errores.push({ campo: 'tipoResiduo', motivo: 'El tipo de residuo no es válido.' });
  }

  if (!foto) {
    errores.push({ campo: 'foto', motivo: 'La evidencia fotográfica es obligatoria.' });
  } else if (foto.mimetype !== 'image/jpeg' && foto.mimetype !== 'image/png') {
    errores.push({ campo: 'foto', motivo: 'La foto debe ser JPEG o PNG.' });
  } else if (foto.size > TAMANO_MAXIMO_FOTO) {
    errores.push({ campo: 'foto', motivo: 'La foto no puede superar 5 MB.' });
  } else if (!esImagenReal(foto)) {
    errores.push({ campo: 'foto', motivo: 'El archivo no es una imagen válida.' });
  }

  return errores;
}

// CU-02: decisión de la entidad u organización sobre un reporte
function validarDecision(datos) {
  const errores = [];

  if (!DECISIONES.includes(datos.decision)) {
    errores.push({ campo: 'decision', motivo: 'La decisión debe ser VALIDAR, RECHAZAR, DUPLICADO o SEGUIMIENTO.' });
  }
  if (estaVacio(datos.observacion)) {
    errores.push({ campo: 'observacion', motivo: 'La observación es obligatoria.' });
  }
  if (datos.decision === 'VALIDAR' && !PRIORIDADES.includes(datos.prioridad)) {
    errores.push({ campo: 'prioridad', motivo: 'Para validar debes elegir una prioridad (Alta, Media o Baja).' });
  }
  if (!estaVacio(datos.prioridad) && !PRIORIDADES.includes(datos.prioridad)) {
    errores.push({ campo: 'prioridad', motivo: 'La prioridad no es válida.' });
  }
  if (datos.decision === 'DUPLICADO' && estaVacio(datos.duplicadoDeCodigo) && estaVacio(datos.duplicadoDeId)) {
    errores.push({ campo: 'duplicadoDeCodigo', motivo: 'Indica el reporte original (por ejemplo RPT-0153).' });
  }
  if (estaVacio(datos.version) || !Number.isInteger(Number(datos.version))) {
    errores.push({ campo: 'version', motivo: 'Falta la versión del reporte que se está decidiendo.' });
  }

  return errores;
}

// CU-03: jornada de limpieza.
// - Si se va a publicar, se exige todo y una fecha futura (A2).
// - Si es borrador (A1), solo se exige el título.
// - Si no hay reporte, hay que indicar zona y justificación (A3).
function validarJornada(datos, seVaAPublicar) {
  const errores = [];

  if (estaVacio(datos.titulo)) {
    errores.push({ campo: 'titulo', motivo: 'El título es obligatorio.' });
  }
  if (!estaVacio(datos.tipo) && !TIPOS_JORNADA.includes(datos.tipo)) {
    errores.push({ campo: 'tipo', motivo: 'El tipo debe ser LIMPIEZA o RECICLAJE.' });
  }

  let fecha = null;
  if (!estaVacio(datos.fechaHora)) {
    fecha = new Date(datos.fechaHora);
    if (Number.isNaN(fecha.getTime())) {
      errores.push({ campo: 'fechaHora', motivo: 'La fecha y hora no son válidas.' });
      fecha = null;
    }
  }

  if (seVaAPublicar) {
    if (estaVacio(datos.fechaHora)) {
      errores.push({ campo: 'fechaHora', motivo: 'La fecha y hora son obligatorias.' });
    }
    if (fecha && fecha.getTime() <= Date.now()) {
      errores.push({ campo: 'fechaHora', motivo: 'La fecha debe ser posterior al momento actual.' });
    }
    if (estaVacio(datos.puntoEncuentro)) {
      errores.push({ campo: 'puntoEncuentro', motivo: 'El punto de encuentro es obligatorio.' });
    }
    if (estaVacio(datos.organizacionId)) {
      errores.push({ campo: 'organizacionId', motivo: 'La organización responsable es obligatoria.' });
    }
    if (estaVacio(datos.reporteId)) {
      if (estaVacio(datos.zona)) {
        errores.push({ campo: 'zona', motivo: 'Vincula un reporte validado o indica una zona de atención.' });
      }
      if (estaVacio(datos.justificacionZona)) {
        errores.push({ campo: 'justificacionZona', motivo: 'Justifica la jornada por zona.' });
      }
    }
  }

  return errores;
}

module.exports = {
  TIPOS_RESIDUO,
  PRIORIDADES,
  DECISIONES,
  TIPOS_JORNADA,
  TAMANO_MAXIMO_FOTO,
  estaVacio,
  validarUbicacion,
  validarNuevoReporte,
  validarDecision,
  validarJornada,
};
