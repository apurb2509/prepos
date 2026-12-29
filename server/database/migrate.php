<?php

declare(strict_types=1);

require_once __DIR__ . '/../app/bootstrap.php';

use PrepOS\Helpers\Database;

$db = Database::connection();

$files = glob(__DIR__ . '/migrations/*.sql');
if ($files === false) {
    fwrite(STDERR, "No migration files found.\n");
    exit(1);
}
sort($files);

$db->exec(
    'CREATE TABLE IF NOT EXISTS migrations (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        migration VARCHAR(255) NOT NULL UNIQUE,
        applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
);

$appliedStmt = $db->query('SELECT migration FROM migrations');
$applied = array_flip($appliedStmt->fetchAll(PDO::FETCH_COLUMN));

foreach ($files as $file) {
    $name = basename($file);
    if (isset($applied[$name])) {
        echo "Skipping already applied migration: {$name}\n";
        continue;
    }

    $sql = file_get_contents($file);
    if ($sql === false) {
        fwrite(STDERR, "Failed reading {$name}\n");
        exit(1);
    }

    echo "Applying migration: {$name}...\n";
    $db->exec($sql);

    $insert = $db->prepare('INSERT INTO migrations (migration) VALUES (:name)');
    $insert->execute(['name' => $name]);
    echo "Applied {$name}.\n";
}

echo "All migrations are up to date.\n";

