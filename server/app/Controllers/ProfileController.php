<?php

declare(strict_types=1);

namespace PrepOS\Controllers;

use PrepOS\Helpers\Request;
use PrepOS\Helpers\Response;
use PrepOS\Helpers\Security;
use PrepOS\Repositories\SessionRepository;
use PrepOS\Services\ProfileService;

final class ProfileController
{
    public function __construct(
        private readonly ProfileService $service = new ProfileService(),
    ) {
    }

    public function showPublic(Request $request, string $username): void
    {
        $viewerId = null;
        $token = $request->bearerToken();
        if ($token !== null) {
            $session = (new SessionRepository())->findValidByTokenHash(Security::hashToken($token));
            if ($session !== null && isset($session['user_id'])) {
                $viewerId = (int) $session['user_id'];
            }
        }

        $query = $request->query();
        $range = trim((string) ($query['range'] ?? 'week'));

        $profile = $this->service->getPublicProfile($username, $range, $viewerId);
        if ($profile === null) {
            Response::json(false, null, 'User profile not found.', 404);
            return;
        }

        Response::json(true, $profile, 'Profile loaded.');
    }

    public function saveQr(Request $request): void
    {
        $userId = (int) ($request->authUser['id'] ?? 0);
        $body = $request->json();
        $svg = (string) ($body['qr_svg'] ?? '');

        try {
            $saved = $this->service->saveOneTimeQrSvg($userId, $svg);
            Response::json(true, ['saved' => $saved], $saved ? 'Profile QR saved.' : 'Profile QR already exists.');
        } catch (\InvalidArgumentException $e) {
            Response::json(false, null, $e->getMessage(), 422);
        }
    }
}

