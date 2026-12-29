<?php

declare(strict_types=1);

namespace PrepOS\Repositories;

use PDO;
use PrepOS\Helpers\Database;

final class SettingsRepository
{
    private PDO $db;

    public function __construct(?PDO $db = null)
    {
        $this->db = $db ?? Database::connection();
    }

    public function getProfileAndSettings(int $userId): array
    {
        $profileStmt = $this->db->prepare('SELECT * FROM user_profiles WHERE user_id = :uid LIMIT 1');
        $profileStmt->execute(['uid' => $userId]);
        $profile = $profileStmt->fetch() ?: [];

        $settingsStmt = $this->db->prepare('SELECT * FROM user_settings WHERE user_id = :uid LIMIT 1');
        $settingsStmt->execute(['uid' => $userId]);
        $settings = $settingsStmt->fetch() ?: [];

        if (isset($settings['readiness_weights']) && is_string($settings['readiness_weights'])) {
            $settings['readiness_weights'] = json_decode($settings['readiness_weights'], true);
        }

        return [
            'profile' => $profile,
            'settings' => $settings,
        ];
    }

    public function recordPasswordChange(int $userId, string $method, string $ip, string $userAgent): void
    {
        $stmt = $this->db->prepare(
            'INSERT INTO password_change_history (user_id, method, ip_address, user_agent, changed_at)
             VALUES (:uid, :method, :ip, :ua, NOW())'
        );
        $stmt->execute([
            'uid' => $userId,
            'method' => substr($method, 0, 32),
            'ip' => substr($ip, 0, 45),
            'ua' => substr($userAgent, 0, 255),
        ]);
    }

    public function getPasswordChangeHistory(int $userId, int $limit = 15): array
    {
        $stmt = $this->db->prepare(
            'SELECT id, method, ip_address, user_agent, changed_at
             FROM password_change_history
             WHERE user_id = :uid
             ORDER BY changed_at DESC, id DESC
             LIMIT ' . max(1, min(50, $limit))
        );
        $stmt->execute(['uid' => $userId]);
        return $stmt->fetchAll();
    }

