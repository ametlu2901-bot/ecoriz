// Capa de rutas: reportes (CU-01 registrar, CU-02 validar).
const express = require('express');
const multer = require('multer');
const reportesLogica = require('../logica/reportesLogica');
const validacionLogica = require('../logica/validacionLogica');
const { VALIDADORES, revisarSesion, soloRoles } = require('../ayudantes/seguridad');
const { crearError } = require('../ayudantes/errores');
const { TAMANO_MAXIMO_FOTO } = require('../ayudantes/validaciones');

const router = express.Router();

// multer lee la foto que llega en el formulario (campo "foto") y la deja en req.file
const recibirFoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: TAMANO_MAXIMO_FOTO, files: 1 },
}).single('foto');

// Convierte el :id de la dirección en número. Si no es válido, responde 404.
function leerId(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw crearError(404, 'NO_ENCONTRADO', 'El reporte no existe.');
  return id;
}

// CU-01 · A3: reportes abiertos cerca de un punto.  GET /api/reportes/cercanos?lat=..&lng=..
router.get('/reportes/cercanos', revisarSesion, soloRoles(['CIUDADANO']), async (req, res, next) => {
  try {
    res.status(200).json(await reportesLogica.buscarCercanos(req.query));
  } catch (error) {
    next(error);
  }
});

// CU-01: registrar un reporte con foto (formulario multipart).  POST /api/reportes
router.post('/reportes', revisarSesion, soloRoles(['CIUDADANO']), recibirFoto, async (req, res, next) => {
  try {
    res.status(201).json(await reportesLogica.registrar(req.usuario, req.body || {}, req.file));
  } catch (error) {
    next(error);
  }
});

// CU-02 / CU-03: bandeja de reportes.  GET /api/reportes?estado=PENDIENTE&pagina=1
router.get('/reportes', revisarSesion, soloRoles(VALIDADORES), async (req, res, next) => {
  try {
    res.status(200).json(await reportesLogica.listar(req.query));
  } catch (error) {
    next(error);
  }
});

// Detalle de un reporte.  GET /api/reportes/5
router.get('/reportes/:id', revisarSesion, async (req, res, next) => {
  try {
    res.status(200).json(await reportesLogica.obtener(req.usuario, leerId(req)));
  } catch (error) {
    next(error);
  }
});

// RF-02: historial de un reporte.  GET /api/reportes/5/historial
router.get('/reportes/:id/historial', revisarSesion, async (req, res, next) => {
  try {
    res.status(200).json(await reportesLogica.historial(req.usuario, leerId(req)));
  } catch (error) {
    next(error);
  }
});

// CU-02: decidir sobre un reporte.  POST /api/reportes/5/decisiones
router.post('/reportes/:id/decisiones', revisarSesion, soloRoles(VALIDADORES), async (req, res, next) => {
  try {
    res.status(200).json(await validacionLogica.decidir(req.usuario, leerId(req), req.body || {}));
  } catch (error) {
    next(error);
  }
});

module.exports = router;
