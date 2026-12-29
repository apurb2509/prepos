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

    public function updateProfile(int $userId, array $data): void
    {
        $this->db->beginTransaction();
        try {
            $userStmt = $this->db->prepare(
                'UPDATE users SET full_name = :full_name, phone = :phone WHERE id = :uid'
            );
            $userStmt->execute([
                'full_name' => $data['full_name'],
                'phone' => $data['phone'] !== '' ? $data['phone'] : null,
                'uid' => $userId,
            ]);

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

