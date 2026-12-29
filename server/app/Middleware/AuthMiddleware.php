<?php

declare(strict_types=1);

namespace PrepOS\Middleware;

use PrepOS\Helpers\Request;
use PrepOS\Helpers\Response;
use PrepOS\Helpers\Security;
use PrepOS\Repositories\SessionRepository;
use PrepOS\Repositories\UserRepository;

final class AuthMiddleware
{
    public static function requireAuth(Request $request): bool
    {
        $token = $request->bearerToken();
        if ($token === null) {
            Response::json(false, null, 'Authentication required.', 401);
            return false;
        }

        $sessionRepo = new SessionRepository();
        $session = $sessionRepo->findValidByTokenHash(Security::hashToken($token));
        if ($session === null) {
            Response::json(false, null, 'Session expired or invalid.', 401);
            return false;
        }

        $userRepo = new UserRepository();
        $user = $userRepo->findById((int) $session['user_id']);
        if ($user === null || $user['status'] !== 'active') {
            Response::json(false, null, 'Account is unavailable.', 403);
            return false;
        }

        $sessionRepo->touch((int) $session['id']);
        $request->authUser = $user;
        $request->authSession = $session;
        return true;
    }
}

