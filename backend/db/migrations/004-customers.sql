CREATE TABLE IF NOT EXISTS auth_customers (
  user_id INT UNSIGNED NOT NULL PRIMARY KEY,
  CONSTRAINT fk_auth_customers_user FOREIGN KEY (user_id) REFERENCES auth_users (id) ON DELETE CASCADE
) ENGINE = InnoDB;
