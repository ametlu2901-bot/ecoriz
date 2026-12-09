import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, formatearFecha } from '../api.js';
import { useSesion } from '../sesion.jsx';
import Icono, { Encabezado, Vacio } from '../componentes/Iconos.jsx';

const VALIDADORES = ['ENTIDAD', 'ORGANIZACION'];

export default function Jornadas() {
  const { usuario } = useSesion();
  const [params] = useSearchParams();
  const puedeGestionar = VALIDADORES.includes(usuario.rol);
  const [vista, setVista] = useState(params.get('ver') === 'borradores' && puedeGestionar ? 'BORRADOR' : 'PUBLICADA');
  const [jornadas, setJornadas] = useState([]);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });
  const [cerrando, setCerrando] = useState(null); // id de la jornada cuyo cierre se está registrando
  const [resultado, setResultado] = useState('');

  async function cargar() {
    try { setJornadas(await api.get(`/jornadas?estado=${vista}`)); }
    catch (e) { setMensaje({ tipo: 'error', texto: e.message }); }
  }

  // Se vuelve a cargar la lista cada vez que cambia la vista (publicadas o borradores)
  useEffect(() => { cargar(); }, [vista]);

  // Une el mensaje del error con el motivo de cada campo
  function textoDeError(e) {
    const motivos = e.campos ? e.campos.map((c) => c.motivo).join(' ') : '';
    return motivos ? `${e.message} ${motivos}` : e.message;
  }

  async function publicar(id) {
    setMensaje({ tipo: '', texto: '' });
    try { await api.post(`/jornadas/${id}/publicar`); setMensaje({ tipo: 'ok', texto: 'Jornada publicada.' }); await cargar(); }
    catch (e) {
      setMensaje({ tipo: 'error', texto: textoDeError(e) });
    }
  }

  async function cerrar(id) {
    setMensaje({ tipo: '', texto: '' });
    try {
      await api.post(`/jornadas/${id}/cierre`, { resultado });
      setMensaje({ tipo: 'ok', texto: 'Jornada cerrada. El reporte vinculado quedó en estado Cerrado.' });
      setCerrando(null); setResultado(''); await cargar();
    } catch (e) {
      setMensaje({ tipo: 'error', texto: textoDeError(e) });
    }
  }

  return (
    <section>
      <Encabezado icono="calendario" titulo="Jornadas" descripcion="Actividades de limpieza y reciclaje para cuidar tu comunidad." />
      {puedeGestionar && (
        <div className="pestanas" role="group" aria-label="Vista">
          <button type="button" className={vista === 'PUBLICADA' ? 'activo' : ''} onClick={() => setVista('PUBLICADA')}>Actividades disponibles</button>
          <button type="button" className={vista === 'BORRADOR' ? 'activo' : ''} onClick={() => setVista('BORRADOR')}>Mis borradores</button>
        </div>
      )}
      {mensaje.texto && <p className={mensaje.tipo === 'ok' ? 'exito' : 'error'} role={mensaje.tipo === 'ok' ? 'status' : 'alert'}>{mensaje.texto}</p>}
      {jornadas.length === 0 && <section className="tarjeta"><Vacio icono="calendario" titulo="No hay jornadas en esta lista.">Cuando se publique una jornada, aparecerá aquí.</Vacio></section>}
      <ul className="lista">
        {jornadas.map((j) => (
          <li key={j.id} className="tarjeta">
            <div className="jornada-cabeza">
              <span className={`chip-jornada jornada-${j.tipo}`}>
                <Icono nombre={j.tipo === 'LIMPIEZA' ? 'escoba' : 'reciclaje'} tamano={14} />
                {j.tipo === 'LIMPIEZA' ? 'Limpieza' : 'Reciclaje'}
              </span>
              <span className="nota"><Icono nombre="calendario" tamano={14} /> {formatearFecha(j.fechaHora)}</span>
            </div>
            <h2>{j.titulo}</h2>
            <ul className="jornada-datos">
              {j.puntoEncuentro && <li><Icono nombre="pin" tamano={16} />Punto de encuentro: {j.puntoEncuentro}</li>}
              {j.organizacionNombre && <li><Icono nombre="edificio" tamano={16} />Organiza: {j.organizacionNombre}</li>}
              {j.reporteCodigo
                ? <li><Icono nombre="documento" tamano={16} />Atiende el reporte {j.reporteCodigo}</li>
                : j.zona && <li><Icono nombre="ruta" tamano={16} />Zona: {j.zona}</li>}
            </ul>
            {j.detalles && <p className="jornada-detalles">{j.detalles}</p>}

            {vista === 'BORRADOR' && <button type="button" className="primario" onClick={() => publicar(j.id)}>Publicar</button>}

            {vista === 'PUBLICADA' && puedeGestionar && j.organizacionId === usuario.organizacionId && (
              cerrando === j.id ? (
                <div>
                  <div className="campo">
                    <label htmlFor={`res-${j.id}`}>Resultado de la jornada *</label>
                    <textarea id={`res-${j.id}`} rows={2} value={resultado} onChange={(e) => setResultado(e.target.value)} />
                  </div>
                  <div className="acciones">
                    <button type="button" onClick={() => { setCerrando(null); setResultado(''); }}>Cancelar</button>
                    <button type="button" className="primario" onClick={() => cerrar(j.id)}>Registrar cierre</button>
                  </div>
                </div>
              ) : <button type="button" onClick={() => setCerrando(j.id)}>Registrar cierre</button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
