-- 011: Persistent unique one-time QR code per user ID

ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_qr_token VARCHAR(64) NULL AFTER pos_coins;
ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_qr_svg MEDIUMTEXT NULL AFTER profile_qr_token;
ALTER TABLE users ADD UNIQUE INDEX uq_users_profile_qr_token (profile_qr_token);

