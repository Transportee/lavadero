/* ===========================================================
   APP.JS - Sistema de Fila Virtual de Espera (AquaExpress)
   Caso 13.3 - Lavadero de Vehículos
   Toda la "base de datos" se simula con localStorage.
   =========================================================== */

// -----------------------------------------------------------
// 1. CLAVES DE LOCALSTORAGE Y DATOS INICIALES
// -----------------------------------------------------------
const KEY_SERVICIOS = "lavadero_servicios";
const KEY_FILA = "lavadero_fila";

// Servicios precargados (solo se usan si no existen todavía)
const SERVICIOS_INICIALES = [
  { id: 1, nombre: "Lavado Simple",               tiempo: 20, activo: true },
  { id: 2, nombre: "Lavado Completo + Encerado",  tiempo: 40, activo: true },
  { id: 3, nombre: "Limpieza de Interior",        tiempo: 30, activo: true },
  { id: 4, nombre: "Lavado Premium + Motor",       tiempo: 60, activo: true },
];

/**
 * Inicializa el localStorage con datos de ejemplo si todavía no existen.
 * Esto simula la creación de las tablas "Servicios" y "FilaEspera".
 */
function inicializarDatos() {
  if (!localStorage.getItem(KEY_SERVICIOS)) {
    localStorage.setItem(KEY_SERVICIOS, JSON.stringify(SERVICIOS_INICIALES));
  }
  if (!localStorage.getItem(KEY_FILA)) {
    localStorage.setItem(KEY_FILA, JSON.stringify([]));
  }
}

// -----------------------------------------------------------
// 2. FUNCIONES "DE BASE DE DATOS" (leer / escribir localStorage)
// -----------------------------------------------------------
function obtenerServicios() {
  return JSON.parse(localStorage.getItem(KEY_SERVICIOS)) || [];
}

function guardarServicios(servicios) {
  localStorage.setItem(KEY_SERVICIOS, JSON.stringify(servicios));
}

function obtenerFila() {
  return JSON.parse(localStorage.getItem(KEY_FILA)) || [];
}

function guardarFila(fila) {
  localStorage.setItem(KEY_FILA, JSON.stringify(fila));
}

// -----------------------------------------------------------
// 3. RENDERIZADO DEL SELECT DE SERVICIOS (solo activos)
// -----------------------------------------------------------
function renderSelectServicios() {
  const select = document.getElementById("servicio");
  const servicios = obtenerServicios();
  const activos = servicios.filter((s) => s.activo);

  // Limpiamos dejando solo la opción por defecto
  select.innerHTML = '<option value="">Seleccioná un servicio...</option>';

  activos.forEach((s) => {
    const option = document.createElement("option");
    option.value = s.id;
    option.textContent = `${s.nombre} (${s.tiempo} min)`;
    select.appendChild(option);
  });
}

// -----------------------------------------------------------
// 4. RENDERIZADO DE LA FILA DE ESPERA (pantalla pública)
// -----------------------------------------------------------
function renderFila() {
  const contenedor = document.getElementById("contenedor-fila");
  const mensajeVacio = document.getElementById("fila-vacia");

  const fila = obtenerFila().filter((v) => v.estado === "en espera");

  contenedor.innerHTML = "";

  if (fila.length === 0) {
    mensajeVacio.classList.remove("hidden");
  } else {
    mensajeVacio.classList.add("hidden");

    fila.forEach((vehiculo, index) => {
      const esPrimero = index === 0;
      const tarjeta = document.createElement("div");
      tarjeta.className = `tarjeta-fila ${esPrimero ? "primero" : ""}`;

      tarjeta.innerHTML = `
        <div class="posicion">${index + 1}</div>
        <p class="patente-grande">${vehiculo.patente}</p>
        <p class="detalle">🧽 ${vehiculo.servicioNombre} (${vehiculo.servicioTiempo} min)</p>
        <p class="detalle">🕐 Ingresó: ${vehiculo.horaEntrada}</p>
        <span class="badge-tiempo">⏳ Espera estimada: ${vehiculo.tiempoEsperaCalculado} min</span>
      `;

      contenedor.appendChild(tarjeta);
    });
  }

  // Actualizamos la hora de última actualización (feedback visual)
  const ahora = new Date().toLocaleTimeString("es-AR");
  document.getElementById("ultima-actualizacion").textContent =
    `Actualizado a las ${ahora}`;
}

