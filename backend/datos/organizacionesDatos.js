// Capa de datos: tabla organizacion.
const { pool } = require('../configuracion/conexion');

async function listar(cliente = pool) {
  const resultado = await cliente.query('SELECT id, nombre, tipo, verificada FROM organizacion ORDER BY nombre');
  return resultado.rows;
}

async function buscarPorId(id, cliente = pool) {
  const resultado = await cliente.query('SELECT id, nombre, tipo, verificada FROM organizacion WHERE id = $1', [id]);
  return resultado.rows[0] || null;
}

module.exports = { listar, buscarPorId };
