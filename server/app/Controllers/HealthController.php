<?php

declare(strict_types=1);

namespace PrepOS\Controllers;

use PrepOS\Helpers\Database;
use PrepOS\Helpers\Response;

final class HealthController
{
    public function index(): void
    {
        $dbStatus = 'disconnected';
        try {
            Database::connection()->query('SELECT 1');
            $dbStatus = 'connected';
        } catch (\Throwable) {
            $dbStatus = 'unavailable';
        }

        Response::json(true, [
            'service' => 'PrepOS API',
            'php_version' => PHP_VERSION,
            'database' => $dbStatus,
            'timestamp' => date(DATE_ATOM),
        ], 'PrepOS API is running.');
    }
}

