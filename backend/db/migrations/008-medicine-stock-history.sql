CREATE TABLE IF NOT EXISTS medicine_stock_changes (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  medicine_id INT UNSIGNED NOT NULL,
  previous_quantity INT UNSIGNED NOT NULL,
  new_quantity INT UNSIGNED NOT NULL,
  changed_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  KEY idx_medicine_stock_changes_medicine (medicine_id, id),
  CONSTRAINT fk_medicine_stock_changes_medicine FOREIGN KEY (medicine_id) REFERENCES medicines (id) ON DELETE CASCADE,
  CONSTRAINT ck_medicine_stock_changes_quantity CHECK (previous_quantity <> new_quantity)
) ENGINE = InnoDB DEFAULT CHARACTER SET = utf8mb4;
