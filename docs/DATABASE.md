# PrepOS Database Schema

All tables live in MySQL 8+ / MariaDB 10.6+ with InnoDB, `utf8mb4_unicode_ci`, foreign keys, proper indexes, and `user_id` ownership isolation.

See [001_initial_schema.sql](../server/database/migrations/001_initial_schema.sql)–[005_dsa_course_curriculum.sql](../server/database/migrations/005_dsa_course_curriculum.sql) for the full DDL covering:
- Identity & Security: `users`, `user_profiles`, `user_settings`, `sessions`, `login_attempts`, `rate_limits`, `security_audit_logs` (stateless HMAC-SHA256 OTPs; zero OTPs stored)
- 12-Week DSA Curriculum & Question Core: `course_tracks`, `course_weeks`, `course_days`, `course_day_items`, `user_course_enrollments`, `question_topics`, `questions`, `question_tags`, `question_attempts`, `daily_question_sets`, `daily_question_items`, `scheduled_practice`
- Exams & Contests: `exams`, `exam_questions`, `exam_attempts`, `exam_submissions`, `contests`, `contest_questions`, `contest_submissions`, `contest_integrity_events`
- Planning & Fundamentals: `calendar_events`, `study_sessions`, `subjects`, `subject_topics`, `revision_schedules`
- Productivity & Placement: `habits`, `habit_logs`, `tasks`, `goals`, `milestones`, `journal_entries`, `mistake_notes`, `knowledge_notes`, `companies`, `applications`, `projects`, `mock_interviews`
- Notifications & Reports: `notifications`, `notification_logs`, `report_snapshots`, `job_runs`

