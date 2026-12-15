CREATE TABLE IF NOT EXISTS appointment_calendar_lock (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  CONSTRAINT ck_appointment_calendar_singleton CHECK (id = 1)
) ENGINE = InnoDB;

INSERT INTO appointment_calendar_lock (id) VALUES (1)
  ON DUPLICATE KEY UPDATE id = 1;

CREATE TABLE IF NOT EXISTS appointments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  customer_name VARCHAR(120) NOT NULL,
  customer_email VARCHAR(254) NULL,
  customer_phone VARCHAR(32) NULL,
  reason VARCHAR(500) NOT NULL,
  starts_at DATETIME(3) NOT NULL,
  ends_at DATETIME(3) NOT NULL,
  status ENUM('scheduled', 'completed', 'cancelled') NOT NULL DEFAULT 'scheduled',
  creation_key VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NULL,
  creation_hash BINARY(32) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  updated_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  UNIQUE KEY uq_appointments_creation_key (creation_key),
  KEY idx_appointments_start (starts_at, id),
  KEY idx_appointments_status_start (status, starts_at, id, ends_at),
  CONSTRAINT ck_appointments_contact CHECK (customer_email IS NOT NULL OR customer_phone IS NOT NULL),
  CONSTRAINT ck_appointments_duration CHECK (ends_at > starts_at AND ends_at <= starts_at + INTERVAL 1 DAY),
  CONSTRAINT ck_appointments_creation_key CHECK ((creation_key IS NULL) = (creation_hash IS NULL))
) ENGINE = InnoDB DEFAULT CHARACTER SET = utf8mb4;
