-- Preserve the original JSON before upgrading Previous Work collections.
-- The matching transactional data migration is server/previous-work-migration.ts.
CREATE TABLE IF NOT EXISTS site_content_migration_backups (
  migration_version INT UNSIGNED NOT NULL,
  entity_kind VARCHAR(16) CHARACTER SET ascii NOT NULL,
  entity_id INT UNSIGNED NOT NULL,
  source_version INT UNSIGNED NOT NULL,
  snapshot JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (migration_version, entity_kind, entity_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
