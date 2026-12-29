<?php

declare(strict_types=1);

namespace PrepOS\Controllers;

use PrepOS\Helpers\Mailer;
use PrepOS\Helpers\Request;
use PrepOS\Helpers\Response;
use PrepOS\Helpers\Security;
use PrepOS\Repositories\SessionRepository;
use PrepOS\Repositories\SettingsRepository;
use PrepOS\Repositories\UserRepository;
use PrepOS\Services\SettingsService;

final class SettingsController
{
    public function index(Request $request): void
    {
        $service = new SettingsService();
        $data = $service->getAll((int) $request->authUser['id'], (int) $request->authSession['id']);
        Response::json(true, $data);
    }

    public function updateProfile(Request $request): void
    {
        $userId = (int) $request->authUser['id'];
        $input = $request->json();
        $fullName = Security::sanitizeText((string) ($input['full_name'] ?? ''), 120);
        if (strlen($fullName) < 2) {
            Response::validationError(['full_name' => 'Full name must be at least 2 characters.']);
            return;
        }

        $lang = in_array($input['preferred_language'] ?? 'cpp', ['java', 'python', 'cpp'], true)
            ? (string) $input['preferred_language']
            : 'cpp';

        $payload = [
            'full_name' => $fullName,
            'phone' => trim((string) ($input['phone'] ?? '')),
            'bio' => Security::sanitizeText((string) ($input['bio'] ?? ''), 1000),
            'target_role' => Security::sanitizeText((string) ($input['target_role'] ?? ''), 120),
            'target_companies' => Security::sanitizeText((string) ($input['target_companies'] ?? ''), 255),
            'preferred_language' => $lang,
            'daily_study_goal_minutes' => max(15, min(960, (int) ($input['daily_study_goal_minutes'] ?? 180))),
        ];

        if (array_key_exists('username', $input)) {
            $payload['username'] = trim((string) $input['username']);
        }

        if (array_key_exists('avatar_url', $input)) {
            $rawAvatar = $input['avatar_url'];
            if ($rawAvatar === null || $rawAvatar === '') {
                $payload['avatar_url'] = null;
            } elseif (is_string($rawAvatar) && str_starts_with($rawAvatar, 'data:image/') && strlen($rawAvatar) <= 7500000) {
                $payload['avatar_url'] = $rawAvatar;
            } else {
                Response::validationError(['avatar_url' => 'Invalid profile picture format or size (max 5 MB).']);
                return;
            }
        }

        try {
            $oldUsername = (string) ($request->authUser['username'] ?? '');
            (new SettingsRepository())->updateProfile($userId, $payload);
            $updatedUser = (new UserRepository())->findById($userId);
            $bundle = (new SettingsRepository())->getProfileAndSettings($userId);

            if ($updatedUser !== null && isset($payload['username']) && strcasecmp($oldUsername, (string) $updatedUser['username']) !== 0) {
                Mailer::sendAccountNoticeEmail(
                    (string) $updatedUser['email'],
                    (string) $updatedUser['full_name'],
                    'PrepOS Username Changed',
                    'Your PrepOS username was updated',
                    "Your username was changed from @{$oldUsername} to @{$updatedUser['username']}. Because usernames can only be changed once, your new username is now locked."
                );
            }

            Response::json(true, [
                'user' => $updatedUser,
                'profile' => $bundle['profile'],
            ], 'Profile updated.');
        } catch (\InvalidArgumentException $e) {
            Response::json(false, null, $e->getMessage(), 422);
        } catch (\Throwable $e) {
            Response::json(false, null, $e->getMessage(), 500);
        }
    }

    public function checkUsername(Request $request): void
    {
        $userId = (int) $request->authUser['id'];
        $candidate = trim((string) ($request->query()['username'] ?? ''));
        $currentUsername = (string) ($request->authUser['username'] ?? '');
        $canChange = (int) ($request->authUser['username_change_count'] ?? 0) === 0
            && empty($request->authUser['username_changed_at']);

        if (!preg_match('/^[a-zA-Z0-9_]{3,30}$/', $candidate)) {
            Response::json(true, [
                'valid' => false,
                'available' => false,
                'is_current' => false,
                'can_change_username' => $canChange,
                'message' => 'Use 3-30 characters (letters, numbers, underscores).',
            ]);
            return;
        }

        if (strcasecmp($candidate, $currentUsername) === 0) {
            Response::json(true, [
                'valid' => true,
                'available' => true,
                'is_current' => true,
                'can_change_username' => $canChange,
                'message' => 'This is your current username.',
            ]);
            return;
        }

        $available = (new UserRepository())->isUsernameAvailable($candidate, $userId);
        Response::json(true, [
            'valid' => true,
            'available' => $available,
            'is_current' => false,
            'can_change_username' => $canChange,
            'message' => $available ? 'Username available' : 'Username is already taken',
        ]);
    }

