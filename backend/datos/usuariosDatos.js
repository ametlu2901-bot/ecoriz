// Capa de datos: tabla usuario.
// Regla de esta carpeta: el último parámetro es la conexión. Si no se pasa, se usa la general (pool).
const { pool } = require('../configuracion/conexion');

const COLUMNAS = `id, nombre, correo, hash_contrasena AS "hashContrasena", rol,
  organizacion_id AS "organizacionId", activo`;

// Busca un usuario por su correo (sin importar mayúsculas)
async function buscarPorCorreo(correo, cliente = pool) {
  const resultado = await cliente.query(`SELECT ${COLUMNAS} FROM usuario WHERE lower(correo) = lower($1)`, [correo]);
  return resultado.rows[0] || null;
}

async function buscarPorId(id, cliente = pool) {
  const resultado = await cliente.query(`SELECT ${COLUMNAS} FROM usuario WHERE id = $1`, [id]);
  return resultado.rows[0] || null;
}

module.exports = { buscarPorCorreo, buscarPorId };
