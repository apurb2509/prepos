<?php

declare(strict_types=1);

namespace PrepOS\Services;

use PrepOS\Helpers\Config;
use PrepOS\Helpers\Mailer;
use PrepOS\Helpers\Security;
use PrepOS\Repositories\RateLimitRepository;
use PrepOS\Repositories\SessionRepository;
use PrepOS\Repositories\SettingsRepository;
use PrepOS\Repositories\UserRepository;

final class AuthService
{
    public function __construct(
        private readonly UserRepository $users = new UserRepository(),
        private readonly SessionRepository $sessions = new SessionRepository(),
        private readonly RateLimitRepository $rateLimits = new RateLimitRepository(),
        private readonly SettingsRepository $settings = new SettingsRepository(),
        private readonly StatelessOtpService $otpService = new StatelessOtpService(),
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

        $firstName = Security::sanitizeText((string) ($input['first_name'] ?? ''), 60);
        $lastName = Security::sanitizeText((string) ($input['last_name'] ?? ''), 60);
        $fullName = trim((string) ($input['full_name'] ?? trim($firstName . ' ' . $lastName)));
        $phoneCountryCode = Security::sanitizeText((string) ($input['country_code'] ?? ''), 10);
        $phoneNumber = Security::sanitizeText((string) ($input['phone_number'] ?? ''), 25);
        $combinedPhone = trim((string) ($input['phone'] ?? trim($phoneCountryCode . ' ' . $phoneNumber)));

        $securityAnswer = trim((string) ($input['security_answer'] ?? ''));
        $avatarUrl = is_string($input['avatar_url'] ?? null) && str_starts_with((string) $input['avatar_url'], 'data:image/')
            ? (string) $input['avatar_url']
            : null;

        $email = strtolower(trim((string) $input['email']));

        $userId = $this->users->createWithDefaults([
            'first_name' => $firstName !== '' ? $firstName : null,
            'last_name' => $lastName !== '' ? $lastName : null,
            'full_name' => Security::sanitizeText($fullName, 120),
            'username' => trim((string) $input['username']),
            'email' => $email,
            'phone_country_code' => $phoneCountryCode !== '' ? $phoneCountryCode : null,
            'phone_number' => $phoneNumber !== '' ? $phoneNumber : null,
            'phone' => $combinedPhone,
            'gender' => $input['gender'] ?? null,
            'dob' => trim((string) ($input['dob'] ?? '')),
            'password_hash' => Security::hashPassword((string) $input['password']),
            'security_question' => Security::sanitizeText((string) ($input['security_question'] ?? ''), 255),
            'security_answer_hash' => $securityAnswer !== '' ? Security::hashSecretAnswer($securityAnswer) : null,
            'terms_accepted' => !empty($input['terms_accepted']),
            'avatar_url' => $avatarUrl,
        ]);

        $this->rateLimits->recordAuditEvent($userId, 'user_registered', $ip, $userAgent);

        return $this->sendStatelessOtpChallenge(
            $userId,
            StatelessOtpService::PURPOSE_EMAIL_VERIFY,
            $email,
            $fullName,
            'unverified',
            $ip,
            201
        );
    }

    public function verifyEmailOtp(string $challengeToken, string $otpCode, string $ip, string $userAgent): array
    {
        $meta = $this->otpService->extractChallengeMeta($challengeToken);
        $nonceKey = (string) ($meta['nonce'] ?? $ip);
        $maxAttempts = (int) Config::get('app', 'security.otp_max_attempts', 5);
        $expirySeconds = ((int) Config::get('app', 'security.otp_expiry_minutes', 5)) * 60;

        $limit = $this->rateLimits->checkWindow('otp_verify', $nonceKey, $maxAttempts, $expirySeconds);
        if (!$limit['allowed']) {
            return [
                'ok' => false,
                'status' => 429,
                'message' => 'Maximum OTP verification attempts exceeded. Please request a new code.',
            ];
        }

        $verification = $this->otpService->verifyChallenge(
            $challengeToken,
            $otpCode,
            StatelessOtpService::PURPOSE_EMAIL_VERIFY,
            'unverified'
        );

        if (!$verification['valid']) {
            $this->rateLimits->incrementWindow('otp_verify', $nonceKey, $expirySeconds, $maxAttempts, $expirySeconds);
            return [
                'ok' => false,
                'status' => 400,
                'message' => (string) ($verification['reason'] ?? 'Invalid or expired OTP.'),
            ];
        }

        $userId = (int) $verification['user_id'];
        $user = $this->users->findAuthRecordById($userId);
        if ($user === null) {
            return ['ok' => false, 'status' => 404, 'message' => 'Account not found.'];
        }

        $this->users->markEmailVerified($userId);
        $this->rateLimits->clearWindow('otp_verify', $nonceKey);
        $this->rateLimits->recordAuditEvent($userId, 'email_verified', $ip, $userAgent);
        Mailer::sendWelcomeEmail((string) $user['email'], (string) ($user['first_name'] ?: $user['full_name']));

        return $this->issueSessionForUser($userId, false, $ip, $userAgent, 'Email verified and signed in.');
    }

