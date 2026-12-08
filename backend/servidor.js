// Punto de entrada de la API de Ecoriz.  Se arranca con:  npm start
//
// Recorrido de una petición (3 capas):
//   rutas/   → recibe la petición HTTP y responde
//   logica/  → aplica las reglas de cada caso de uso (CU-01, CU-02, CU-03)
//   datos/   → hace las consultas SQL a PostgreSQL
const path = require('path');
const express = require('express');
const cors = require('cors');
const variables = require('./configuracion/variables');
const { rutaNoEncontrada, manejarErrores } = require('./ayudantes/errores');
const { prepararBaseDeDatos } = require('./base-de-datos/instalar');

const app = express();

// Permite que la página (Vite, en desarrollo) llame a la API desde otro puerto
app.use(cors({ origin: variables.origenPermitido }));

// Lee el cuerpo JSON de las peticiones
app.use(express.json({ limit: '100kb' }));

// Las fotos de los reportes se ven en /uploads/<nombre-del-archivo>
app.use('/uploads', express.static(variables.carpetaFotos));

// Para comprobar rápido que la API está encendida
app.get('/api/salud', (req, res) => {
  res.json({ estado: 'ok' });
});

// Rutas de la API
app.use('/api', require('./rutas/sesionRutas'));
app.use('/api', require('./rutas/reportesRutas'));
app.use('/api', require('./rutas/jornadasRutas'));

// Solo en Railway: el mismo servidor entrega la página de React ya compilada.
// Cualquier dirección que no sea de la API ni de las fotos devuelve index.html
// (así funcionan direcciones como /login o /personal).
if (variables.carpetaPagina) {
  app.use(express.static(variables.carpetaPagina, { index: false, maxAge: '1h' }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) return next();
    res.sendFile(path.join(variables.carpetaPagina, 'index.html'));
  });
}

// Si nadie atendió la petición: 404. Y cualquier error termina en manejarErrores.
app.use(rutaNoEncontrada);
app.use(manejarErrores);

async function iniciar() {
  // Si la base de datos está vacía, crea las tablas y los datos de demostración
  await prepararBaseDeDatos();
  app.listen(variables.puerto, () => {
    console.log(`Ecoriz API escuchando en http://localhost:${variables.puerto}`);
  });
}

iniciar().catch((error) => {
  console.error('No se pudo arrancar Ecoriz:', error.message);
  process.exit(1);
});
