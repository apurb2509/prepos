<?php

declare(strict_types=1);

namespace PrepOS\Controllers;

use PrepOS\Helpers\Request;
use PrepOS\Helpers\Response;
use PrepOS\Repositories\NotificationRepository;
use PrepOS\Repositories\SettingsRepository;
use PrepOS\Services\ContestFeedService;
use PrepOS\Services\PosCoinService;

final class NotificationController
{
    public function __construct(
        private readonly NotificationRepository $repo = new NotificationRepository(),
        private readonly ContestFeedService $contests = new ContestFeedService(),
    ) {
    }

    public function index(Request $request): void
    {
        $user = $request->authUser ?? [];
        $userId = (int) ($user['id'] ?? 0);

        // Ensure upcoming <=24h CP contest reminders & any daily skip penalties are synced
        $this->contests->syncIfStaleOrForced(false);
        $this->contests->generateOneDayReminders($userId);

        $prefs = (new SettingsRepository())->getProfileAndSettings($userId);
        $tz = (string) ($prefs['settings']['timezone'] ?? 'Asia/Kolkata');
        (new PosCoinService())->reconcileDailyExercisePenalties($userId, $tz);

        $items = $this->repo->listForUser($userId, 50);
        $unread = $this->repo->unreadCount($userId);

        Response::json(true, [
            'notifications' => array_map(static fn (array $n): array => [
                'id' => (int) $n['id'],
                'title' => (string) $n['title'],
                'body' => (string) $n['body'],
                'link_url' => $n['link_url'] ?? null,
                'type' => (string) $n['type'],
                'is_read' => (int) $n['is_read'] === 1,
                'created_at' => (string) $n['created_at'],
            ], $items),
            'unread_count' => $unread,
        ], 'Notifications loaded.');
    }

    public function markRead(Request $request, int $id): void
    {
        $user = $request->authUser ?? [];
        $this->repo->markRead((int) ($user['id'] ?? 0), $id);
        Response::json(true, null, 'Notification marked as read.');
    }

    public function markAllRead(Request $request): void
    {
        $user = $request->authUser ?? [];
        $this->repo->markAllRead((int) ($user['id'] ?? 0));
        Response::json(true, null, 'All notifications marked as read.');
    }
}

