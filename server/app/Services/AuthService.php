<?php

declare(strict_types=1);

namespace PrepOS\Services;

use PrepOS\Helpers\Config;
use PrepOS\Helpers\Mailer;
use PrepOS\Helpers\Security;
use PrepOS\Repositories\OtpRepository;
use PrepOS\Repositories\SessionRepository;
use PrepOS\Repositories\SettingsRepository;
use PrepOS\Repositories\UserRepository;

final class AuthService
{
    public function __construct(
        private readonly UserRepository $users = new UserRepository(),
        private readonly SessionRepository $sessions = new SessionRepository(),
        private readonly OtpRepository $otps = new OtpRepository(),
        private readonly SettingsRepository $settings = new SettingsRepository(),
    ) {
    }

    public function register(array $input, string $ip, string $userAgent): array
    {
        $conflict = $this->users->existsByEmailOrUsername((string) $input['email'], (string) $input['username']);
        if ($conflict !== null) {
            return [
                'ok' => false,
                'status' => 409,
                'message' => ucfirst($conflict) . ' is already registered.',
            ];
        }

        $firstName = trim((string) ($input['first_name'] ?? ''));
        $lastName = trim((string) ($input['last_name'] ?? ''));
        $fullName = trim((string) ($input['full_name'] ?? trim($firstName . ' ' . $lastName)));

        $securityAnswer = strtolower(trim((string) ($input['security_answer'] ?? '')));
        $avatarUrl = is_string($input['avatar_url'] ?? null) && str_starts_with((string) $input['avatar_url'], 'data:image/')
            ? (string) $input['avatar_url']
            : null;

        $userId = $this->users->createWithDefaults([
            'full_name' => Security::sanitizeText($fullName, 120),
            'username' => trim((string) $input['username']),
            'email' => trim((string) $input['email']),
            'phone' => trim((string) ($input['phone'] ?? '')),
            'gender' => $input['gender'] ?? null,
            'dob' => trim((string) ($input['dob'] ?? '')),
            'password_hash' => Security::hashPassword((string) $input['password']),
            'security_question' => Security::sanitizeText((string) ($input['security_question'] ?? ''), 255),
            'security_answer_hash' => $securityAnswer !== '' ? Security::hashPassword($securityAnswer) : null,
            'terms_accepted' => !empty($input['terms_accepted']),
            'avatar_url' => $avatarUrl,
        ]);

        return $this->issueSessionForUser($userId, false, $ip, $userAgent, 'Account created successfully.');
    }

    public function login(string $identifier, string $password, bool $rememberMe, string $ip, string $userAgent): array
    {
        $maxAttempts = (int) Config::get('app', 'security.login_max_attempts', 5);
        $lockMinutes = (int) Config::get('app', 'security.login_lockout_minutes', 15);

        if ($this->otps->countRecentLoginFailures($identifier, $ip, $lockMinutes) >= $maxAttempts) {
            return [
                'ok' => false,
                'status' => 429,
                'message' => "Too many failed login attempts. Please try again in {$lockMinutes} minutes.",
            ];
        }

        $user = $this->users->findByIdentifier($identifier);
        if ($user === null || !Security::verifyPassword($password, (string) $user['password_hash'])) {
            $this->otps->recordLoginAttempt($identifier, $ip, false);
            return [
                'ok' => false,
                'status' => 401,
                'message' => 'Invalid credentials.',
            ];
        }

        if ($user['status'] !== 'active') {
            return [
                'ok' => false,
                'status' => 403,
                'message' => 'Account is currently locked or suspended.',
            ];
        }

        $this->otps->recordLoginAttempt($identifier, $ip, true);
        $this->users->markLastLogin((int) $user['id']);

        return $this->issueSessionForUser((int) $user['id'], $rememberMe, $ip, $userAgent, 'Signed in successfully.');
    }