// -----------------------------------------------------------
// 5. RENDERIZADO DEL PANEL DE OPERADOR
// -----------------------------------------------------------
function renderListaServicios() {
  const contenedor = document.getElementById("lista-servicios");
  const servicios = obtenerServicios();

  contenedor.innerHTML = "";
  servicios.forEach((s) => {
    const item = document.createElement("div");
    item.className = "servicio-item";
    item.innerHTML = `
      <span>${s.nombre} <span class="text-gray-400">(${s.tiempo} min)</span></span>
      <span class="estado-pill ${s.activo ? "activo" : "inactivo"}">
        ${s.activo ? "Activo" : "Inactivo"}
      </span>
    `;
    contenedor.appendChild(item);
  });
}

function renderHistorialAtendidos() {
  const contenedor = document.getElementById("lista-atendidos");
  const atendidos = obtenerFila()
    .filter((v) => v.estado === "atendido")
    .reverse(); // los más recientes primero

  contenedor.innerHTML = "";

  if (atendidos.length === 0) {
    contenedor.innerHTML = `<p class="text-gray-400 text-sm italic">Todavía no se atendió a ningún vehículo.</p>`;
    return;
  }

  atendidos.forEach((v) => {
    const item = document.createElement("div");
    item.className = "atendido-item";
    item.innerHTML = `
      <span>✅ <strong>${v.patente}</strong> - ${v.servicioNombre}</span>
      <span class="text-gray-400">${v.horaEntrada}</span>
    `;
    contenedor.appendChild(item);
  });
}

/**
 * Refresca TODA la interfaz (fila pública + panel operador).
 */
function renderTodo() {
  renderFila();
  renderListaServicios();
  renderHistorialAtendidos();
}

// -----------------------------------------------------------
// 6. LÓGICA PRINCIPAL: AGREGAR VEHÍCULO A LA FILA
// -----------------------------------------------------------
document.getElementById("form-fila").addEventListener("submit", function (e) {
  e.preventDefault();

  const inputPatente = document.getElementById("patente");
  const selectServicio = document.getElementById("servicio");

  const patente = inputPatente.value.trim().toUpperCase();
  const servicioId = parseInt(selectServicio.value);

  // --- Validación básica de campos vacíos ---
  if (!patente || !servicioId) {
    Swal.fire({
      icon: "warning",
      title: "Faltan datos",
      text: "Por favor completá la patente y seleccioná un servicio.",
      confirmButtonColor: "#2563eb",
    });
    return;
  }

  // --- VALIDACIÓN 1: el servicio debe existir y estar ACTIVO ---
  const servicios = obtenerServicios();
  const servicioSeleccionado = servicios.find((s) => s.id === servicioId);

  if (!servicioSeleccionado || !servicioSeleccionado.activo) {
    Swal.fire({
      icon: "error",
      title: "Servicio no disponible",
      text: "El servicio seleccionado no existe o está desactivado en este momento.",
      confirmButtonColor: "#dc2626",
    });
    return;
  }

  // --- VALIDACIÓN 2: la patente no puede estar ya "en espera" ---
  const fila = obtenerFila();
  const yaEnFila = fila.some(
    (v) => v.patente === patente && v.estado === "en espera"
  );

  if (yaEnFila) {
    Swal.fire({
      icon: "error",
      title: "Vehículo ya en cola",
      text: `La patente ${patente} ya se encuentra esperando en la fila.`,
      confirmButtonColor: "#dc2626",
    });
    return;
  }

  // --- PROCESAMIENTO: calcular tiempo de espera acumulado ---
  // Solo se cuentan los vehículos que están "en espera" (los que están adelante).
  const enEspera = fila.filter((v) => v.estado === "en espera");
  const tiempoAcumulado = enEspera.reduce(
    (total, v) => total + v.servicioTiempo,
    0
  );

  const ahora = new Date();
  const horaEntrada = ahora.toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  // --- Construimos el nuevo registro de la fila ---
  const nuevoRegistro = {
    id: Date.now(), // id autoincremental simulado con timestamp
    patente: patente,
    servicioId: servicioSeleccionado.id,
    servicioNombre: servicioSeleccionado.nombre,
    servicioTiempo: servicioSeleccionado.tiempo,
    horaEntrada: horaEntrada,
    tiempoEsperaCalculado: tiempoAcumulado, // tiempo acumulado de los que están adelante
    estado: "en espera",
  };

  // --- PERSISTENCIA: guardamos en localStorage ---
  fila.push(nuevoRegistro);
  guardarFila(fila);

  // --- Refrescamos la interfaz ---
  renderTodo();

  // --- Posición del nuevo vehículo (para el mensaje de éxito) ---
  const posicion = enEspera.length + 1;

  // --- FEEDBACK: SweetAlert2 de éxito ---
  Swal.fire({
    icon: "success",
    title: "¡Registrado! 🎉",
    html: `Tu posición es la <strong>${posicion}</strong><br>
           Tu tiempo estimado de espera es de <strong>${tiempoAcumulado} minutos</strong>.`,
    confirmButtonColor: "#16a34a",
  });

  // Limpiamos el formulario
  inputPatente.value = "";
  selectServicio.value = "";
});

