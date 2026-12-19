CREATE TABLE IF NOT EXISTS organizations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL
) ENGINE = InnoDB DEFAULT CHARACTER SET = utf8mb4;

INSERT INTO organizations (id, name) VALUES (1, 'Existing workspace')
  ON DUPLICATE KEY UPDATE id = 1;

-- Each ALTER is atomic in MySQL. Check its new column so an interrupted
-- migration can resume after MySQL commits the ALTER.
SET @organization_migration = IF(EXISTS(
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'auth_users' AND column_name = 'organization_id'
), 'SELECT 1', '
  ALTER TABLE auth_users
    MODIFY email VARCHAR(254) COLLATE utf8mb4_0900_bin NULL,
    ADD username VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NULL,
    ADD organization_id INT UNSIGNED NULL DEFAULT 1,
    ADD UNIQUE KEY uq_auth_users_username (username),
    ADD KEY idx_auth_users_organization (organization_id, id),
    ADD CONSTRAINT fk_auth_users_organization FOREIGN KEY (organization_id) REFERENCES organizations (id),
    ADD CONSTRAINT ck_auth_users_identity CHECK (
      (username IS NULL AND email IS NOT NULL AND organization_id IS NOT NULL)
      OR (username IS NOT NULL AND username = ''afaqahmadnaeem'' AND email IS NULL AND organization_id IS NULL)
    )
');
PREPARE organization_migration FROM @organization_migration;
EXECUTE organization_migration;
DEALLOCATE PREPARE organization_migration;

SET @organization_migration = IF(EXISTS(
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'appointments' AND column_name = 'organization_id'
), 'SELECT 1', '
  ALTER TABLE appointments
    ADD organization_id INT UNSIGNED NOT NULL DEFAULT 1,
    DROP INDEX uq_appointments_creation_key,
    DROP INDEX idx_appointments_start,
    DROP INDEX idx_appointments_status_start,
    ADD UNIQUE KEY uq_appointments_org_creation_key (organization_id, creation_key),
    ADD KEY idx_appointments_org_start (organization_id, starts_at, id),
    ADD KEY idx_appointments_org_status_start (organization_id, status, starts_at, id, ends_at),
    ADD CONSTRAINT fk_appointments_organization FOREIGN KEY (organization_id) REFERENCES organizations (id)
');
PREPARE organization_migration FROM @organization_migration;
EXECUTE organization_migration;
DEALLOCATE PREPARE organization_migration;
