-- Resume safely if MySQL applied the ALTER before the migration was recorded.
SET @medicine_stock_editor_migration = IF(EXISTS(
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'medicine_stock_changes' AND column_name = 'changed_by_user_id'
), 'SELECT 1', '
  ALTER TABLE medicine_stock_changes
    ADD changed_by_user_id INT UNSIGNED NULL,
    ADD KEY idx_medicine_stock_changes_editor (changed_by_user_id),
    ADD CONSTRAINT fk_medicine_stock_changes_editor FOREIGN KEY (changed_by_user_id) REFERENCES auth_users (id) ON DELETE SET NULL
');
PREPARE medicine_stock_editor_migration FROM @medicine_stock_editor_migration;
EXECUTE medicine_stock_editor_migration;
DEALLOCATE PREPARE medicine_stock_editor_migration;