// Forzar mayúsculas mientras el usuario escribe la patente
document.getElementById("patente").addEventListener("input", function () {
  this.value = this.value.toUpperCase();
});

// -----------------------------------------------------------
// 7. PANEL DEL OPERADOR: ATENDER SIGUIENTE
// -----------------------------------------------------------
document.getElementById("btn-atender").addEventListener("click", function () {
  const fila = obtenerFila();
  const enEspera = fila.filter((v) => v.estado === "en espera");

  if (enEspera.length === 0) {
    Swal.fire({
      icon: "info",
      title: "Sin vehículos en espera",
      text: "No hay ningún vehículo en la fila para atender.",
      confirmButtonColor: "#2563eb",
    });
    return;
  }

  // El primero de la fila (el más antiguo en espera)
  const primero = enEspera[0];

  // Buscamos su índice real dentro del array completo y cambiamos su estado
  const index = fila.findIndex((v) => v.id === primero.id);
  fila[index].estado = "atendido";

  guardarFila(fila);
  renderTodo();

  Swal.fire({
    icon: "success",
    title: "Vehículo atendido ✅",
    text: `Se atendió a la patente ${primero.patente} (${primero.servicioNombre}).`,
    confirmButtonColor: "#16a34a",
    timer: 2500,
    timerProgressBar: true,
  });
});

// -----------------------------------------------------------
// 8. PANEL DEL OPERADOR: REINICIAR FILA (borrar todo)
// -----------------------------------------------------------
document.getElementById("btn-reset").addEventListener("click", function () {
  Swal.fire({
    icon: "warning",
    title: "¿Reiniciar toda la fila?",
    text: "Esto borrará todos los registros de espera e historial. No afecta los servicios.",
    showCancelButton: true,
    confirmButtonText: "Sí, borrar todo",
    cancelButtonText: "Cancelar",
    confirmButtonColor: "#dc2626",
    cancelButtonColor: "#64748b",
  }).then((resultado) => {
    if (resultado.isConfirmed) {
      guardarFila([]);
      renderTodo();
      Swal.fire({
        icon: "success",
        title: "Fila reiniciada",
        confirmButtonColor: "#16a34a",
        timer: 1800,
        timerProgressBar: true,
      });
    }
  });
});

// -----------------------------------------------------------
// 9. MOSTRAR / OCULTAR PANEL DEL OPERADOR
// -----------------------------------------------------------
document.getElementById("toggle-panel").addEventListener("click", function () {
  const panel = document.getElementById("panel-operador");
  const icono = document.getElementById("toggle-icon");

  panel.classList.toggle("hidden");
  icono.style.transform = panel.classList.contains("hidden")
    ? "rotate(0deg)"
    : "rotate(180deg)";
});

// -----------------------------------------------------------
// 10. ACTUALIZACIÓN AUTOMÁTICA CADA 10 SEGUNDOS
// -----------------------------------------------------------
setInterval(() => {
  renderTodo();
}, 10000);

// -----------------------------------------------------------
// 11. INICIALIZACIÓN AL CARGAR LA PÁGINA
// -----------------------------------------------------------
document.addEventListener("DOMContentLoaded", function () {
  inicializarDatos();
  renderSelectServicios();
  renderTodo();
});
