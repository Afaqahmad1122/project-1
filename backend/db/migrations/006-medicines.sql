CREATE TABLE IF NOT EXISTS medicines (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  organization_id INT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  strength VARCHAR(60) NOT NULL DEFAULT '',
  dosage_form VARCHAR(60) NOT NULL DEFAULT '',
  UNIQUE KEY uq_medicines_org_details (organization_id, name, strength, dosage_form),
  KEY idx_medicines_organization (organization_id, id),
  CONSTRAINT fk_medicines_organization FOREIGN KEY (organization_id) REFERENCES organizations (id)
) ENGINE = InnoDB DEFAULT CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_as_ci;