    public function updatePreferences(Request $request): void
    {
        $input = $request->json();
        $theme = in_array($input['theme'] ?? 'dark', ['light', 'dark', 'system'], true)
            ? (string) $input['theme']
            : 'dark';
        $calView = in_array($input['default_calendar_view'] ?? 'week', ['day', 'week', 'month', 'year', 'agenda'], true)
            ? (string) $input['default_calendar_view']
            : 'week';
        $examLang = in_array($input['exam_default_language'] ?? 'cpp', ['java', 'python', 'cpp'], true)
            ? (string) $input['exam_default_language']
            : 'cpp';

        $timezone = (string) ($input['timezone'] ?? 'Asia/Kolkata');
        if (!in_array($timezone, timezone_identifiers_list(), true)) {
            $timezone = 'Asia/Kolkata';
        }

        (new SettingsRepository())->updatePreferences((int) $request->authUser['id'], [
            ...$input,
            'theme' => $theme,
            'timezone' => $timezone,
            'default_calendar_view' => $calView,
            'exam_default_language' => $examLang,
            'exam_duration_minutes' => max(15, min(240, (int) ($input['exam_duration_minutes'] ?? 90))),
            'exam_frequency_days' => max(1, min(14, (int) ($input['exam_frequency_days'] ?? 3))),
        ]);

        Response::json(true, null, 'Preferences saved.');
    }

    public function updatePassword(Request $request): void
    {
        $this->requestPasswordOtp($request);
    }

    public function requestPasswordOtp(Request $request): void
    {
        $input = $request->json();
        $current = (string) ($input['current_password'] ?? '');
        $next = (string) ($input['new_password'] ?? '');
        $confirm = (string) ($input['confirm_password'] ?? '');

        if ($next !== $confirm) {
            Response::validationError(['confirm_password' => 'Passwords do not match.']);
            return;
        }

        $res = (new SettingsService())->requestPasswordChangeOtp((int) $request->authUser['id'], $current, $next);
        Response::json($res['ok'], $res['data'] ?? null, $res['message'], $res['status']);
    }

    public function confirmPasswordOtp(Request $request): void
    {
        $input = $request->json();
        $challengeToken = trim((string) ($input['challenge_token'] ?? ''));
        $otp = trim((string) ($input['otp'] ?? ''));
        $next = (string) ($input['new_password'] ?? '');
        $confirm = (string) ($input['confirm_password'] ?? '');

        if ($next !== $confirm) {
            Response::validationError(['confirm_password' => 'Passwords do not match.']);
            return;
        }
        if ($challengeToken === '' || !preg_match('/^\d{6}$/', $otp)) {
            Response::validationError(['otp' => 'Please enter the 6-digit confirmation OTP.']);
            return;
        }

        $res = (new SettingsService())->confirmPasswordChangeWithOtp(
            (int) $request->authUser['id'],
            $challengeToken,
            $otp,
            $next,
            $request->ip(),
            $request->userAgent()
        );
        Response::json($res['ok'], $res['data'] ?? null, $res['message'], $res['status']);
    }

    public function logoutOtherSessions(Request $request): void
    {
        $count = (new SessionRepository())->revokeAllExcept(
            (int) $request->authUser['id'],
            (int) $request->authSession['id']
        );
        Response::json(true, ['revoked_count' => $count], "Signed out of {$count} other session(s).");
    }

    public function exportData(Request $request): void
    {
        $format = strtolower((string) ($request->query()['format'] ?? 'json'));
        $data = (new SettingsRepository())->exportUserData((int) $request->authUser['id']);

        if ($format === 'csv') {
            header('Content-Type: text/csv; charset=utf-8');
            header('Content-Disposition: attachment; filename="prepos-export-' . date('Ymd') . '.csv"');
            $out = fopen('php://output', 'w');
            if ($out !== false) {
                fputcsv($out, ['section', 'id', 'title_or_name', 'status', 'created_at']);
                foreach (['questions', 'tasks', 'projects', 'habits'] as $section) {
                    foreach ($data[$section] ?? [] as $item) {
                        fputcsv($out, [
                            $section,
                            $item['id'] ?? '',
                            $item['title'] ?? $item['name'] ?? '',
                            $item['status'] ?? ($item['is_completed'] ?? ''),
                            $item['created_at'] ?? '',
                        ]);
                    }
                }
                fclose($out);
            }
            return;
        }

        Response::json(true, $data, 'Export generated.');
    }
}

