-- 008: Password change history log with exact HH:MM:SS timestamps
CREATE TABLE IF NOT EXISTS password_change_history (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NOT NULL,
    method VARCHAR(32) NOT NULL DEFAULT 'settings_otp',
    ip_address VARCHAR(45) NULL,
    user_agent VARCHAR(255) NULL,
    changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_pch_user_changed (user_id, changed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

