<?php

declare(strict_types=1);

namespace PrepOS\Helpers;

final class Response
{
    /**
     * @param array<string, mixed> $meta
     */
    public static function json(bool $success, mixed $data = null, string $message = 'OK', int $status = 200, array $meta = []): void
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('X-Content-Type-Options: nosniff');
        header('X-Frame-Options: DENY');

        $payload = [
            'success' => $success,
            'data' => $data,
            'message' => $message,
        ];

        if ($meta !== []) {
            $payload['meta'] = $meta;
        }

        echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    /**
     * @param array<string, string> $errors
     */
    public static function validationError(array $errors, string $message = 'Validation failed'): void
    {
        self::json(false, ['errors' => $errors], $message, 422);
    }
}