    public function updateProfile(int $userId, array $data): void
    {
        $this->db->beginTransaction();
        try {
            $curStmt = $this->db->prepare('SELECT username, username_change_count, username_changed_at FROM users WHERE id = :uid LIMIT 1');
            $curStmt->execute(['uid' => $userId]);
            $current = $curStmt->fetch();
            if (!is_array($current)) {
                throw new \RuntimeException('User not found.', 404);
            }

            $requestedUsername = isset($data['username']) ? trim((string) $data['username']) : (string) $current['username'];
            $isChangingUsername = strcasecmp($requestedUsername, (string) $current['username']) !== 0;

            $nameParts = preg_split('/\s+/', trim((string) $data['full_name'])) ?: [];
            $derivedFirstName = $nameParts[0] ?? '';
            $derivedLastName = count($nameParts) > 1 ? implode(' ', array_slice($nameParts, 1)) : '';

            if ($isChangingUsername) {
                if ((int) ($current['username_change_count'] ?? 0) >= 1 || !empty($current['username_changed_at'])) {
                    throw new \InvalidArgumentException('Username has already been changed once and cannot be changed again.');
                }
                if (!preg_match('/^[a-zA-Z0-9_]{3,30}$/', $requestedUsername)) {
                    throw new \InvalidArgumentException('Username must be 3-30 characters using letters, numbers, or underscores.');
                }
                $dupStmt = $this->db->prepare('SELECT 1 FROM users WHERE LOWER(username) = :u AND id != :uid LIMIT 1');
                $dupStmt->execute(['u' => strtolower($requestedUsername), 'uid' => $userId]);
                if ($dupStmt->fetchColumn() !== false) {
                    throw new \InvalidArgumentException('Username is already taken.');
                }

                $userStmt = $this->db->prepare(
                    'UPDATE users
                     SET full_name = :full_name,
                         first_name = :first_name,
                         last_name = :last_name,
                         phone = :phone,
                         username = :username,
                         username_change_count = 1,
                         username_changed_at = NOW()
                     WHERE id = :uid'
                );
                $userStmt->execute([
                    'full_name' => $data['full_name'],
                    'first_name' => $derivedFirstName !== '' ? $derivedFirstName : null,
                    'last_name' => $derivedLastName !== '' ? $derivedLastName : null,
                    'phone' => $data['phone'] !== '' ? $data['phone'] : null,
                    'username' => $requestedUsername,
                    'uid' => $userId,
                ]);
            } else {
                $userStmt = $this->db->prepare(
                    'UPDATE users
                     SET full_name = :full_name,
                         first_name = :first_name,
                         last_name = :last_name,
                         phone = :phone
                     WHERE id = :uid'
                );
                $userStmt->execute([
                    'full_name' => $data['full_name'],
                    'first_name' => $derivedFirstName !== '' ? $derivedFirstName : null,
                    'last_name' => $derivedLastName !== '' ? $derivedLastName : null,
                    'phone' => $data['phone'] !== '' ? $data['phone'] : null,
                    'uid' => $userId,
                ]);
            }

            if (array_key_exists('avatar_url', $data)) {
                $profStmt = $this->db->prepare(
                    'UPDATE user_profiles
                     SET bio = :bio, target_role = :target_role, target_companies = :target_companies,
                         preferred_language = :preferred_language, daily_study_goal_minutes = :daily_goal,
                         avatar_url = :avatar_url
                     WHERE user_id = :uid'
                );
                $profStmt->execute([
                    'bio' => $data['bio'] ?? null,
                    'target_role' => $data['target_role'] ?? null,
                    'target_companies' => $data['target_companies'] ?? null,
                    'preferred_language' => $data['preferred_language'] ?? 'cpp',
                    'daily_goal' => (int) ($data['daily_study_goal_minutes'] ?? 180),
                    'avatar_url' => $data['avatar_url'],
                    'uid' => $userId,
                ]);
            } else {
                $profStmt = $this->db->prepare(
                    'UPDATE user_profiles
                     SET bio = :bio, target_role = :target_role, target_companies = :target_companies,
                         preferred_language = :preferred_language, daily_study_goal_minutes = :daily_goal
                     WHERE user_id = :uid'
                );
                $profStmt->execute([
                    'bio' => $data['bio'] ?? null,
                    'target_role' => $data['target_role'] ?? null,
                    'target_companies' => $data['target_companies'] ?? null,
                    'preferred_language' => $data['preferred_language'] ?? 'cpp',
                    'daily_goal' => (int) ($data['daily_study_goal_minutes'] ?? 180),
                    'uid' => $userId,
                ]);
            }

            $this->db->commit();
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function updatePreferences(int $userId, array $data): void
    {
        $stmt = $this->db->prepare(
            'UPDATE user_settings
             SET theme = :theme,
                 timezone = :timezone,
                 first_day_of_week = :first_day_of_week,
                 default_calendar_view = :default_calendar_view,
                 daily_dsa_time = :daily_dsa_time,
                 dsa_easy_count = :dsa_easy_count,
                 dsa_moderate_count = :dsa_moderate_count,
                 dsa_hard_count = :dsa_hard_count,
                 dsa_repeat_cooldown_days = :dsa_repeat_cooldown_days,
                 exam_frequency_days = :exam_frequency_days,
                 exam_duration_minutes = :exam_duration_minutes,
                 exam_default_language = :exam_default_language,
                 allow_webcam_monitoring = :allow_webcam_monitoring,
                 allow_mic_monitoring = :allow_mic_monitoring,
                 notify_in_app = :notify_in_app,
                 notify_email = :notify_email,
                 notify_browser = :notify_browser,
                 notify_whatsapp = :notify_whatsapp
             WHERE user_id = :uid'
        );
        $stmt->execute([
            'theme' => $data['theme'] ?? 'dark',
            'timezone' => $data['timezone'] ?? 'Asia/Kolkata',
            'first_day_of_week' => (int) ($data['first_day_of_week'] ?? 1),
            'default_calendar_view' => $data['default_calendar_view'] ?? 'week',
            'daily_dsa_time' => $data['daily_dsa_time'] ?? '07:00:00',
            'dsa_easy_count' => (int) ($data['dsa_easy_count'] ?? 1),
            'dsa_moderate_count' => (int) ($data['dsa_moderate_count'] ?? 1),
            'dsa_hard_count' => (int) ($data['dsa_hard_count'] ?? 1),
            'dsa_repeat_cooldown_days' => (int) ($data['dsa_repeat_cooldown_days'] ?? 21),
            'exam_frequency_days' => (int) ($data['exam_frequency_days'] ?? 3),
            'exam_duration_minutes' => (int) ($data['exam_duration_minutes'] ?? 90),
            'exam_default_language' => $data['exam_default_language'] ?? 'cpp',
            'allow_webcam_monitoring' => !empty($data['allow_webcam_monitoring']) ? 1 : 0,
            'allow_mic_monitoring' => !empty($data['allow_mic_monitoring']) ? 1 : 0,
            'notify_in_app' => !empty($data['notify_in_app']) ? 1 : 0,
            'notify_email' => !empty($data['notify_email']) ? 1 : 0,
            'notify_browser' => !empty($data['notify_browser']) ? 1 : 0,
            'notify_whatsapp' => !empty($data['notify_whatsapp']) ? 1 : 0,
            'uid' => $userId,
        ]);
    }

    public function exportUserData(int $userId): array
    {
        $tables = ['questions', 'tasks', 'study_sessions', 'exams', 'contests', 'habits', 'journal_entries', 'projects'];
        $export = ['exported_at' => date(DATE_ATOM)];
        foreach ($tables as $table) {
            $stmt = $this->db->prepare("SELECT * FROM {$table} WHERE user_id = :uid");
            $stmt->execute(['uid' => $userId]);
            $export[$table] = $stmt->fetchAll();
        }
        return $export;
    }
}

