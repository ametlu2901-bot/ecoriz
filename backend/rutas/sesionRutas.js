// Capa de rutas: inicio de sesión (RF-10).
// Una ruta recibe la petición de la página, llama a la lógica y responde.
const express = require('express');
const sesionLogica = require('../logica/sesionLogica');

const router = express.Router();

// POST /api/auth/login   { correo, contrasena, acceso }
router.post('/auth/login', async (req, res, next) => {
  try {
    const sesion = await sesionLogica.iniciarSesion(req.body || {});
    res.status(200).json(sesion);
  } catch (error) {
    next(error); // lo responde manejarErrores (ayudantes/errores.js)
  }
});

module.exports = router;
