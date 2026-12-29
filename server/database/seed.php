<?php

declare(strict_types=1);

require_once __DIR__ . '/../app/bootstrap.php';

use PrepOS\Helpers\Database;

$db = Database::connection();
$files = glob(__DIR__ . '/seeds/*.php');
if ($files === false) {
    echo "No seed files found.\n";
    exit(0);
}
sort($files);

foreach ($files as $file) {
    echo 'Running seed: ' . basename($file) . "...\n";
    $seeder = require $file;
    if (is_callable($seeder)) {
        $seeder($db);
    }
}

echo "Database seeding complete.\n";

