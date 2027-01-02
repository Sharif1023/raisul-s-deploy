-- Cache successful PageSpeed reports for current live blog slugs.
-- No existing content tables or published site state are altered.
CREATE TABLE IF NOT EXISTS seo_performance_cache (
  slug VARCHAR(100) CHARACTER SET ascii NOT NULL,
  strategy ENUM('mobile','desktop') NOT NULL,
  payload JSON NOT NULL,
  measured_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (slug,strategy),
  INDEX seo_performance_checked (measured_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
