-- 010: POS Coins balance on users and deduplicated transaction history

ALTER TABLE users ADD COLUMN IF NOT EXISTS pos_coins INT UNSIGNED NOT NULL DEFAULT 0 AFTER status;

CREATE TABLE IF NOT EXISTS pos_coin_transactions (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    amount INT NOT NULL,
    category VARCHAR(48) NOT NULL,
    reason VARCHAR(255) NOT NULL,
    dedupe_key VARCHAR(180) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_pos_coins_user_dedupe (user_id, dedupe_key),
    INDEX idx_pos_coins_user_created (user_id, created_at),
    CONSTRAINT fk_pos_coins_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

