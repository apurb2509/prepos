-- 007: One-time username change lock + trusted quick-login remember tokens
ALTER TABLE users ADD COLUMN IF NOT EXISTS username_change_count INT UNSIGNED NOT NULL DEFAULT 0 AFTER username;
ALTER TABLE users ADD COLUMN IF NOT EXISTS username_changed_at DATETIME NULL AFTER username_change_count;

CREATE TABLE IF NOT EXISTS remembered_logins (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at DATETIME NOT NULL,
    revoked_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_remembered_token_hash (token_hash),
    KEY idx_remembered_user (user_id, revoked_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

