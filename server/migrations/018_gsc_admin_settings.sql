-- Dashboard-managed Google Search Console client and live URL settings.
-- Client Secret is AES-256-GCM encrypted with a server-only key; never send it to the browser.
-- Does NOT change any existing blogs, site_state, or Google Search Console records.
CREATE TABLE IF NOT EXISTS gsc_settings (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  oauth_client_id VARCHAR(300) NOT NULL,
  encrypted_client_secret VARBINARY(2048) NOT NULL,
  public_origin VARCHAR(255) NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
