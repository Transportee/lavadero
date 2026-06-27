<?php
/**
 * agregar_fila.php
 * Registra un vehículo en la fila de espera del lavadero.
 * Responde siempre en JSON.
 */

header('Content-Type: application/json; charset=utf-8');

// Solo acepta POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    echo json_encode(['status' => 'error', 'mensaje' => 'Método no permitido.']);
    exit;
}

// --- Configuración de base de datos ---
define('DB_HOST',    'localhost');
define('DB_NAME',    'lavadero');
define('DB_USER',    'root');
define('DB_PASS',    '');
define('DB_CHARSET', 'utf8mb4');

// --- Sanitización de entrada ---
$patente    = isset($_POST['patente'])    ? strtoupper(trim($_POST['patente']))     : '';
$servicio_id = isset($_POST['servicio_id']) ? intval($_POST['servicio_id'])           : 0;

// Validación básica de presencia
if (empty($patente) || $servicio_id <= 0) {
    echo json_encode(['status' => 'error', 'mensaje' => 'Datos incompletos. Completá todos los campos.']);
    exit;
}

// Validación de formato de patente (acepta formatos argentinos: ABC123, AB123CD, etc.)
if (!preg_match('/^[A-Z0-9\s\-]{4,10}$/i', $patente)) {
    echo json_encode(['status' => 'error', 'mensaje' => 'El formato de la patente no es válido.']);
    exit;
}

// --- Conexión PDO ---
$dsn = "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=" . DB_CHARSET;

$opciones = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES   => false,
];

try {
    $pdo = new PDO($dsn, DB_USER, DB_PASS, $opciones);
} catch (\PDOException $e) {
    echo json_encode(['status' => 'error', 'mensaje' => 'No se pudo conectar a la base de datos.']);
    exit;
}

// --- Lógica principal ---
try {

    // VALIDACIÓN 1: Verificar que el servicio exista y esté activo
    $stmtServicio = $pdo->prepare(
        "SELECT id, nombre, tiempo_estimado_minutos 
         FROM servicios 
         WHERE id = :id AND estado_activo = 1"
    );
    $stmtServicio->execute([':id' => $servicio_id]);
    $servicio = $stmtServicio->fetch();

    if (!$servicio) {
        echo json_encode(['status' => 'error', 'mensaje' => 'El servicio seleccionado no existe o no está disponible.']);
        exit;
    }

    // VALIDACIÓN 2: Verificar que la patente NO esté ya en la fila con estado 'en espera'
    $stmtDuplicado = $pdo->prepare(
        "SELECT id FROM fila_espera 
         WHERE patente = :patente AND estado = 'en espera'"
    );
    $stmtDuplicado->execute([':patente' => $patente]);

    if ($stmtDuplicado->fetch()) {
        echo json_encode([
            'status'  => 'error',
            'mensaje' => "La patente <strong>{$patente}</strong> ya está registrada en la fila. Esperá tu turno."
        ]);
        exit;
    }

    // CÁLCULO DE TIEMPO DE ESPERA:
    // Suma los tiempos de los servicios de todos los vehículos actualmente 'en espera'
    $stmtTiempo = $pdo->query(
        "SELECT COALESCE(SUM(s.tiempo_estimado_minutos), 0) AS total_minutos
         FROM fila_espera f
         INNER JOIN servicios s ON s.id = f.servicio_id
         WHERE f.estado = 'en espera'"
    );
    $tiempoEspera = (int) $stmtTiempo->fetchColumn();

    // INSERCIÓN del nuevo registro
    $stmtInsert = $pdo->prepare(
        "INSERT INTO fila_espera (patente, servicio_id, tiempo_espera_calculado, estado)
         VALUES (:patente, :servicio_id, :tiempo_espera, 'en espera')"
    );
    $stmtInsert->execute([
        ':patente'      => $patente,
        ':servicio_id'  => $servicio_id,
        ':tiempo_espera' => $tiempoEspera,
    ]);

    // CALCULAR POSICIÓN: cantidad de vehículos 'en espera' (incluye el recién insertado)
    $stmtPos = $pdo->query(
        "SELECT COUNT(*) FROM fila_espera WHERE estado = 'en espera'"
    );
    $posicion = (int) $stmtPos->fetchColumn();

    // RESPUESTA EXITOSA
    echo json_encode([
        'status'       => 'exito',
        'posicion'     => $posicion,
        'tiempo_espera' => $tiempoEspera + $servicio['tiempo_estimado_minutos'],
        'mensaje'      => "<h3>¡Estás en la fila!</h3><br>Tu vehículo <strong>{$patente}</strong> fue registrado correctamente para un <strong>{$servicio['nombre']}</strong>.",
    ]);

} catch (\PDOException $e) {
    // No exponer detalles del error en producción
    error_log('[AutoWash] PDOException en agregar_fila.php: ' . $e->getMessage());
    echo json_encode(['status' => 'error', 'mensaje' => 'Error interno del servidor. Intentá de nuevo en unos instantes.']);
}
