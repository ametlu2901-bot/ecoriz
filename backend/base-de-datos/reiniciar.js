// Borra todo y deja la base de datos como nueva, con los datos de demostración.
// Uso:  npm run base:reiniciar
const { pool } = require('../configuracion/conexion');
const instalar = require('./instalar');

async function reiniciar() {
  await instalar.borrarTablas();
  await instalar.crearTablas();
  await instalar.cargarDatosDemo();
}

reiniciar()
  .catch((error) => {
    console.error('No se pudo reiniciar la base de datos:', error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