    public function requestPasswordOtp(string $identifier): array
    {
        $user = $this->users->findByIdentifier($identifier);
        if ($user === null) {
            return [
                'ok' => true,
                'status' => 200,
                'message' => 'If an account matches that email or username, a 6-digit recovery OTP has been issued.',
            ];
        }

        $cooldown = (int) Config::get('app', 'security.otp_resend_cooldown_seconds', 60);
        $latest = $this->otps->latestOtp((int) $user['id'], 'password_reset');
        if ($latest !== null && (time() - strtotime((string) $latest['created_at'])) < $cooldown) {
            return [
                'ok' => false,
                'status' => 429,
                'message' => "Please wait {$cooldown} seconds before requesting another OTP.",
            ];
        }

        $otp = Security::generateOtp();
        $expiry = (int) Config::get('app', 'security.otp_expiry_minutes', 5);
        $maxAttempts = (int) Config::get('app', 'security.otp_max_attempts', 5);

        $this->otps->createOtp(
            (int) $user['id'],
            'email',
            'password_reset',
            Security::hashToken($otp),
            $expiry,
            $maxAttempts
        );

        Mailer::send(
            (string) $user['email'],
            (string) $user['full_name'],
            'PrepOS Password Recovery Code',
            "Your PrepOS 6-digit password reset code is: {$otp}\n\nThis code expires in {$expiry} minutes."
        );

        $maskedEmail = Security::maskEmail((string) $user['email']);
        $isDev = Config::get('app', 'env', 'development') === 'development';
        $data = ['masked_email' => $maskedEmail];
        if ($isDev) {
            $data['dev_otp_preview'] = $otp;
        }

        return [
            'ok' => true,
            'status' => 200,
            'message' => "OTP sent to the registered email {$maskedEmail}.",
            'data' => $data,
        ];
    }

    public function verifyPasswordOtp(string $identifier, string $otp): array
    {
        $user = $this->users->findByIdentifier($identifier);
        if ($user === null) {
            return ['ok' => false, 'status' => 400, 'message' => 'Invalid or expired OTP.'];
        }

        $record = $this->otps->latestOtp((int) $user['id'], 'password_reset');
        if ($record === null || $record['used_at'] !== null || strtotime((string) $record['expires_at']) <= time()) {
            return ['ok' => false, 'status' => 400, 'message' => 'OTP expired or already used.'];
        }

        if ((int) $record['attempts'] >= (int) $record['max_attempts']) {
            return ['ok' => false, 'status' => 429, 'message' => 'Maximum OTP verification attempts exceeded.'];
        }

        if (!hash_equals((string) $record['otp_hash'], Security::hashToken($otp))) {
            $this->otps->incrementAttempts((int) $record['id']);
            return ['ok' => false, 'status' => 400, 'message' => 'Incorrect OTP code.'];
        }

        $recoveryToken = Security::randomToken(24);
        $this->otps->storeRecoveryToken((int) $record['id'], Security::hashToken($recoveryToken));

        return [
            'ok' => true,
            'status' => 200,
            'message' => 'OTP verified.',
            'data' => ['recovery_token' => $recoveryToken],
        ];
    }

    public function resetPassword(string $recoveryToken, string $newPassword): array
    {
        if (strlen($newPassword) < 8) {
            return ['ok' => false, 'status' => 422, 'message' => 'Password must be at least 8 characters.'];
        }

        $record = $this->otps->findByRecoveryToken(Security::hashToken($recoveryToken));
        if ($record === null) {
            return ['ok' => false, 'status' => 400, 'message' => 'Invalid or expired recovery token.'];
        }

        $this->users->updatePassword((int) $record['user_id'], Security::hashPassword($newPassword));
        $this->otps->markUsed((int) $record['id']);

        return ['ok' => true, 'status' => 200, 'message' => 'Password updated. You may now sign in.'];
    }

    private function issueSessionForUser(int $userId, bool $rememberMe, string $ip, string $userAgent, string $message): array
    {
        $rawToken = Security::randomToken(32);
        $csrfToken = Security::randomToken(24);
        $hours = $rememberMe
            ? ((int) Config::get('app', 'security.remember_lifetime_days', 30)) * 24
            : (int) Config::get('app', 'security.session_lifetime_hours', 24);

        $expiresAt = date('Y-m-d H:i:s', time() + ($hours * 3600));
        $this->sessions->create([
            'user_id' => $userId,
            'token_hash' => Security::hashToken($rawToken),
            'csrf_token' => $csrfToken,
            'ip_address' => $ip,
            'user_agent' => $userAgent,
            'remember_me' => $rememberMe,
            'expires_at' => $expiresAt,
        ]);

        $user = $this->users->findById($userId);
        $profileSettings = $this->settings->getProfileAndSettings($userId);

        return [
            'ok' => true,
            'status' => 200,
            'message' => $message,
            'cookie_token' => $rawToken,
            'csrf_token' => $csrfToken,
            'expires_ts' => time() + ($hours * 3600),
            'data' => [
                'token' => $rawToken,
                'csrf_token' => $csrfToken,
                'user' => $user,
                'profile' => $profileSettings['profile'],
                'settings' => $profileSettings['settings'],
            ],
        ];
    }
}

