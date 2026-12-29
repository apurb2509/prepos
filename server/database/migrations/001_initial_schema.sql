-- PrepOS Complete Relational Schema (MySQL 8+ / MariaDB 10.6+)
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS migrations (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    migration VARCHAR(255) NOT NULL UNIQUE,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 1. Identity, Profiles, Settings & Security
CREATE TABLE IF NOT EXISTS users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    username VARCHAR(60) NOT NULL UNIQUE,
    email VARCHAR(190) NOT NULL UNIQUE,
    phone VARCHAR(30) NULL,
    password_hash VARCHAR(255) NOT NULL,
    email_verified_at DATETIME NULL,
    phone_verified_at DATETIME NULL,
    status ENUM('active', 'locked', 'suspended') NOT NULL DEFAULT 'active',
    locked_until DATETIME NULL,
    last_login_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_users_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_profiles (
    user_id BIGINT UNSIGNED PRIMARY KEY,
    avatar_url VARCHAR(255) NULL,
    bio TEXT NULL,
    target_role VARCHAR(120) NULL,
    target_companies VARCHAR(255) NULL,
    graduation_year SMALLINT UNSIGNED NULL,
    preferred_language ENUM('java', 'python', 'cpp') NOT NULL DEFAULT 'cpp',
    daily_study_goal_minutes INT UNSIGNED NOT NULL DEFAULT 180,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_user_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_settings (
    user_id BIGINT UNSIGNED PRIMARY KEY,
    theme ENUM('light', 'dark', 'system') NOT NULL DEFAULT 'dark',
    timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    first_day_of_week TINYINT UNSIGNED NOT NULL DEFAULT 1,
    default_calendar_view ENUM('day', 'week', 'month', 'year', 'agenda') NOT NULL DEFAULT 'week',
    daily_dsa_time TIME NOT NULL DEFAULT '07:00:00',
    dsa_easy_count TINYINT UNSIGNED NOT NULL DEFAULT 1,
    dsa_moderate_count TINYINT UNSIGNED NOT NULL DEFAULT 1,
    dsa_hard_count TINYINT UNSIGNED NOT NULL DEFAULT 1,
    dsa_repeat_cooldown_days SMALLINT UNSIGNED NOT NULL DEFAULT 21,
    exam_frequency_days TINYINT UNSIGNED NOT NULL DEFAULT 3,
    exam_duration_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 90,
    exam_easy_points SMALLINT UNSIGNED NOT NULL DEFAULT 20,
    exam_moderate_points SMALLINT UNSIGNED NOT NULL DEFAULT 30,
    exam_hard_points SMALLINT UNSIGNED NOT NULL DEFAULT 50,
    exam_default_language ENUM('java', 'python', 'cpp') NOT NULL DEFAULT 'cpp',
    allow_webcam_monitoring TINYINT(1) NOT NULL DEFAULT 0,
    allow_mic_monitoring TINYINT(1) NOT NULL DEFAULT 0,
    notify_in_app TINYINT(1) NOT NULL DEFAULT 1,
    notify_email TINYINT(1) NOT NULL DEFAULT 1,
    notify_browser TINYINT(1) NOT NULL DEFAULT 0,
    notify_whatsapp TINYINT(1) NOT NULL DEFAULT 0,
    readiness_weights JSON NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_user_settings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sessions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    csrf_token CHAR(64) NOT NULL,
    ip_address VARCHAR(45) NULL,
    user_agent VARCHAR(255) NULL,
    remember_me TINYINT(1) NOT NULL DEFAULT 0,
    expires_at DATETIME NOT NULL,
    last_active_at DATETIME NOT NULL,
    revoked_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_sessions_user (user_id, revoked_at),
    INDEX idx_sessions_expires (expires_at),
    CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS otp_verifications (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    channel ENUM('email', 'phone') NOT NULL DEFAULT 'email',
    purpose ENUM('password_reset', 'email_verify', 'phone_verify') NOT NULL,
    otp_hash CHAR(64) NOT NULL,
    recovery_token_hash CHAR(64) NULL,
    attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
    max_attempts TINYINT UNSIGNED NOT NULL DEFAULT 5,
    expires_at DATETIME NOT NULL,
    used_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_otp_user_purpose (user_id, purpose, expires_at),
    CONSTRAINT fk_otp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_attempts (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    identifier VARCHAR(190) NOT NULL,
    ip_address VARCHAR(45) NOT NULL,
    succeeded TINYINT(1) NOT NULL DEFAULT 0,
    attempted_at DATETIME NOT NULL,
    INDEX idx_login_attempts_lookup (identifier, attempted_at),
    INDEX idx_login_attempts_ip (ip_address, attempted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. DSA Question Bank & History
CREATE TABLE IF NOT EXISTS question_topics (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NULL,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(120) NOT NULL,
    is_system TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_topic_user_slug (user_id, slug),
    CONSTRAINT fk_topics_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS questions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    question_code VARCHAR(40) NOT NULL,
    title VARCHAR(200) NOT NULL,
    problem_statement MEDIUMTEXT NOT NULL,
    difficulty ENUM('easy', 'moderate', 'hard') NOT NULL,
    topic_id BIGINT UNSIGNED NULL,
    subtopic VARCHAR(120) NULL,
    source_platform VARCHAR(80) NULL,
    external_url VARCHAR(500) NULL,
    constraints_text TEXT NULL,
    input_format TEXT NULL,
    output_format TEXT NULL,
    sample_cases JSON NULL,
    hidden_cases JSON NULL,
    explanation MEDIUMTEXT NULL,
    time_limit_ms INT UNSIGNED NOT NULL DEFAULT 2000,
    memory_limit_mb INT UNSIGNED NOT NULL DEFAULT 256,
    status ENUM('not_started', 'attempted', 'solved', 'needs_revision', 'failed', 'skipped') NOT NULL DEFAULT 'not_started',
    exam_eligible TINYINT(1) NOT NULL DEFAULT 1,
    revision_required TINYINT(1) NOT NULL DEFAULT 0,
    scheduled_date DATE NULL,
    revision_date DATE NULL,
    completed_at DATETIME NULL,
    personal_notes MEDIUMTEXT NULL,
    is_demo TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_question_user_code (user_id, question_code),
    INDEX idx_questions_filter (user_id, difficulty, status, topic_id),
    INDEX idx_questions_dates (user_id, scheduled_date, revision_date),
    CONSTRAINT fk_questions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_questions_topic FOREIGN KEY (topic_id) REFERENCES question_topics(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS question_tags (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    name VARCHAR(60) NOT NULL,
    UNIQUE KEY uq_qtag_user_name (user_id, name),
    CONSTRAINT fk_qtags_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS question_tag_map (
    question_id BIGINT UNSIGNED NOT NULL,
    tag_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (question_id, tag_id),
    CONSTRAINT fk_qtm_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
    CONSTRAINT fk_qtm_tag FOREIGN KEY (tag_id) REFERENCES question_tags(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS question_attempts (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    question_id BIGINT UNSIGNED NOT NULL,
    language ENUM('java', 'python', 'cpp') NULL,
    source_code MEDIUMTEXT NULL,
    verdict ENUM('accepted', 'wrong_answer', 'tle', 'mle', 'runtime_error', 'compile_error', 'manual') NOT NULL,
    passed_cases INT UNSIGNED NOT NULL DEFAULT 0,
    total_cases INT UNSIGNED NOT NULL DEFAULT 0,
    runtime_ms INT UNSIGNED NULL,
    memory_kb INT UNSIGNED NULL,
    notes TEXT NULL,
    attempted_at DATETIME NOT NULL,
    INDEX idx_qattempts_user_q (user_id, question_id, attempted_at),
    CONSTRAINT fk_qattempts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_qattempts_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Daily DSA Delivery Engine
CREATE TABLE IF NOT EXISTS daily_question_sets (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    delivery_date DATE NOT NULL,
    delivery_status ENUM('generated', 'notified', 'failed') NOT NULL DEFAULT 'generated',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_daily_user_date (user_id, delivery_date),
    CONSTRAINT fk_daily_sets_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS daily_question_items (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    daily_set_id BIGINT UNSIGNED NOT NULL,
    question_id BIGINT UNSIGNED NOT NULL,
    slot_order TINYINT UNSIGNED NOT NULL,
    difficulty ENUM('easy', 'moderate', 'hard') NOT NULL,
    is_completed TINYINT(1) NOT NULL DEFAULT 0,
    completed_at DATETIME NULL,
    UNIQUE KEY uq_daily_slot (daily_set_id, slot_order),
    CONSTRAINT fk_daily_items_set FOREIGN KEY (daily_set_id) REFERENCES daily_question_sets(id) ON DELETE CASCADE,
    CONSTRAINT fk_daily_items_q FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Three-Day Examination Engine
CREATE TABLE IF NOT EXISTS exams (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    exam_number INT UNSIGNED NOT NULL,
    title VARCHAR(180) NOT NULL,
    cycle_start_date DATE NOT NULL,
    cycle_end_date DATE NOT NULL,
    selection_seed VARCHAR(64) NOT NULL,
    duration_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 90,
    selected_language ENUM('java', 'python', 'cpp') NULL,
    language_locked TINYINT(1) NOT NULL DEFAULT 1,
    status ENUM('scheduled', 'in_progress', 'submitted', 'expired') NOT NULL DEFAULT 'scheduled',
    started_at DATETIME NULL,
    ends_at DATETIME NULL,
    submitted_at DATETIME NULL,
    total_score DECIMAL(6,2) NOT NULL DEFAULT 0.00,
    max_score DECIMAL(6,2) NOT NULL DEFAULT 100.00,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_exam_user_cycle (user_id, cycle_start_date, cycle_end_date),
    INDEX idx_exams_user_status (user_id, status),
    CONSTRAINT fk_exams_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exam_questions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    exam_id BIGINT UNSIGNED NOT NULL,
    question_id BIGINT UNSIGNED NOT NULL,
    display_order TINYINT UNSIGNED NOT NULL,
    difficulty ENUM('easy', 'moderate', 'hard') NOT NULL,
    points SMALLINT UNSIGNED NOT NULL,
    UNIQUE KEY uq_exam_q_order (exam_id, display_order),
    CONSTRAINT fk_exam_q_exam FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
    CONSTRAINT fk_exam_q_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exam_attempts (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    exam_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    draft_code_map JSON NULL,
    last_saved_at DATETIME NULL,
    auto_submitted TINYINT(1) NOT NULL DEFAULT 0,
    CONSTRAINT fk_exam_attempts_exam FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
    CONSTRAINT fk_exam_attempts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exam_submissions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    exam_id BIGINT UNSIGNED NOT NULL,
    question_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    language ENUM('java', 'python', 'cpp') NOT NULL,
    source_code MEDIUMTEXT NOT NULL,
    verdict ENUM('accepted', 'partial', 'wrong_answer', 'tle', 'mle', 'runtime_error', 'compile_error') NOT NULL,
    passed_cases INT UNSIGNED NOT NULL DEFAULT 0,
    total_cases INT UNSIGNED NOT NULL DEFAULT 0,
    score_awarded DECIMAL(6,2) NOT NULL DEFAULT 0.00,
    execution_ms INT UNSIGNED NULL,
    submitted_at DATETIME NOT NULL,
    INDEX idx_exam_sub_lookup (exam_id, question_id),
    CONSTRAINT fk_exam_sub_exam FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
    CONSTRAINT fk_exam_sub_q FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
    CONSTRAINT fk_exam_sub_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Competitive Programming Contest Module & Transparent Integrity
CREATE TABLE IF NOT EXISTS contests (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    title VARCHAR(180) NOT NULL,
    contest_type ENUM('practice', 'scheduled', 'custom', 'three_question', 'topic') NOT NULL DEFAULT 'practice',
    starts_at DATETIME NOT NULL,
    duration_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 90,
    allowed_languages JSON NOT NULL,
    max_attempts TINYINT UNSIGNED NOT NULL DEFAULT 10,
    status ENUM('upcoming', 'running', 'completed') NOT NULL DEFAULT 'upcoming',
    integrity_monitoring_enabled TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_contests_user (user_id, starts_at),
    CONSTRAINT fk_contests_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS contest_questions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    contest_id BIGINT UNSIGNED NOT NULL,
    question_id BIGINT UNSIGNED NOT NULL,
    display_order TINYINT UNSIGNED NOT NULL,
    points SMALLINT UNSIGNED NOT NULL DEFAULT 30,
    CONSTRAINT fk_cq_contest FOREIGN KEY (contest_id) REFERENCES contests(id) ON DELETE CASCADE,
    CONSTRAINT fk_cq_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS contest_submissions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    contest_id BIGINT UNSIGNED NOT NULL,
    question_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    language ENUM('java', 'python', 'cpp') NOT NULL,
    source_code MEDIUMTEXT NOT NULL,
    verdict ENUM('accepted', 'partial', 'wrong_answer', 'tle', 'mle', 'runtime_error', 'compile_error') NOT NULL,
    passed_cases INT UNSIGNED NOT NULL DEFAULT 0,
    total_cases INT UNSIGNED NOT NULL DEFAULT 0,
    score_awarded DECIMAL(6,2) NOT NULL DEFAULT 0.00,
    submitted_at DATETIME NOT NULL,
    CONSTRAINT fk_csub_contest FOREIGN KEY (contest_id) REFERENCES contests(id) ON DELETE CASCADE,
    CONSTRAINT fk_csub_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
    CONSTRAINT fk_csub_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS contest_integrity_events (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    contest_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    event_type ENUM('tab_switch', 'focus_loss', 'fullscreen_exit', 'navigation', 'sound_spike', 'webcam_presence') NOT NULL,
    details VARCHAR(255) NULL,
    excluded_as_accidental TINYINT(1) NOT NULL DEFAULT 0,
    occurred_at DATETIME NOT NULL,
    INDEX idx_integrity_contest (contest_id, user_id),
    CONSTRAINT fk_cie_contest FOREIGN KEY (contest_id) REFERENCES contests(id) ON DELETE CASCADE,
    CONSTRAINT fk_cie_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Planner, Calendar, Study Sessions & CS Fundamentals
CREATE TABLE IF NOT EXISTS scheduled_practice (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    question_id BIGINT UNSIGNED NOT NULL,
    practice_date DATE NOT NULL,
    practice_time TIME NULL,
    priority ENUM('low', 'medium', 'high') NOT NULL DEFAULT 'medium',
    estimated_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 30,
    status ENUM('planned', 'completed', 'skipped') NOT NULL DEFAULT 'planned',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_sched_user_date (user_id, practice_date),
    CONSTRAINT fk_sched_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_sched_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS calendar_events (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    title VARCHAR(180) NOT NULL,
    description TEXT NULL,
    category ENUM('dsa', 'cs_fundamentals', 'examinations', 'cp_contests', 'revision', 'projects', 'aptitude', 'mock_interviews', 'personal_habits', 'custom') NOT NULL DEFAULT 'custom',
    starts_at DATETIME NOT NULL,
    ends_at DATETIME NULL,
    is_all_day TINYINT(1) NOT NULL DEFAULT 0,
    recurrence_rule VARCHAR(120) NULL,
    linked_entity_type VARCHAR(60) NULL,
    linked_entity_id BIGINT UNSIGNED NULL,
    is_completed TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_cal_user_range (user_id, starts_at, category),
    CONSTRAINT fk_cal_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS study_sessions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    subject_label VARCHAR(120) NOT NULL,
    session_type ENUM('pomodoro_25_5', 'pomodoro_50_10', 'custom', 'dsa', 'cs', 'exam') NOT NULL DEFAULT 'custom',
    duration_minutes INT UNSIGNED NOT NULL,
    started_at DATETIME NOT NULL,
    ended_at DATETIME NULL,
    notes TEXT NULL,
    INDEX idx_study_user_date (user_id, started_at),
    CONSTRAINT fk_study_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS subjects (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    name VARCHAR(120) NOT NULL,
    description TEXT NULL,
    is_core TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_subjects_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS subject_topics (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    subject_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    title VARCHAR(180) NOT NULL,
    subtopics_text TEXT NULL,
    status ENUM('not_started', 'learning', 'completed', 'needs_revision') NOT NULL DEFAULT 'not_started',
    confidence_rating TINYINT UNSIGNED NOT NULL DEFAULT 1,
    notes MEDIUMTEXT NULL,
    resources_json JSON NULL,
    last_studied_at DATE NULL,
    next_revision_at DATE NULL,
    CONSTRAINT fk_stopics_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
    CONSTRAINT fk_stopics_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS revision_schedules (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    entity_type ENUM('question', 'subject_topic', 'mistake') NOT NULL,
    entity_id BIGINT UNSIGNED NOT NULL,
    interval_days SMALLINT UNSIGNED NOT NULL,
    due_date DATE NOT NULL,
    status ENUM('due', 'completed', 'skipped') NOT NULL DEFAULT 'due',
    completed_at DATETIME NULL,
    INDEX idx_rev_user_due (user_id, due_date, status),
    CONSTRAINT fk_rev_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Productivity & Placement Workspace
CREATE TABLE IF NOT EXISTS habits (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    name VARCHAR(120) NOT NULL,
    target_days_per_week TINYINT UNSIGNED NOT NULL DEFAULT 7,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_habits_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS habit_logs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    habit_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    log_date DATE NOT NULL,
    completed TINYINT(1) NOT NULL DEFAULT 1,
    UNIQUE KEY uq_habit_date (habit_id, log_date),
    CONSTRAINT fk_hlog_habit FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE,
    CONSTRAINT fk_hlog_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tasks (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    title VARCHAR(200) NOT NULL,
    category ENUM('dsa', 'cs', 'revision', 'placement', 'habit', 'custom') NOT NULL DEFAULT 'custom',
    due_date DATE NOT NULL,
    is_completed TINYINT(1) NOT NULL DEFAULT 0,
    completed_at DATETIME NULL,
    is_auto_generated TINYINT(1) NOT NULL DEFAULT 0,
    linked_question_id BIGINT UNSIGNED NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_tasks_user_due (user_id, due_date, is_completed),
    CONSTRAINT fk_tasks_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS goals (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    title VARCHAR(180) NOT NULL,
    target_date DATE NULL,
    progress_percent TINYINT UNSIGNED NOT NULL DEFAULT 0,
    status ENUM('active', 'completed', 'paused') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_goals_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS milestones (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    goal_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    title VARCHAR(180) NOT NULL,
    is_completed TINYINT(1) NOT NULL DEFAULT 0,
    due_date DATE NULL,
    CONSTRAINT fk_milestones_goal FOREIGN KEY (goal_id) REFERENCES goals(id) ON DELETE CASCADE,
    CONSTRAINT fk_milestones_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS journal_entries (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    entry_date DATE NOT NULL,
    accomplished TEXT NULL,
    learned TEXT NULL,
    improvements TEXT NULL,
    tomorrow_priorities TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_journal_user_date (user_id, entry_date),
    CONSTRAINT fk_journal_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mistake_notes (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    concept_title VARCHAR(180) NOT NULL,
    mistake_summary TEXT NOT NULL,
    correct_approach TEXT NOT NULL,
    root_cause TEXT NULL,
    repeat_count INT UNSIGNED NOT NULL DEFAULT 1,
    revision_date DATE NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_mistakes_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS knowledge_notes (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    title VARCHAR(180) NOT NULL,
    category VARCHAR(80) NOT NULL DEFAULT 'general',
    tags_json JSON NULL,
    content MEDIUMTEXT NOT NULL,
    reference_url VARCHAR(500) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_knotes_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS companies (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    name VARCHAR(150) NOT NULL,
    job_role VARCHAR(150) NULL,
    eligibility VARCHAR(255) NULL,
    required_skills TEXT NULL,
    prep_topics TEXT NULL,
    notes TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_companies_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS applications (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    company_id BIGINT UNSIGNED NOT NULL,
    status ENUM('wishlist', 'applied', 'oa', 'interview', 'offer', 'rejected') NOT NULL DEFAULT 'wishlist',
    assessment_date DATE NULL,
    interview_date DATE NULL,
    notes TEXT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_apps_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_apps_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS projects (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    name VARCHAR(150) NOT NULL,
    description TEXT NULL,
    tech_stack VARCHAR(255) NULL,
    github_url VARCHAR(500) NULL,
    deploy_url VARCHAR(500) NULL,
    progress_percent TINYINT UNSIGNED NOT NULL DEFAULT 0,
    pending_tasks TEXT NULL,
    completed_features TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_projects_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mock_interviews (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    interview_date DATE NOT NULL,
    interview_type VARCHAR(80) NOT NULL,
    company_name VARCHAR(150) NULL,
    topics TEXT NULL,
    performance_score TINYINT UNSIGNED NULL,
    feedback TEXT NULL,
    improvement_tasks TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_mocks_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Notifications, Reports & Idempotent Cron Tracking
CREATE TABLE IF NOT EXISTS notifications (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    title VARCHAR(180) NOT NULL,
    body TEXT NOT NULL,
    type VARCHAR(60) NOT NULL DEFAULT 'info',
    is_read TINYINT(1) NOT NULL DEFAULT 0,
    read_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_notif_user_read (user_id, is_read, created_at),
    CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_logs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    notification_id BIGINT UNSIGNED NULL,
    channel ENUM('in_app', 'email', 'browser', 'whatsapp') NOT NULL,
    status ENUM('queued', 'sent', 'failed', 'skipped') NOT NULL,
    error_message TEXT NULL,
    attempts TINYINT UNSIGNED NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_nlog_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS report_snapshots (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    period_type ENUM('daily', 'weekly', 'monthly', 'yearly') NOT NULL,
    period_key VARCHAR(20) NOT NULL,
    metrics_json JSON NOT NULL,
    generated_at DATETIME NOT NULL,
    UNIQUE KEY uq_report_user_period (user_id, period_type, period_key),
    CONSTRAINT fk_reports_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS job_runs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    job_name VARCHAR(100) NOT NULL,
    run_key VARCHAR(100) NOT NULL,
    status ENUM('running', 'succeeded', 'failed') NOT NULL,
    details TEXT NULL,
    started_at DATETIME NOT NULL,
    finished_at DATETIME NULL,
    UNIQUE KEY uq_job_run_key (job_name, run_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

