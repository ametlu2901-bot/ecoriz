// Conexión con la base de datos PostgreSQL.
const { Pool, types } = require('pg');
const variables = require('./variables');

// PostgreSQL entrega los números decimales (NUMERIC) y los enteros grandes (BIGINT)
// como texto. Con estas dos líneas llegan como números normales de JavaScript.
types.setTypeParser(1700, (valor) => parseFloat(valor));
types.setTypeParser(20, (valor) => parseInt(valor, 10));

// El "pool" es un grupo de conexiones abiertas que la API reutiliza.
const pool = new Pool({ connectionString: variables.urlBaseDeDatos });

// Ejecuta varias consultas como si fueran una sola (transacción, D-03).
// Si todo sale bien, se guardan los cambios (COMMIT).
// Si algo falla, se deshace todo lo que se hizo (ROLLBACK) y el error sigue su camino.
async function transaccion(trabajo) {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const resultado = await trabajo(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (error) {
    await cliente.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    cliente.release();
  }
}

module.exports = { pool, transaccion };
