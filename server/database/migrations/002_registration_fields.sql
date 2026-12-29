-- 002: Extended registration fields (gender, security question, terms acceptance, cropped avatar)
ALTER TABLE users ADD COLUMN IF NOT EXISTS gender ENUM('M', 'F', 'Others') NULL AFTER phone;
ALTER TABLE users ADD COLUMN IF NOT EXISTS security_question VARCHAR(255) NULL AFTER password_hash;
ALTER TABLE users ADD COLUMN IF NOT EXISTS security_answer_hash VARCHAR(255) NULL AFTER security_question;
ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_accepted_at DATETIME NULL AFTER security_answer_hash;

ALTER TABLE user_profiles MODIFY COLUMN avatar_url MEDIUMTEXT NULL;

