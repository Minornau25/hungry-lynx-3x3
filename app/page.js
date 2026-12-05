'use client';
import { useState, useEffect } from 'react';

export default function Home() {
  const [empleado, setEmpleado] = useState('');
  const [cargando, setCargando] = useState(false);
  const [mostrarAviso, setMostrarAviso] = useState(false);
  const [datosRespuesta, setDatosRespuesta] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [fechaHoy, setFechaHoy] = useState('');

  useEffect(() => {
    setFechaHoy(new Date().toLocaleDateString('es-ES'));
  }, []);

  const enviarSolicitud = async (confirmadoExtra = false) => {
    if (!empleado.trim()) return;
    setCargando(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/solicitar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ empleado, confirmadoExtra }),
      });

      const data = await res.json();
      setCargando(false);

      if (!res.ok) {
        setErrorMsg(data.error || 'Error al procesar la solicitud.');
        return;
      }

      if (data.requiereConfirmacion) {
        setMostrarAviso(true);
        return;
      }

      setMostrarAviso(false);
      setDatosRespuesta(data);
    } catch {
      setCargando(false);
      setErrorMsg('Error de conexión con el servidor.');
    }
  };

  return (
    <main className="main-container">
      {/* Cabecera igual a la imagen */}
      <header className="header">
        <h1 className="brand-title">
          <span className="brand-white">HUNGRY </span>
          <span className="brand-pink">LYNX</span>
        </h1>
        <div className="subtitle-pill">CONTROL OFICIAL DE 3X3 DIARIO</div>
      </header>

      {/* Barra amarilla */}
      <div className="status-bar">
        <span>
          <span className="text-yellow">DOCUMENTO INTERNO:</span> SOLO PARA PERSONAL AUTORIZADO
        </span>
        <span>
          <span className="text-yellow">FECHA:</span> {fechaHoy}
        </span>
      </div>

      {/* Caja de instrucción cian */}
      <div className="instruction-box">
        <span className="text-cyan">INSTRUCCIÓN PARA EMPLEADOS:</span> Cada trabajador dispone de{' '}
        <span className="text-cyan">1 solicitud gratuita de 3x3 al día</span>. Si necesitas solicitar
        un 3x3 adicional en el mismo día, se aplicará un cargo obligatorio de{' '}
        <span className="text-cyan">$230 USD</span> que quedará registrado en tu historial semanal.
      </div>

      {/* Bloque principal */}
      <section className="section-card">
        <div className="section-badge">⚡ SOLICITUD DE 3X3</div>

        <div className="inner-box">
          <label className="input-label" htmlFor="empleado">
            IDENTIFICACIÓN DEL EMPLEADO
          </label>
          <input
            id="empleado"
            type="text"
            className="neon-input"
            placeholder="Escribe tu nombre y apellido..."
            value={empleado}
            onChange={(e) => {
              setEmpleado(e.target.value);
              setMostrarAviso(false);
            }}
          />

          <button
            className="btn-primary"
            onClick={() => enviarSolicitud(false)}
            disabled={cargando || !empleado.trim()}
          >
            {cargando ? 'PROCESANDO REGISTRO...' : 'SOLICITAR 3X3 DIARIO'}
          </button>

          {/* Aviso de recargo de $230 */}
          {mostrarAviso && (
            <div className="warning-box">
              <div className="warning-title">⚠️ YA HAS SOLICITADO TU 3X3 DIARIO HOY</div>
              <p style={{ fontSize: '0.85rem', color: '#e2e8f0', lineHeight: '1.45' }}>
                Ya existe un registro a nombre de <strong className="text-yellow">{empleado}</strong> en el día de hoy.
                Si aceptas seguir adelante, deberás pagar <span className="text-cyan">$230 USD</span>.
              </p>
              <div className="warning-actions">
                <button
                  className="btn-confirm-pay"
                  onClick={() => enviarSolicitud(true)}
                  disabled={cargando}
                >
                  ACEPTAR Y PAGAR $230
                </button>
                <button
                  className="btn-cancel"
                  onClick={() => setMostrarAviso(false)}
                  disabled={cargando}
                >
                  CANCELAR
                </button>
              </div>
            </div>
          )}

          {/* Mensaje de error */}
          {errorMsg && (
            <div className="warning-box" style={{ color: '#ff6ba6', fontSize: '0.85rem' }}>
              {errorMsg}
            </div>
          )}

          {/* Confirmación y resumen acumulado */}
          {datosRespuesta && (
            <div className="result-banner">
              <p style={{ marginBottom: '0.6rem' }}>
                <span className="text-cyan">✔ REGISTRO COMPLETADO:</span> {datosRespuesta.mensaje}
              </p>
              <div className="stats-row">
                <span>
                  TOTAL 3X3 SOLICITADOS:{' '}
                  <strong className="text-yellow">{datosRespuesta.totalSolicitados}</strong>
                </span>
                <span className="badge-vigente">
                  TOTAL A PAGAR: ${datosRespuesta.deudaAcumulada} USD
                </span>
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}