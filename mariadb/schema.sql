-- Local MariaDB storage; application users need DML privileges only.
CREATE TABLE IF NOT EXISTS monitor_kv (
  `key` VARCHAR(768) CHARACTER SET utf8mb4 COLLATE utf8mb4_nopad_bin NOT NULL PRIMARY KEY,
  `value` JSON NOT NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3))
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS monitor_deleted_projects (
  slug VARCHAR(60) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  project_key VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_nopad_bin NOT NULL,
  PRIMARY KEY (slug, project_key)
) ENGINE=InnoDB;

-- A row lock serializes deletion and mutations of the same project, even across Node processes.
CREATE TABLE IF NOT EXISTS monitor_project_locks (
  slug VARCHAR(60) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY
) ENGINE=InnoDB;
