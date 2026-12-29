-- 004: Extensible, future-ready user/profile schema & stateless OTP security tables
-- Note: Removes persisted OTP storage (`otp_verifications`) in favor of stateless HMAC challenge tokens + rate limiting.

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS otp_verifications;

ALTER TABLE users ADD COLUMN IF NOT EXISTS first_name VARCHAR(60) NULL AFTER id;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_name VARCHAR(60) NULL AFTER first_name;
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_country_code VARCHAR(10) NULL AFTER email;
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_number VARCHAR(25) NULL AFTER phone_country_code;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_scheme_version TINYINT UNSIGNED NOT NULL DEFAULT 2 AFTER password_hash;
ALTER TABLE users MODIFY COLUMN password_hash TEXT NOT NULL;
ALTER TABLE users MODIFY COLUMN security_answer_hash TEXT NULL;

ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS github_url VARCHAR(255) NULL AFTER target_companies;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS linkedin_url VARCHAR(255) NULL AFTER github_url;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS coding_handles_json JSON NULL AFTER linkedin_url;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS custom_attributes_json JSON NULL AFTER coding_handles_json;

CREATE TABLE IF NOT EXISTS rate_limits (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    scope VARCHAR(60) NOT NULL,
    subject_hash CHAR(64) NOT NULL,
    attempts INT UNSIGNED NOT NULL DEFAULT 0,
    window_started_at DATETIME NOT NULL,
    blocked_until DATETIME NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_rate_limits_scope_subject (scope, subject_hash),
    INDEX idx_rate_limits_blocked (blocked_until)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS security_audit_logs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NULL,
    event_type VARCHAR(64) NOT NULL,
    ip_address VARCHAR(45) NOT NULL,
    user_agent VARCHAR(255) NULL,
    details_json JSON NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_audit_user_event (user_id, event_type, created_at),
    CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

