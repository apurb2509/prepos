<?php

declare(strict_types=1);

namespace PrepOS\Routes;

use PrepOS\Controllers\AuthController;
use PrepOS\Controllers\CoinController;
use PrepOS\Controllers\CompilerController;
use PrepOS\Controllers\ContestController;
use PrepOS\Controllers\DashboardController;
use PrepOS\Controllers\DsaController;
use PrepOS\Controllers\HealthController;
use PrepOS\Controllers\NotificationController;
use PrepOS\Controllers\ProfileController;
use PrepOS\Controllers\SettingsController;
use PrepOS\Helpers\Logger;
use PrepOS\Helpers\Request;
use PrepOS\Helpers\Response;
use PrepOS\Middleware\AuthMiddleware;
use PrepOS\Middleware\CsrfMiddleware;

final class Router
{
    public function dispatch(Request $request): void
    {
        $method = $request->method();
        $path = rtrim($request->path(), '/') ?: '/';

        try {
            if ($method === 'GET' && $path === '/api/health') {
                (new HealthController())->index();
                return;
            }

            if ($method === 'GET' && $path === '/api/auth/csrf') {
                (new AuthController())->csrf();
                return;
            }

            if ($method === 'GET' && $path === '/api/auth/check-username') {
                (new AuthController())->checkUsername($request);
                return;
            }

            if ($method === 'GET' && preg_match('#^/api/profiles/([a-zA-Z0-9_]{3,30})$#', $path, $matches)) {
                (new ProfileController())->showPublic($request, $matches[1]);
                return;
            }

            // Public Auth POST routes (CSRF verified via cookie/header double-submit)
            if ($method === 'POST' && $path === '/api/auth/register') {
                if (CsrfMiddleware::verify($request)) {
                    (new AuthController())->register($request);
                }
                return;
            }

            if ($method === 'POST' && $path === '/api/auth/verify-email-otp') {
                if (CsrfMiddleware::verify($request)) {
                    (new AuthController())->verifyEmailOtp($request);
                }
                return;
            }

            if ($method === 'POST' && $path === '/api/auth/resend-verification') {
                if (CsrfMiddleware::verify($request)) {
                    (new AuthController())->resendEmailVerification($request);
                }
                return;
            }

            if ($method === 'POST' && $path === '/api/auth/login') {
                if (CsrfMiddleware::verify($request)) {
                    (new AuthController())->login($request);
                }
                return;
            }

            if ($method === 'POST' && $path === '/api/auth/quick-login') {
                if (CsrfMiddleware::verify($request)) {
                    (new AuthController())->quickLogin($request);
                }
                return;
            }

            if ($method === 'POST' && $path === '/api/auth/forgot-password') {
                if (CsrfMiddleware::verify($request)) {
                    (new AuthController())->forgotPassword($request);
                }
                return;
            }

            if ($method === 'POST' && $path === '/api/auth/verify-otp') {
                if (CsrfMiddleware::verify($request)) {
                    (new AuthController())->verifyOtp($request);
                }
                return;
            }

            if ($method === 'POST' && $path === '/api/auth/reset-password') {
                if (CsrfMiddleware::verify($request)) {
                    (new AuthController())->resetPassword($request);
                }
                return;
            }

            // Protected Routes
            if (!str_starts_with($path, '/api/')) {
                Response::json(false, null, 'Not found.', 404);
                return;
            }

            if (!AuthMiddleware::requireAuth($request)) {
                return;
            }

            if (!CsrfMiddleware::verify($request)) {
                return;
            }

            if ($method === 'GET' && $path === '/api/auth/me') {
                (new AuthController())->me($request);
                return;
            }

            if ($method === 'POST' && $path === '/api/auth/logout') {
                (new AuthController())->logout($request);
                return;
            }

            if ($method === 'POST' && $path === '/api/auth/remember-me') {
                (new AuthController())->setRememberPreference($request);
                return;
            }

            if ($method === 'GET' && $path === '/api/dashboard') {
                (new DashboardController())->index($request);
                return;
            }

            if ($method === 'GET' && $path === '/api/dashboard/streak') {
                (new DashboardController())->streakHeatmap($request);
                return;
            }

            if ($method === 'POST' && $path === '/api/dashboard/tasks') {
                (new DashboardController())->addTask($request);
                return;
            }

            if ($method === 'PATCH' && preg_match('#^/api/dashboard/tasks/(\d+)/toggle$#', $path, $matches)) {
                (new DashboardController())->toggleTask($request, (int) $matches[1]);
                return;
            }

            if ($method === 'GET' && $path === '/api/settings') {
                (new SettingsController())->index($request);
                return;
            }

            if ($method === 'GET' && $path === '/api/settings/check-username') {
                (new SettingsController())->checkUsername($request);
                return;
            }

            if ($method === 'PUT' && $path === '/api/settings/profile') {
                (new SettingsController())->updateProfile($request);
                return;
            }

            if ($method === 'PUT' && $path === '/api/settings/preferences') {
                (new SettingsController())->updatePreferences($request);
                return;
            }

            if ($method === 'PUT' && $path === '/api/settings/password') {
                (new SettingsController())->updatePassword($request);
                return;
            }

            if ($method === 'POST' && $path === '/api/settings/password/request-otp') {
                (new SettingsController())->requestPasswordOtp($request);
                return;
            }

            if ($method === 'POST' && $path === '/api/settings/password/confirm') {
                (new SettingsController())->confirmPasswordOtp($request);
                return;
            }

            if ($method === 'DELETE' && $path === '/api/settings/sessions') {
                (new SettingsController())->logoutOtherSessions($request);
                return;
            }

            if ($method === 'GET' && $path === '/api/settings/export') {
                (new SettingsController())->exportData($request);
                return;
            }

            if ($method === 'GET' && $path === '/api/dsa/course') {
                (new DsaController())->courseOverview($request);
                return;
            }

            if ($method === 'POST' && $path === '/api/dsa/course/start') {
                (new DsaController())->startCourse($request);
                return;
            }

            if ($method === 'POST' && $path === '/api/dsa/course/deregister') {
                (new DsaController())->deregisterCourse($request);
                return;
            }

            if ($method === 'GET' && $path === '/api/dsa/course/day') {
                (new DsaController())->courseDay($request);
                return;
            }

            if ($method === 'POST' && $path === '/api/dsa/course/import') {
                (new DsaController())->importWorkbook($request);
                return;
            }

            if ($method === 'GET' && $path === '/api/dsa/questions') {
                (new DsaController())->listQuestions($request);
                return;
            }

            if ($method === 'POST' && $path === '/api/dsa/questions') {
                (new DsaController())->addQuestions($request);
                return;
            }

            if ($method === 'GET' && preg_match('#^/api/dsa/questions/(\d+)$#', $path, $matches)) {
                (new DsaController())->showQuestion($request, (int) $matches[1]);
                return;
            }

            if ($method === 'PATCH' && preg_match('#^/api/dsa/questions/(\d+)$#', $path, $matches)) {
                (new DsaController())->updateQuestion($request, (int) $matches[1]);
                return;
            }

            if ($method === 'POST' && preg_match('#^/api/dsa/questions/(\d+)/submit$#', $path, $matches)) {
                (new DsaController())->submitQuestion($request, (int) $matches[1]);
                return;
            }

            if ($method === 'GET' && $path === '/api/compiler/status') {
                (new CompilerController())->status();
                return;
            }

            if ($method === 'POST' && $path === '/api/compiler/run') {
                (new CompilerController())->run($request);
                return;
            }

            if ($method === 'POST' && $path === '/api/compiler/evaluate') {
                (new CompilerController())->evaluate($request);
                return;
            }

            if ($method === 'GET' && $path === '/api/contests') {
                (new ContestController())->index($request);
                return;
            }

            if ($method === 'POST' && $path === '/api/contests/sync') {
                (new ContestController())->sync($request);
                return;
            }

            if ($method === 'GET' && $path === '/api/notifications') {
                (new NotificationController())->index($request);
                return;
            }

            if ($method === 'PATCH' && preg_match('#^/api/notifications/(\d+)/read$#', $path, $matches)) {
                (new NotificationController())->markRead($request, (int) $matches[1]);
                return;
            }

            if ($method === 'POST' && $path === '/api/notifications/read-all') {
                (new NotificationController())->markAllRead($request);
                return;
            }

            if ($method === 'GET' && $path === '/api/coins') {
                (new CoinController())->index($request);
                return;
            }

            if ($method === 'POST' && $path === '/api/profile/qr') {
                (new ProfileController())->saveQr($request);
                return;
            }

            Response::json(false, null, 'Endpoint not found.', 404);
        } catch (\Throwable $e) {
            Logger::error('Unhandled API exception', ['path' => $path, 'error' => $e->getMessage()]);
            Response::json(false, null, 'An unexpected server error occurred.', 500);
        }
    }
}

