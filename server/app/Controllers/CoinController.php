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

        $summary = (new PosCoinService())->getWalletSummary($userId, $tz);
        Response::json(true, $summary, 'POS Coins loaded.');
    }
}

