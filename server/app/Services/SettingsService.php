<?php

declare(strict_types=1);

namespace PrepOS\Services;

use PrepOS\Helpers\Config;
use PrepOS\Helpers\Mailer;
use PrepOS\Helpers\Security;
use PrepOS\Repositories\SessionRepository;
use PrepOS\Repositories\SettingsRepository;
use PrepOS\Repositories\UserRepository;

final class SettingsService
{
    public function __construct(
        private readonly SettingsRepository $repo = new SettingsRepository(),
        private readonly UserRepository $users = new UserRepository(),
        private readonly SessionRepository $sessions = new SessionRepository(),
        private readonly StatelessOtpService $otpService = new StatelessOtpService(),
    ) {
    }

    public function getAll(int $userId, int $currentSessionId): array
    {
        $bundle = $this->repo->getProfileAndSettings($userId);
        $user = $this->users->findById($userId);
        $sessions = $this->sessions->listActiveForUser($userId);
        $passwordHistory = $this->repo->getPasswordChangeHistory($userId);

        foreach ($sessions as &$session) {
            $session['is_current'] = ((int) $session['id'] === $currentSessionId);
        }

        return [
            'user' => $user,
            'profile' => $bundle['profile'],
            'settings' => $bundle['settings'],
            'sessions' => $sessions,
            'password_history' => $passwordHistory,
        ];
    }

    public function requestPasswordChangeOtp(int $userId, string $currentPassword, string $newPassword): array
    {
        $authUser = $this->users->findAuthRecordById($userId);
        if ($authUser === null || !Security::verifyPassword($currentPassword, (string) $authUser['password_hash'])) {
            return ['ok' => false, 'status' => 400, 'message' => 'Current password is incorrect.'];
        }

        if (strlen($newPassword) < 8) {
            return ['ok' => false, 'status' => 422, 'message' => 'New password must be at least 8 characters.'];
        }

        $fingerprint = substr((string) $authUser['password_hash'], 0, 24);
        $challenge = $this->otpService->issueChallenge(
            $userId,
            StatelessOtpService::PURPOSE_PASSWORD_CHANGE,
            (string) $authUser['email'],
            $fingerprint
        );

        $expiryMinutes = (int) Config::get('app', 'security.otp_expiry_minutes', 5);
        $sent = Mailer::sendOtpEmail(
            (string) $authUser['email'],
            (string) $authUser['full_name'],
            $challenge['otp_code'],
            StatelessOtpService::PURPOSE_PASSWORD_CHANGE,
            $expiryMinutes
        );

        if (!$sent) {
            return ['ok' => false, 'status' => 502, 'message' => 'Could not deliver OTP verification email.'];
        }

        $data = [
            'challenge_token' => $challenge['challenge_token'],
            'masked_email' => $challenge['masked_email'],
            'expires_in_seconds' => $challenge['expires_in_seconds'],
        ];
        if (Config::get('app', 'env', 'development') === 'development') {
            $data['dev_otp_preview'] = $challenge['otp_code'];
        }

        return [
            'ok' => true,
            'status' => 200,
            'message' => "OTP sent to {$challenge['masked_email']}. Confirm OTP to change password.",
            'data' => $data,
        ];
    }

    public function confirmPasswordChangeWithOtp(
        int $userId,
        string $challengeToken,
        string $otpCode,
        string $newPassword,
        string $ip,
        string $userAgent
    ): array {
        if (strlen($newPassword) < 8) {
            return ['ok' => false, 'status' => 422, 'message' => 'New password must be at least 8 characters.'];
        }

        $authUser = $this->users->findAuthRecordById($userId);
        if ($authUser === null) {
            return ['ok' => false, 'status' => 404, 'message' => 'User not found.'];
        }

        $fingerprint = substr((string) $authUser['password_hash'], 0, 24);
        $verification = $this->otpService->verifyChallenge(
            $challengeToken,
            $otpCode,
            StatelessOtpService::PURPOSE_PASSWORD_CHANGE,
            $fingerprint
        );

        if (!$verification['valid'] || (int) $verification['user_id'] !== $userId) {
            return ['ok' => false, 'status' => 400, 'message' => (string) ($verification['reason'] ?? 'Invalid or expired OTP.')];
        }

        $this->users->updatePassword($userId, Security::hashPassword($newPassword));
        $this->repo->recordPasswordChange($userId, 'settings_otp', $ip, $userAgent);
        Mailer::sendAccountNoticeEmail(
            (string) $authUser['email'],
            (string) $authUser['full_name'],
            'PrepOS Password Changed',
            'Your PrepOS password was updated',
            'Your account password was changed via Settings OTP verification.'
        );

        return [
            'ok' => true,
            'status' => 200,
            'message' => 'Password changed successfully.',
            'data' => ['password_history' => $this->repo->getPasswordChangeHistory($userId)],
        ];
    }
}
