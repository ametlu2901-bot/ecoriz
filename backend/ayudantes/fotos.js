// Guardar y borrar las fotos de los reportes (D-04).
// Las fotos se guardan como archivos en una carpeta; la base de datos solo guarda el nombre.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const variables = require('../configuracion/variables');

// Guarda la foto con un nombre al azar (para que dos fotos nunca choquen) y devuelve ese nombre.
async function guardarFoto(foto) {
  const extension = foto.mimetype === 'image/png' ? 'png' : 'jpg';
  const nombre = crypto.randomUUID() + '.' + extension;
  await fs.promises.mkdir(variables.carpetaFotos, { recursive: true });
  await fs.promises.writeFile(path.join(variables.carpetaFotos, nombre), foto.buffer);
  return nombre;
}

// Borra una foto. Se usa cuando el reporte no se pudo guardar, para no dejar archivos sueltos.
async function borrarFoto(nombre) {
  try {
    await fs.promises.unlink(path.join(variables.carpetaFotos, nombre));
  } catch (error) {
    // Si la foto ya no existe, no pasa nada
  }
}

module.exports = { guardarFoto, borrarFoto };
