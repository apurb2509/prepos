<?php

declare(strict_types=1);

namespace PrepOS\Controllers;

use PrepOS\Helpers\Request;
use PrepOS\Helpers\Response;
use PrepOS\Helpers\Security;
use PrepOS\Repositories\SessionRepository;
use PrepOS\Repositories\SettingsRepository;
use PrepOS\Services\AuthService;
use PrepOS\Validators\AuthValidator;

final class AuthController
{
    private AuthService $auth;

    public function __construct()
    {
        $this->auth = new AuthService();
    }

    public function csrf(): void
    {
        $token = $_COOKIE['prepos_csrf'] ?? Security::randomToken(24);
        $this->setCookie('prepos_csrf', $token, time() + 86400, false);
        Response::json(true, ['csrf_token' => $token], 'CSRF token issued.');
    }

    public function register(Request $request): void
    {
        $input = $request->json();
        $errors = AuthValidator::validateRegister($input);
        if ($errors !== []) {
            Response::validationError($errors);
            return;
        }

        $result = $this->auth->register($input, $request->ip(), $request->userAgent());
        Response::json($result['ok'], $result['data'] ?? null, $result['message'], $result['status']);
    }

    public function verifyEmailOtp(Request $request): void
    {
        $input = $request->json();
        $challengeToken = trim((string) ($input['challenge_token'] ?? ''));
        $otpCode = trim((string) ($input['otp'] ?? ''));

        if ($challengeToken === '' || !preg_match('/^\d{6}$/', $otpCode)) {
            Response::validationError(['otp' => 'Please enter the 6-digit OTP code.']);
            return;
        }

        $result = $this->auth->verifyEmailOtp($challengeToken, $otpCode, $request->ip(), $request->userAgent());
        if (!$result['ok']) {
            Response::json(false, null, $result['message'], $result['status']);
            return;
        }

        $this->setAuthCookies($result);
        Response::json(true, $result['data'], $result['message'], 200);
    }

    public function resendEmailVerification(Request $request): void
    {
        $identifier = trim((string) ($request->json()['identifier'] ?? ''));
        if ($identifier === '') {
            Response::validationError(['identifier' => 'Email or username is required.']);
            return;
        }

        $result = $this->auth->resendEmailVerificationOtp($identifier, $request->ip(), $request->userAgent());
        Response::json($result['ok'], $result['data'] ?? null, $result['message'], $result['status']);
    }

    public function login(Request $request): void
    {
        $input = $request->json();
        $errors = AuthValidator::validateLogin($input);
        if ($errors !== []) {
            Response::validationError($errors);
            return;
        }

        $result = $this->auth->login(
            trim((string) $input['identifier']),
            (string) $input['password'],
            !empty($input['remember_me']),
            $request->ip(),
            $request->userAgent()
        );

        if (!$result['ok']) {
            Response::json(false, $result['data'] ?? null, $result['message'], $result['status']);
            return;
        }

        $this->setAuthCookies($result);
        Response::json(true, $result['data'], $result['message']);
    }

    public function logout(Request $request): void
    {
        if ($request->authSession !== null) {
            (new SessionRepository())->revoke((int) $request->authSession['id']);
        }
        $this->setCookie('prepos_session', '', time() - 3600, true);
        Response::json(true, null, 'Signed out successfully.');
    }

    public function me(Request $request): void
    {
        $user = $request->authUser;
        if ($user === null) {
            Response::json(false, null, 'Unauthorized.', 401);
            return;
        }

        $bundle = (new SettingsRepository())->getProfileAndSettings((int) $user['id']);
        Response::json(true, [
            'user' => $user,
            'profile' => $bundle['profile'],
            'settings' => $bundle['settings'],
            'csrf_token' => $request->authSession['csrf_token'] ?? null,
        ]);
    }

    public function forgotPassword(Request $request): void
    {
        $identifier = trim((string) ($request->json()['identifier'] ?? ''));
        if ($identifier === '') {
            Response::validationError(['identifier' => 'Email or username is required.']);
            return;
        }

        $res = $this->auth->requestPasswordOtp($identifier, $request->ip(), $request->userAgent());
        Response::json($res['ok'], $res['data'] ?? null, $res['message'], $res['status']);
    }

    public function verifyOtp(Request $request): void
    {
        $input = $request->json();
        $challengeToken = trim((string) ($input['challenge_token'] ?? ''));
        $otp = trim((string) ($input['otp'] ?? ''));

        if ($challengeToken === '' || !preg_match('/^\d{6}$/', $otp)) {
            Response::validationError(['otp' => 'Please enter your 6-digit OTP code.']);
            return;
        }

        $res = $this->auth->verifyPasswordOtp($challengeToken, $otp, $request->ip());
        Response::json($res['ok'], $res['data'] ?? null, $res['message'], $res['status']);
    }

    public function resetPassword(Request $request): void
    {
        $input = $request->json();
        $token = trim((string) ($input['recovery_token'] ?? ''));
        $password = (string) ($input['password'] ?? '');
        $confirm = (string) ($input['confirm_password'] ?? '');

        if ($token === '') {
            Response::validationError(['recovery_token' => 'Recovery token is required.']);
            return;
        }
        if ($password !== $confirm) {
            Response::validationError(['confirm_password' => 'Passwords do not match.']);
            return;
        }

        $res = $this->auth->resetPassword($token, $password, $request->ip(), $request->userAgent());
        Response::json($res['ok'], null, $res['message'], $res['status']);
    }

    public function checkUsername(Request $request): void
    {
        $username = trim((string) ($request->query()['username'] ?? ''));
        $res = $this->auth->checkUsernameAvailability($username);
        Response::json(true, $res);
    }

    public function setRememberPreference(Request $request): void
    {
        $userId = (int) $request->authUser['id'];
        $enabled = !empty($request->json()['enabled']);
        $res = $this->auth->setRememberLoginPreference($userId, $enabled);
        Response::json($res['ok'], $res['data'], $res['message'], $res['status']);
    }

    public function quickLogin(Request $request): void
    {
        $token = trim((string) ($request->json()['remember_token'] ?? ''));
        if ($token === '') {
            Response::validationError(['remember_token' => 'Remember token is required.']);
            return;
        }

        $res = $this->auth->quickLogin($token, $request->ip(), $request->userAgent());
        if (!$res['ok']) {
            Response::json(false, $res['data'] ?? null, $res['message'], $res['status']);
            return;
        }

        $this->setAuthCookies($res);
        Response::json(true, $res['data'], $res['message']);
    }

    private function setAuthCookies(array $result): void
    {
        $this->setCookie('prepos_session', (string) $result['cookie_token'], (int) $result['expires_ts'], true);
        $this->setCookie('prepos_csrf', (string) $result['csrf_token'], (int) $result['expires_ts'], false);
    }

    private function setCookie(string $name, string $value, int $expires, bool $httpOnly): void
    {
        $isHttps = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
        setcookie($name, $value, [
            'expires' => $expires,
            'path' => '/',
            'secure' => $isHttps,
            'httponly' => $httpOnly,
            'samesite' => 'Lax',
        ]);
    }
}
