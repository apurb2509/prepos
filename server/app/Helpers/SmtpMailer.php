<?php

declare(strict_types=1);

namespace PrepOS\Helpers;

use RuntimeException;

/**
 * Zero-dependency PHP SMTP client supporting STARTTLS (587), SMTPS/SSL (465),
 * and plain local SMTP (1025) for free SMTP providers (Gmail App Password, Brevo, Mailpit).
 */
final class SmtpMailer
{
    public static function send(
        string $host,
        int $port,
        string $encryption,
        string $username,
        string $password,
        string $fromEmail,
        string $fromName,
        string $toEmail,
        string $toName,
        string $subject,
        string $htmlBody,
        string $plainBody
    ): void {
        if ($host === '') {
            throw new RuntimeException('SMTP host is not configured.');
        }

        $remote = $encryption === 'ssl' ? "ssl://{$host}:{$port}" : "tcp://{$host}:{$port}";
        $socket = @stream_socket_client($remote, $errno, $errstr, 15, STREAM_CLIENT_CONNECT);
        if ($socket === false) {
            throw new RuntimeException("SMTP connection failed ({$errno}): {$errstr}");
        }

        stream_set_timeout($socket, 15);

        try {
            self::expectCode($socket, 220);
            self::command($socket, 'EHLO prepos.local', 250);

            if ($encryption === 'tls') {
                self::command($socket, 'STARTTLS', 220);
                $cryptoEnabled = stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT);
                if ($cryptoEnabled !== true) {
                    throw new RuntimeException('Failed to establish TLS encryption with SMTP server.');
                }
                self::command($socket, 'EHLO prepos.local', 250);
            }

            if ($username !== '' && $password !== '') {
                self::command($socket, 'AUTH LOGIN', 334);
                self::command($socket, base64_encode($username), 334);
                self::command($socket, base64_encode($password), 235);
            }

            self::command($socket, "MAIL FROM:<{$fromEmail}>", 250);
            self::command($socket, "RCPT TO:<{$toEmail}>", 250);
            self::command($socket, 'DATA', 354);

            $boundary = 'prepos_' . bin2hex(random_bytes(12));
            $encodedSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
            $safeFromName = self::sanitizeHeader($fromName);
            $safeToName = self::sanitizeHeader($toName);

            $message = implode("\r\n", [
                'Date: ' . date(DATE_RFC2822),
                "From: \"{$safeFromName}\" <{$fromEmail}>",
                "To: \"{$safeToName}\" <{$toEmail}>",
                "Subject: {$encodedSubject}",
                'MIME-Version: 1.0',
                "Content-Type: multipart/alternative; boundary=\"{$boundary}\"",
                '',
                "--{$boundary}",
                'Content-Type: text/plain; charset=UTF-8',
                'Content-Transfer-Encoding: base64',
                '',
                chunk_split(base64_encode($plainBody)),
                "--{$boundary}",
                'Content-Type: text/html; charset=UTF-8',
                'Content-Transfer-Encoding: base64',
                '',
                chunk_split(base64_encode($htmlBody)),
                "--{$boundary}--",
                '.',
            ]);

            fwrite($socket, $message . "\r\n");
            self::expectCode($socket, 250);
            self::command($socket, 'QUIT', 221);
        } finally {
            fclose($socket);
        }
    }

    /**
     * @param resource $socket
     */
    private static function command($socket, string $cmd, int $expectedCode): void
    {
        fwrite($socket, $cmd . "\r\n");
        self::expectCode($socket, $expectedCode);
    }

    /**
     * @param resource $socket
     */
    private static function expectCode($socket, int $expectedCode): void
    {
        $response = '';
        while (($line = fgets($socket, 515)) !== false) {
            $response .= $line;
            if (strlen($line) < 4 || $line[3] === ' ') {
                break;
            }
        }

        $actualCode = (int) substr($response, 0, 3);
        if ($actualCode !== $expectedCode) {
            throw new RuntimeException("Unexpected SMTP response (expected {$expectedCode}, got {$actualCode}): " . trim($response));
        }
    }

    private static function sanitizeHeader(string $value): string
    {
        return str_replace(["\r", "\n", '"'], '', trim($value));
    }
}

