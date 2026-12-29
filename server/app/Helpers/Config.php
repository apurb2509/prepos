<?php

declare(strict_types=1);

namespace PrepOS\Helpers;

final class Config
{
    /** @var array<string, mixed> */
    private static array $cache = [];

    public static function get(string $file, ?string $key = null, mixed $default = null): mixed
    {
        if (!isset(self::$cache[$file])) {
            $path = __DIR__ . '/../../config/' . $file . '.php';
            self::$cache[$file] = is_file($path) ? require $path : [];
        }

        if ($key === null) {
            return self::$cache[$file];
        }

        $segments = explode('.', $key);
        $current = self::$cache[$file];
        foreach ($segments as $segment) {
            if (!is_array($current) || !array_key_exists($segment, $current)) {
                return $default;
            }
            $current = $current[$segment];
        }

        return $current;
    }
}

