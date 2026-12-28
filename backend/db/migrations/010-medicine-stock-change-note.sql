-- Resume safely if MySQL applied the ALTER before the migration was recorded.
SET @medicine_stock_note_migration = IF(EXISTS(
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'medicine_stock_changes' AND column_name = 'note'
), 'SELECT 1', 'ALTER TABLE medicine_stock_changes ADD note VARCHAR(240) NULL');
PREPARE medicine_stock_note_migration FROM @medicine_stock_note_migration;
EXECUTE medicine_stock_note_migration;
DEALLOCATE PREPARE medicine_stock_note_migration;
