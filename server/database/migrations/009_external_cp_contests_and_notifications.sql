-- 009: External CP Contests feed (LeetCode, CodeChef, Codeforces, AtCoder) & notification reminders

CREATE TABLE IF NOT EXISTS external_cp_contests (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    platform ENUM('leetcode', 'codechef', 'codeforces', 'atcoder') NOT NULL,
    external_id VARCHAR(160) NOT NULL,
    title VARCHAR(255) NOT NULL,
    contest_url VARCHAR(500) NOT NULL,
    starts_at DATETIME NOT NULL,
    duration_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 120,
    status ENUM('upcoming', 'running', 'ended') NOT NULL DEFAULT 'upcoming',
    last_fetched_at DATETIME NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_ext_contest_platform_id (platform, external_id),
    INDEX idx_ext_contests_starts (starts_at, platform)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE notifications ADD COLUMN IF NOT EXISTS link_url VARCHAR(500) NULL AFTER body;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS dedupe_key VARCHAR(180) NULL AFTER type;
ALTER TABLE notifications ADD UNIQUE INDEX uq_notif_user_dedupe (user_id, dedupe_key);
