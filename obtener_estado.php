<?php
/**
 * obtener_estado.php
 * Devuelve el estado actual de un vehículo en la fila.
 * Recibe: GET ?patente=ABC123
 * Responde siempre en JSON.
 */

header('Content-Type: application/json; charset=utf-8');

// Solo acepta GET
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    echo json_encode(['status' => 'error', 'mensaje' => 'Método no permitido.']);
    exit;
}

// --- Configuración de base de datos ---
define('DB_HOST',    'localhost');
define('DB_NAME',    'lavadero');
define('DB_USER',    'root');
define('DB_PASS',    '');
define('DB_CHARSET', 'utf8mb4');

// --- Sanitización ---
$patente = isset($_GET['patente']) ? strtoupper(trim($_GET['patente'])) : '';

if (empty($patente)) {
    echo json_encode(['status' => 'error', 'mensaje' => 'Patente no especificada.']);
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

try {

    // Buscar el registro más reciente de esta patente (cualquier estado)
    $stmtRegistro = $pdo->prepare(
        "SELECT f.id, f.patente, f.estado, f.hora_entrada, s.tiempo_estimado_minutos, s.nombre AS servicio_nombre
         FROM fila_espera f
         INNER JOIN servicios s ON s.id = f.servicio_id
         WHERE f.patente = :patente
         ORDER BY f.hora_entrada DESC
         LIMIT 1"
    );
    $stmtRegistro->execute([':patente' => $patente]);
    $registro = $stmtRegistro->fetch();

    // Patente no encontrada en ningún registro
    if (!$registro) {
        echo json_encode(['status' => 'no_encontrado', 'mensaje' => 'No se encontró la patente en el sistema.']);
        exit;
    }

    // Si ya fue atendido o cancelado, devolver ese estado sin calcular posición
    if ($registro['estado'] !== 'en espera') {
        echo json_encode([
            'status'       => 'exito',
            'posicion'     => 0,
            'tiempo_espera' => 0,
            'estado'       => $registro['estado'],
            'mensaje'      => "Tu vehículo {$patente} fue <strong>{$registro['estado']}</strong>.",
        ]);
        exit;
    }

    // CALCULAR POSICIÓN ACTUAL:
    // Cuántos vehículos en espera entraron ANTES que este (más los que entraron al mismo tiempo con id menor)
    $stmtPosicion = $pdo->prepare(
        "SELECT COUNT(*) 
         FROM fila_espera 
         WHERE estado = 'en espera' 
           AND (hora_entrada < :hora OR (hora_entrada = :hora2 AND id <= :id))"
    );
    $stmtPosicion->execute([
        ':hora'  => $registro['hora_entrada'],
        ':hora2' => $registro['hora_entrada'],
        ':id'    => $registro['id'],
    ]);
    $posicion = (int) $stmtPosicion->fetchColumn();

    // CALCULAR TIEMPO DE ESPERA RESTANTE:
    // Suma de los tiempos de los vehículos que están DELANTE de este en la cola
    $stmtTiempoRestante = $pdo->prepare(
        "SELECT COALESCE(SUM(s.tiempo_estimado_minutos), 0)
         FROM fila_espera f
         INNER JOIN servicios s ON s.id = f.servicio_id
         WHERE f.estado = 'en espera'
           AND (f.hora_entrada < :hora OR (f.hora_entrada = :hora2 AND f.id < :id))"
    );
    $stmtTiempoRestante->execute([
        ':hora'  => $registro['hora_entrada'],
        ':hora2' => $registro['hora_entrada'],
        ':id'    => $registro['id'],
    ]);
    $tiempoRestante = (int) $stmtTiempoRestante->fetchColumn();

    // El tiempo total para el cliente incluye el de su propio servicio
    $tiempoTotal = $tiempoRestante + $registro['tiempo_estimado_minutos'];

    // Mensaje dinámico según posición
    if ($posicion === 1) {
        $mensajeExtra = '🔔 <strong>¡Sos el siguiente!</strong> Acercate al lavadero.';
    } elseif ($posicion === 2) {
        $mensajeExtra = 'Falta poco — hay solo 1 vehículo antes que vos.';
    } else {
        $mensajeExtra = "Hay " . ($posicion - 1) . " vehículos delante de vos. Relajate, te avisamos.";
    }

    echo json_encode([
        'status'       => 'exito',
        'posicion'     => $posicion,
        'tiempo_espera' => $tiempoTotal,
        'estado'       => $registro['estado'],
        'mensaje'      => "<strong>{$patente}</strong> · {$registro['servicio_nombre']}<br><br>{$mensajeExtra}",
    ]);

} catch (\PDOException $e) {
    error_log('[AutoWash] PDOException en obtener_estado.php: ' . $e->getMessage());
    echo json_encode(['status' => 'error', 'mensaje' => 'Error interno del servidor.']);
}
