<?php

declare(strict_types=1);

namespace PrepOS\Services;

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
    ) {
    }

    public function getAll(int $userId, int $currentSessionId): array
    {
        $bundle = $this->repo->getProfileAndSettings($userId);
        $user = $this->users->findById($userId);
        $sessions = $this->sessions->listActiveForUser($userId);

        foreach ($sessions as &$session) {
            $session['is_current'] = ((int) $session['id'] === $currentSessionId);
        }

        return [
            'user' => $user,
            'profile' => $bundle['profile'],
            'settings' => $bundle['settings'],
            'sessions' => $sessions,
        ];
    }

    public function changePassword(int $userId, string $currentPassword, string $newPassword): array
    {
        $user = $this->users->findByIdentifier((string) ($this->users->findById($userId)['email'] ?? ''));
        if ($user === null || !Security::verifyPassword($currentPassword, (string) $user['password_hash'])) {
            return ['ok' => false, 'status' => 400, 'message' => 'Current password is incorrect.'];
        }

        if (strlen($newPassword) < 8) {
            return ['ok' => false, 'status' => 422, 'message' => 'New password must be at least 8 characters.'];
        }

        $this->users->updatePassword($userId, Security::hashPassword($newPassword));
        return ['ok' => true, 'status' => 200, 'message' => 'Password changed successfully.'];
    }
}

