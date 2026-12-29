<?php

declare(strict_types=1);

require_once __DIR__ . '/../app/bootstrap.php';

use PrepOS\Services\DsaCourseImporter;

$workbookPath = $argv[1] ?? DsaCourseImporter::defaultWorkbookPath();

$summary = DsaCourseImporter::importIntoDatabase($workbookPath);

echo sprintf(
    "Imported '%s' (slug: %s): %d weeks, %d days, %d questions.\n",
    $summary['title'],
    $summary['slug'],
    $summary['total_weeks'],
    $summary['total_days'],
    $summary['total_questions']
);

