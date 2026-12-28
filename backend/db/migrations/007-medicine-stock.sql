-- Resume safely if MySQL applied the ALTER before the migration was recorded.
SET @medicine_stock_migration = IF(EXISTS(
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'medicines' AND column_name = 'stock_quantity'
), 'SELECT 1', 'ALTER TABLE medicines ADD stock_quantity INT UNSIGNED NOT NULL DEFAULT 0');
PREPARE medicine_stock_migration FROM @medicine_stock_migration;
EXECUTE medicine_stock_migration;
DEALLOCATE PREPARE medicine_stock_migration;