    public function resendEmailVerificationOtp(string $identifier, string $ip, string $userAgent): array
    {
        $user = $this->users->findByIdentifier($identifier);
        if ($user === null) {
            return [
                'ok' => true,
                'status' => 200,
                'message' => 'If an unverified account matches, a new 6-digit OTP has been sent.',
            ];
        }

        if ($user['email_verified_at'] !== null) {
            return ['ok' => false, 'status' => 400, 'message' => 'Email is already verified. You can sign in.'];
        }

        $this->rateLimits->recordAuditEvent((int) $user['id'], 'email_verify_resent', $ip, $userAgent);

        return $this->sendStatelessOtpChallenge(
            (int) $user['id'],
            StatelessOtpService::PURPOSE_EMAIL_VERIFY,
            (string) $user['email'],
            (string) $user['full_name'],
            'unverified',
            $ip
        );
    }

    public function login(string $identifier, string $password, bool $rememberMe, string $ip, string $userAgent): array
    {
        $maxAttempts = (int) Config::get('app', 'security.login_max_attempts', 5);
        $lockMinutes = (int) Config::get('app', 'security.login_lockout_minutes', 15);

        if ($this->rateLimits->countRecentLoginFailures($identifier, $ip, $lockMinutes) >= $maxAttempts) {
            return [
                'ok' => false,
                'status' => 429,
                'message' => "Too many failed login attempts. Please try again in {$lockMinutes} minutes.",
            ];
        }

        $user = $this->users->findByIdentifier($identifier);
        if ($user === null || !Security::verifyPassword($password, (string) $user['password_hash'])) {
            $this->rateLimits->recordLoginAttempt($identifier, $ip, false);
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

        if ($user['email_verified_at'] === null) {
            $challenge = $this->sendStatelessOtpChallenge(
                (int) $user['id'],
                StatelessOtpService::PURPOSE_EMAIL_VERIFY,
                (string) $user['email'],
                (string) $user['full_name'],
                'unverified',
                $ip,
                403
            );
            $challenge['ok'] = false;
            $challenge['status'] = 403;
            $challenge['message'] = 'Please verify your email address before signing in. A 6-digit OTP was sent to ' . Security::maskEmail((string) $user['email']) . '.';
            $challenge['data'] = array_merge($challenge['data'] ?? [], ['verification_required' => true]);
            return $challenge;
        }

        $this->rateLimits->recordLoginAttempt($identifier, $ip, true);
        $this->users->markLastLogin((int) $user['id']);
        $this->rateLimits->recordAuditEvent((int) $user['id'], 'user_login', $ip, $userAgent);

        return $this->issueSessionForUser((int) $user['id'], $rememberMe, $ip, $userAgent, 'Signed in successfully.');
    }

    public function requestPasswordOtp(string $identifier, string $ip = '127.0.0.1', string $userAgent = ''): array
    {
        $user = $this->users->findByIdentifier($identifier);
        if ($user === null) {
            return [
                'ok' => true,
                'status' => 200,
                'message' => 'If an account matches that email or username, a 6-digit recovery OTP has been issued.',
            ];
        }

        $this->rateLimits->recordAuditEvent((int) $user['id'], 'password_otp_requested', $ip, $userAgent);
        $stateFingerprint = substr((string) $user['password_hash'], -20);

        return $this->sendStatelessOtpChallenge(
            (int) $user['id'],
            StatelessOtpService::PURPOSE_PASSWORD_RESET,
            (string) $user['email'],
            (string) $user['full_name'],
            $stateFingerprint,
            $ip
        );
    }

    public function verifyPasswordOtp(string $challengeToken, string $otpCode, string $ip = '127.0.0.1'): array
    {
        $meta = $this->otpService->extractChallengeMeta($challengeToken);
        $userId = (int) ($meta['uid'] ?? 0);
        $nonceKey = (string) ($meta['nonce'] ?? $ip);

        $maxAttempts = (int) Config::get('app', 'security.otp_max_attempts', 5);
        $expirySeconds = ((int) Config::get('app', 'security.otp_expiry_minutes', 5)) * 60;

        $limit = $this->rateLimits->checkWindow('otp_verify', $nonceKey, $maxAttempts, $expirySeconds);
        if (!$limit['allowed']) {
            return ['ok' => false, 'status' => 429, 'message' => 'Maximum OTP verification attempts exceeded.'];
        }

        $user = $userId > 0 ? $this->users->findAuthRecordById($userId) : null;
        if ($user === null) {
            return ['ok' => false, 'status' => 400, 'message' => 'Invalid or expired OTP challenge.'];
        }

        $stateFingerprint = substr((string) $user['password_hash'], -20);
        $verification = $this->otpService->verifyChallenge(
            $challengeToken,
            $otpCode,
            StatelessOtpService::PURPOSE_PASSWORD_RESET,
            $stateFingerprint
        );

        if (!$verification['valid']) {
            $this->rateLimits->incrementWindow('otp_verify', $nonceKey, $expirySeconds, $maxAttempts, $expirySeconds);
            return [
                'ok' => false,
                'status' => 400,
                'message' => (string) ($verification['reason'] ?? 'Incorrect OTP code.'),
            ];
        }

        $this->rateLimits->clearWindow('otp_verify', $nonceKey);
        $recoveryToken = $this->otpService->issueRecoveryToken($userId, (string) $user['password_hash']);

        return [
            'ok' => true,
            'status' => 200,
            'message' => 'OTP verified.',
            'data' => ['recovery_token' => $recoveryToken],
        ];
    }

    public function resetPassword(string $recoveryToken, string $newPassword, string $ip = '127.0.0.1', string $userAgent = ''): array
    {
        if (strlen($newPassword) < 8) {
            return ['ok' => false, 'status' => 422, 'message' => 'Password must be at least 8 characters.'];
        }

        $user = $this->otpService->verifyRecoveryToken(
            $recoveryToken,
            fn (int $uid): ?array => $this->users->findAuthRecordById($uid)
        );

        if ($user === null) {
            return ['ok' => false, 'status' => 400, 'message' => 'Invalid or expired recovery token.'];
        }

        $userId = (int) $user['id'];
        $this->users->updatePassword($userId, Security::hashPassword($newPassword));
        $this->settings->recordPasswordChange($userId, 'forgot_reset', $ip, $userAgent);
        $this->rateLimits->recordAuditEvent($userId, 'password_reset_completed', $ip, $userAgent);
        Mailer::sendAccountNoticeEmail(
            (string) $user['email'],
            (string) $user['full_name'],
            'PrepOS Password Reset Successful',
            'Your PrepOS password has been reset',
            'Your password was successfully reset via OTP recovery. You can now sign in with your new password.'
        );

        return ['ok' => true, 'status' => 200, 'message' => 'Password updated. You may now sign in.'];
    }

    public function setRememberLoginPreference(int $userId, bool $enabled): array
    {
        if (!$enabled) {
            $this->users->revokeRememberedLoginsForUser($userId);
            return [
                'ok' => true,
                'status' => 200,
                'message' => 'Trusted quick-login disabled.',
                'data' => ['remembered' => false, 'remember_token' => null],
            ];
        }

        $rawToken = $this->users->createRememberedLogin($userId, 30);
        $user = $this->users->findById($userId);
        $profileSettings = $this->settings->getProfileAndSettings($userId);

        return [
            'ok' => true,
            'status' => 200,
            'message' => 'Remember me enabled for passwordless next login.',
            'data' => [
                'remembered' => true,
                'remember_token' => $rawToken,
                'account' => [
                    'full_name' => $user['full_name'] ?? '',
                    'username' => $user['username'] ?? '',
                    'gender' => $user['gender'] ?? null,
                    'avatar_url' => $profileSettings['profile']['avatar_url'] ?? null,
                ],
            ],
        ];
    }

    public function quickLogin(string $rememberToken, string $ip, string $userAgent): array
    {
        $rateKey = 'quick_login_' . hash('sha256', $ip);
        if ($this->rateLimits->isBlocked('quick_login', $rateKey)) {
            return ['ok' => false, 'status' => 429, 'message' => 'Too many quick-login attempts. Please sign in normally.'];
        }

        $userId = $this->users->findUserIdByRememberToken($rememberToken);
        if ($userId === null) {
            $this->rateLimits->incrementWindow('quick_login', $rateKey, 300, 10, 600);
            return ['ok' => false, 'status' => 401, 'message' => 'Saved login session expired. Please enter your password.'];
        }

        $user = $this->users->findAuthRecordById($userId);
        if ($user === null || ($user['status'] ?? 'active') !== 'active' || empty($user['email_verified_at'])) {
            return ['ok' => false, 'status' => 403, 'message' => 'Account cannot use quick login. Please sign in normally.'];
        }

        $this->rateLimits->reset('quick_login', $rateKey);
        return $this->issueSessionForUser((int) $user['id'], true, $ip, $userAgent, 'Welcome back to PrepOS.');
    }

    public function checkUsernameAvailability(string $username): array
    {
        $clean = trim($username);
        if (!preg_match('/^[a-zA-Z0-9_]{3,30}$/', $clean)) {
            return [
                'valid' => false,
                'available' => false,
                'message' => '3-30 chars (letters, numbers, _)',
            ];
        }
        $available = $this->users->isUsernameAvailable($clean);
        return [
            'valid' => true,
            'available' => $available,
            'message' => $available ? 'Username available' : 'Username is already taken',
        ];
    }

    private function sendStatelessOtpChallenge(
        int $userId,
        string $purpose,
        string $email,
        string $fullName,
        string $stateFingerprint,
        string $ip,
        int $successStatus = 200
    ): array {
        $cooldownSeconds = (int) Config::get('app', 'security.otp_resend_cooldown_seconds', 60);
        $sendKey = "{$purpose}:{$userId}:{$ip}";
        $sendWindow = $this->rateLimits->checkWindow('otp_send', $sendKey, 1, $cooldownSeconds);
        if (!$sendWindow['allowed']) {
            return [
                'ok' => false,
                'status' => 429,
                'message' => "Please wait {$sendWindow['retry_after_seconds']} seconds before requesting another OTP.",
            ];
        }

        $challenge = $this->otpService->issueChallenge($userId, $purpose, $email, $stateFingerprint);
        $expiryMinutes = (int) Config::get('app', 'security.otp_expiry_minutes', 5);

        $sent = Mailer::sendOtpEmail($email, $fullName, $challenge['otp_code'], $purpose, $expiryMinutes);
        if (!$sent) {
            return [
                'ok' => false,
                'status' => 502,
                'message' => 'Could not deliver verification email. Check SMTP settings.',
            ];
        }

        $this->rateLimits->incrementWindow('otp_send', $sendKey, $cooldownSeconds, 1, $cooldownSeconds);

        $isDev = Config::get('app', 'env', 'development') === 'development';
        $responseData = [
            'verification_required' => true,
            'challenge_token' => $challenge['challenge_token'],
            'masked_email' => $challenge['masked_email'],
            'expires_in_seconds' => $challenge['expires_in_seconds'],
        ];
        if ($isDev) {
            $responseData['dev_otp_preview'] = $challenge['otp_code'];
        }

        return [
            'ok' => true,
            'status' => $successStatus,
            'message' => "OTP sent to the registered email {$challenge['masked_email']}.",
            'data' => $responseData,
        ];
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
