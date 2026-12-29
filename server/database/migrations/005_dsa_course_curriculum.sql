-- 005: 12-Week Topic-Wise DSA Course Curriculum & User Journey Tracking
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS course_tracks (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NULL,
    slug VARCHAR(120) NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT NULL,
    source_filename VARCHAR(255) NULL,
    total_weeks SMALLINT UNSIGNED NOT NULL DEFAULT 12,
    total_days SMALLINT UNSIGNED NOT NULL DEFAULT 84,
    total_questions SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    prerequisites_json JSON NULL,
    resources_json JSON NULL,
    is_system TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_course_track_slug (slug),
    CONSTRAINT fk_course_tracks_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS course_weeks (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    track_id BIGINT UNSIGNED NOT NULL,
    week_number SMALLINT UNSIGNED NOT NULL,
    title VARCHAR(180) NOT NULL,
    topic_label VARCHAR(120) NOT NULL,
    start_day_number SMALLINT UNSIGNED NOT NULL,
    end_day_number SMALLINT UNSIGNED NOT NULL,
    question_count SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    study_resources_json JSON NULL,
    UNIQUE KEY uq_course_week_num (track_id, week_number),
    CONSTRAINT fk_course_weeks_track FOREIGN KEY (track_id) REFERENCES course_tracks(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS course_days (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    track_id BIGINT UNSIGNED NOT NULL,
    week_id BIGINT UNSIGNED NOT NULL,
    day_number SMALLINT UNSIGNED NOT NULL,
    week_number SMALLINT UNSIGNED NOT NULL,
    day_in_week TINYINT UNSIGNED NOT NULL,
    topic_focus VARCHAR(140) NOT NULL,
    UNIQUE KEY uq_course_day_num (track_id, day_number),
    INDEX idx_course_days_week (week_id, day_in_week),
    CONSTRAINT fk_course_days_track FOREIGN KEY (track_id) REFERENCES course_tracks(id) ON DELETE CASCADE,
    CONSTRAINT fk_course_days_week FOREIGN KEY (week_id) REFERENCES course_weeks(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS course_day_items (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    track_id BIGINT UNSIGNED NOT NULL,
    course_day_id BIGINT UNSIGNED NOT NULL,
    day_number SMALLINT UNSIGNED NOT NULL,
    week_number SMALLINT UNSIGNED NOT NULL,
    slot_order TINYINT UNSIGNED NOT NULL,
    target_tier ENUM('easy', 'moderate', 'hard') NOT NULL,
    original_difficulty VARCHAR(40) NOT NULL,
    normalized_difficulty ENUM('easy', 'moderate', 'hard') NOT NULL,
    title VARCHAR(220) NOT NULL,
    topic_name VARCHAR(120) NOT NULL,
    source_platform VARCHAR(80) NOT NULL,
    external_url VARCHAR(500) NOT NULL,
    importance TINYINT UNSIGNED NOT NULL DEFAULT 3,
    mentor_notes TEXT NULL,
    question_code VARCHAR(60) NOT NULL,
    UNIQUE KEY uq_course_day_slot (course_day_id, slot_order),
    INDEX idx_course_items_day (track_id, day_number),
    CONSTRAINT fk_course_items_track FOREIGN KEY (track_id) REFERENCES course_tracks(id) ON DELETE CASCADE,
    CONSTRAINT fk_course_items_day FOREIGN KEY (course_day_id) REFERENCES course_days(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_course_enrollments (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    track_id BIGINT UNSIGNED NOT NULL,
    started_date DATE NOT NULL,
    status ENUM('active', 'paused', 'completed') NOT NULL DEFAULT 'active',
    last_viewed_day SMALLINT UNSIGNED NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_enrollment_user_track (user_id, track_id),
    CONSTRAINT fk_enrollment_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_enrollment_track FOREIGN KEY (track_id) REFERENCES course_tracks(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE questions ADD COLUMN IF NOT EXISTS course_item_id BIGINT UNSIGNED NULL AFTER topic_id;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS importance TINYINT UNSIGNED NULL AFTER subtopic;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS course_day_number SMALLINT UNSIGNED NULL AFTER scheduled_date;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS course_week_number SMALLINT UNSIGNED NULL AFTER course_day_number;

SET FOREIGN_KEY_CHECKS = 1;

