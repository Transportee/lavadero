/* =============================================
   AutoWash · Fila Virtual · app.js
   ============================================= */

(() => {
    'use strict';

    // --- Refs DOM ---
    const formFila       = document.getElementById('form-fila');
    const panelRegistro  = document.getElementById('panel-registro');
    const panelEstado    = document.getElementById('panel-estado');
    const btnAgregar     = document.getElementById('btn-agregar');
    const btnCancelar    = document.getElementById('btn-cancelar');
    const formError      = document.getElementById('form-error');
    const statPosicion   = document.getElementById('stat-posicion');
    const statTiempo     = document.getElementById('stat-tiempo');
    const statusMensaje  = document.getElementById('status-mensaje');

    // Elementos de loading del botón
    const btnText   = btnAgregar.querySelector('.btn-text');
    const btnLoader = btnAgregar.querySelector('.btn-loader');

    // Estado de la app
    let patenteActiva = null;
    let pollingTimer  = null;

    // ---------------------------------------------------
    // Utilidades
    // ---------------------------------------------------

    function mostrarError(msg) {
        formError.textContent = msg;
        formError.hidden = false;
    }

    function ocultarError() {
        formError.hidden = true;
        formError.textContent = '';
    }

    function setLoading(loading) {
        btnAgregar.disabled = loading;
        btnText.hidden       = loading;
        btnLoader.hidden     = !loading;
    }

    function animarValor(el, nuevoValor) {
        if (el.textContent === String(nuevoValor)) return;
        el.style.opacity = '0';
        el.style.transform = 'scale(0.85)';
        setTimeout(() => {
            el.textContent = nuevoValor;
            el.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
            el.style.opacity = '1';
            el.style.transform = 'scale(1)';
        }, 180);
    }

    // ---------------------------------------------------
    // Mostrar panel de estado con datos
    // ---------------------------------------------------

    function mostrarPanelEstado(data) {
        animarValor(statPosicion, data.posicion);
        animarValor(statTiempo,   data.tiempo_espera);
        statusMensaje.innerHTML = data.mensaje || '';

        panelRegistro.hidden = true;
        panelEstado.hidden   = false;
    }

    // ---------------------------------------------------
    // Submit del formulario → agregar_fila.php
    // ---------------------------------------------------

    formFila.addEventListener('submit', async (e) => {
        e.preventDefault();
        ocultarError();

        const patente    = document.getElementById('patente').value.trim().toUpperCase();
        const servicioId = document.getElementById('servicio_id').value;

        // Validaciones front-end básicas
        if (!patente) {
            mostrarError('Por favor ingresá la patente de tu vehículo.');
            document.getElementById('patente').focus();
            return;
        }
        if (patente.length < 5) {
            mostrarError('La patente parece muy corta. Verificá e intentá de nuevo.');
            return;
        }
        if (!servicioId) {
            mostrarError('Seleccioná el tipo de servicio que querés.');
            return;
        }

        setLoading(true);

        const formData = new FormData();
        formData.append('patente',    patente);
        formData.append('servicio_id', servicioId);

        try {
            const res  = await fetch('agregar_fila.php', { method: 'POST', body: formData });
            const data = await res.json();

            if (data.status === 'exito') {
                patenteActiva = patente;
                mostrarPanelEstado(data);
                iniciarPolling();
            } else {
                mostrarError(data.mensaje || 'Ocurrió un error inesperado. Intentá de nuevo.');
            }
        } catch (err) {
            mostrarError('No se pudo conectar con el servidor. Verificá tu conexión e intentá de nuevo.');
            console.error('[AutoWash]', err);
        } finally {
            setLoading(false);
        }
    });

    // ---------------------------------------------------
    // Auto-actualización cada 10s → obtener_estado.php
    // ---------------------------------------------------

    function iniciarPolling() {
        detenerPolling(); // Limpia cualquier intervalo anterior
        pollingTimer = setInterval(actualizarEstado, 10_000);
    }

    function detenerPolling() {
        if (pollingTimer !== null) {
            clearInterval(pollingTimer);
            pollingTimer = null;
        }
    }

    async function actualizarEstado() {
        if (!patenteActiva) return;

        try {
            const url  = `obtener_estado.php?patente=${encodeURIComponent(patenteActiva)}`;
            const res  = await fetch(url);
            const data = await res.json();

            if (data.status === 'exito') {
                animarValor(statPosicion, data.posicion);
                animarValor(statTiempo,   data.tiempo_espera);

                // Si el vehículo ya fue atendido o cancelado, detener el polling
                if (data.estado && data.estado !== 'en espera') {
                    detenerPolling();
                    statusMensaje.innerHTML = `<h3>✅ ¡Turno completado!</h3><br>Tu vehículo <strong>${patenteActiva}</strong> fue <strong>${data.estado}</strong>. ¡Gracias por elegirnos!`;
                    document.querySelector('.status-badge').textContent = data.estado === 'atendido' ? 'Completado' : 'Cancelado';
                    document.querySelector('.status-live-dot').style.background = data.estado === 'atendido' ? 'var(--clr-green)' : 'var(--clr-red)';
                }

            } else if (data.status === 'no_encontrado') {
                // Puede que el admin lo haya eliminado
                detenerPolling();
            }
        } catch (err) {
            // Fallo silencioso en polling — no molestar al usuario
            console.warn('[AutoWash] Error al actualizar estado:', err);
        }
    }

    // ---------------------------------------------------
    // Botón "Soy otro vehículo" → reset
    // ---------------------------------------------------

    btnCancelar.addEventListener('click', () => {
        detenerPolling();
        patenteActiva = null;

        // Reset formulario
        formFila.reset();
        ocultarError();
        setLoading(false);

        panelEstado.hidden   = true;
        panelRegistro.hidden = false;

        document.getElementById('patente').focus();
    });

    // ---------------------------------------------------
    // Forzar mayúsculas en input de patente en tiempo real
    // ---------------------------------------------------

    document.getElementById('patente').addEventListener('input', function () {
        const pos = this.selectionStart;
        this.value = this.value.toUpperCase();
        this.setSelectionRange(pos, pos);
    });

})();
