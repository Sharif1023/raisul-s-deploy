-- Google Search Console read-only connection and locally cached analytics.
-- Separate from site_state; no blog content, drafts, or live-site data changes.
CREATE TABLE IF NOT EXISTS gsc_connection (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  encrypted_refresh_token VARBINARY(2048) NOT NULL,
  selected_property VARCHAR(512) NOT NULL DEFAULT '',
  connected_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_error VARCHAR(700) NOT NULL DEFAULT ''
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS gsc_oauth_state (
  state_hash BINARY(32) NOT NULL PRIMARY KEY,
  encrypted_verifier VARBINARY(512) NOT NULL,
  admin_user_id INT UNSIGNED NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS gsc_report_cache (
  cache_key VARCHAR(190) CHARACTER SET ascii NOT NULL PRIMARY KEY,
  payload JSON NOT NULL,
  fetched_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
