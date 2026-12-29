<?php

declare(strict_types=1);

namespace PrepOS\Controllers;

use PrepOS\Helpers\Request;
use PrepOS\Helpers\Response;
use PrepOS\Services\ContestFeedService;

final class ContestController
{
    public function __construct(
        private readonly ContestFeedService $service = new ContestFeedService(),
    ) {
    }

    public function index(Request $request): void
    {
        $user = $request->authUser ?? [];
        $query = $request->query();
        $platform = trim((string) ($query['platform'] ?? ''));
        $filter = $platform !== '' ? strtolower($platform) : null;

        $data = $this->service->getContests($filter, (int) ($user['id'] ?? 0), false);
        Response::json(true, $data, 'CP contests fetched.');
    }

    public function sync(Request $request): void
    {
        $user = $request->authUser ?? [];
        $query = $request->query();
        $platform = trim((string) ($query['platform'] ?? ''));
        $filter = $platform !== '' ? strtolower($platform) : null;

        $data = $this->service->getContests($filter, (int) ($user['id'] ?? 0), true);
        Response::json(true, $data, 'CP contests synced from all platforms.');
    }
}

