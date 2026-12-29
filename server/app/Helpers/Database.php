<?php

declare(strict_types=1);

namespace PrepOS\Helpers;

use PDO;
use PDOException;
use RuntimeException;

final class Database
{
    private static ?PDO $instance = null;

    public static function connection(): PDO
    {
        if (self::$instance instanceof PDO) {
            return self::$instance;
        }

        $cfg = Config::get('database');
        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=%s',
            $cfg['host'],
            $cfg['port'],
            $cfg['database'],
            $cfg['charset']
        );

        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ];

        $sslEnabled = !empty($cfg['ssl']) || !empty($cfg['ssl_ca']);
        if ($sslEnabled && defined('PDO::MYSQL_ATTR_SSL_CA')) {
            $caPath = trim((string) ($cfg['ssl_ca'] ?? ''));
            if ($caPath === '') {
                $phpCa = ini_get('openssl.cafile') ?: ini_get('curl.cainfo');
                $caPath = is_string($phpCa) && is_file($phpCa) ? $phpCa : '';
            }
            if ($caPath !== '') {
                $options[PDO::MYSQL_ATTR_SSL_CA] = $caPath;
                if (defined('PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT')) {
                    $options[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = (bool) ($cfg['ssl_verify'] ?? true);
                }
            } else {
                $options[PDO::MYSQL_ATTR_SSL_CA] = true;
                if (defined('PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT')) {
                    $options[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = false;
                }
            }
        }

        try {
            self::$instance = new PDO($dsn, $cfg['username'], $cfg['password'], $options);
        } catch (PDOException $e) {
            throw new RuntimeException('Database connection failed: ' . $e->getMessage(), 500, $e);
        }

        return self::$instance;
    }

    public static function setConnection(?PDO $pdo): void
    {
        self::$instance = $pdo;
    }
}

