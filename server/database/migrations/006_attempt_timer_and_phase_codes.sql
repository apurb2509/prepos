-- 006: Attempt timer duration tracking & Phase-based question codes (P01-Q01..P12-Q27)
ALTER TABLE question_attempts ADD COLUMN IF NOT EXISTS duration_seconds INT UNSIGNED NULL AFTER runtime_ms;
ALTER TABLE question_attempts ADD COLUMN IF NOT EXISTS timer_used TINYINT(1) NOT NULL DEFAULT 0 AFTER duration_seconds;

UPDATE course_day_items
SET question_code = CONCAT('P', SUBSTRING(question_code, 2))
WHERE question_code REGEXP '^W[0-9]{2}-Q[0-9]{2}$';

UPDATE questions
SET question_code = CONCAT('P', SUBSTRING(question_code, 2))
WHERE question_code REGEXP '^W[0-9]{2}-Q[0-9]{2}$';

