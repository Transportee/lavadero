-- =============================================
-- Sistema de Fila Virtual - Lavadero de Vehículos
-- =============================================

CREATE DATABASE IF NOT EXISTS lavadero CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE lavadero;

-- Tabla de servicios disponibles
CREATE TABLE IF NOT EXISTS servicios (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nombre VARCHAR(100) NOT NULL,
    tiempo_estimado_minutos INT NOT NULL,
    estado_activo TINYINT(1) NOT NULL DEFAULT 1
);

-- Tabla de fila de espera
CREATE TABLE IF NOT EXISTS fila_espera (
    id INT PRIMARY KEY AUTO_INCREMENT,
    patente VARCHAR(20) NOT NULL,
    servicio_id INT NOT NULL,
    hora_entrada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    tiempo_espera_calculado INT NOT NULL DEFAULT 0,
    estado ENUM('en espera', 'atendido', 'cancelado') NOT NULL DEFAULT 'en espera',
    CONSTRAINT fk_servicio FOREIGN KEY (servicio_id) REFERENCES servicios(id) ON UPDATE CASCADE
);

-- Datos de ejemplo
INSERT INTO servicios (nombre, tiempo_estimado_minutos, estado_activo) VALUES
('Lavado Simple', 20, 1),
('Lavado Completo', 40, 1),
('Encerado e Interior', 60, 1),
('Lavado de Motor', 30, 1);
