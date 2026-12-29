<?php

declare(strict_types=1);

namespace PrepOS\Middleware;

use PrepOS\Helpers\Request;
use PrepOS\Helpers\Response;

final class CsrfMiddleware
{
    public static function verify(Request $request): bool
    {
        if (in_array($request->method(), ['GET', 'HEAD', 'OPTIONS'], true)) {
            return true;
        }

        $headerToken = $request->header('X-CSRF-Token');
        $cookieToken = $_COOKIE['prepos_csrf'] ?? null;

        if ($request->authSession !== null) {
            $expected = (string) ($request->authSession['csrf_token'] ?? '');
            if ($headerToken === null || !hash_equals($expected, $headerToken)) {
                Response::json(false, null, 'Invalid CSRF token.', 403);
                return false;
            }
            return true;
        }

        if ($cookieToken !== null && $headerToken !== null && hash_equals($cookieToken, $headerToken)) {
            return true;
        }

        Response::json(false, null, 'Missing or invalid CSRF token.', 403);
        return false;
    }
}

