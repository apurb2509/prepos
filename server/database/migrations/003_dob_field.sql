-- 003: Date of birth column for user registration
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS dob DATE NULL AFTER gender;

