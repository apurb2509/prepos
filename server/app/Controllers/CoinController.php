<?php

declare(strict_types=1);

namespace PrepOS\Controllers;

use PrepOS\Helpers\Request;
use PrepOS\Helpers\Response;
use PrepOS\Repositories\SettingsRepository;
use PrepOS\Services\PosCoinService;

final class CoinController
{
    public function index(Request $request): void
    {
        $userId = (int) ($request->authUser['id'] ?? 0);
        $prefs = (new SettingsRepository())->getProfileAndSettings($userId);
        $tz = (string) ($prefs['settings']['timezone'] ?? 'Asia/Kolkata');

        $query = $request->query();
        $page = isset($query['page']) && is_numeric($query['page']) ? (int) $query['page'] : 1;
        $limit = isset($query['limit']) && is_numeric($query['limit']) ? (int) $query['limit'] : 10;

        $summary = (new PosCoinService())->getWalletSummary($userId, $tz, $page, $limit);
        Response::json(true, $summary, 'POS Coins loaded.');
    }
}

