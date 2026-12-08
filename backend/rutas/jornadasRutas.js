// Capa de rutas: jornadas de limpieza (CU-03) y lista de organizaciones.
const express = require('express');
const jornadasLogica = require('../logica/jornadasLogica');
const organizacionesDatos = require('../datos/organizacionesDatos');
const { VALIDADORES, revisarSesion, soloRoles } = require('../ayudantes/seguridad');
const { crearError } = require('../ayudantes/errores');

const router = express.Router();

// Convierte el :id de la dirección en número. Si no es válido, responde 404.
function leerId(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw crearError(404, 'NO_ENCONTRADO', 'La jornada no existe.');
  return id;
}

// RF-05: crear jornada (publicada o borrador).  POST /api/jornadas
router.post('/jornadas', revisarSesion, soloRoles(VALIDADORES), async (req, res, next) => {
  try {
    res.status(201).json(await jornadasLogica.crear(req.usuario, req.body || {}));
  } catch (error) {
    next(error);
  }
});

// RF-06: lista de jornadas.  GET /api/jornadas?estado=PUBLICADA
router.get('/jornadas', revisarSesion, async (req, res, next) => {
  try {
    res.status(200).json(await jornadasLogica.listar(req.usuario, req.query));
  } catch (error) {
    next(error);
  }
});

// A1: editar un borrador.  PUT /api/jornadas/3
router.put('/jornadas/:id', revisarSesion, soloRoles(VALIDADORES), async (req, res, next) => {
  try {
    res.status(200).json(await jornadasLogica.actualizar(req.usuario, leerId(req), req.body || {}));
  } catch (error) {
    next(error);
  }
});

// RF-06: publicar un borrador.  POST /api/jornadas/3/publicar
router.post('/jornadas/:id/publicar', revisarSesion, soloRoles(VALIDADORES), async (req, res, next) => {
  try {
    res.status(200).json(await jornadasLogica.publicar(req.usuario, leerId(req)));
  } catch (error) {
    next(error);
  }
});

// RF-08: cerrar la jornada con su resultado.  POST /api/jornadas/3/cierre
router.post('/jornadas/:id/cierre', revisarSesion, soloRoles(VALIDADORES), async (req, res, next) => {
  try {
    res.status(200).json(await jornadasLogica.cerrar(req.usuario, leerId(req), req.body || {}));
  } catch (error) {
    next(error);
  }
});

// Lista de organizaciones para el campo «Organización responsable».  GET /api/organizaciones
router.get('/organizaciones', revisarSesion, async (req, res, next) => {
  try {
    res.status(200).json(await organizacionesDatos.listar());
  } catch (error) {
    next(error);
  }
});

module.exports = router;
