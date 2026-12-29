<?php

declare(strict_types=1);

namespace PrepOS\Helpers;

final class Mailer
{
    public static function send(string $toEmail, string $toName, string $subject, string $body): bool
    {
        $smtp = Config::get('app', 'smtp', []);
        if (!is_array($smtp) || empty($smtp['enabled'])) {
            Logger::info('Email delivery skipped (SMTP disabled)', [
                'to' => $toEmail,
                'subject' => $subject,
            ]);
            return true;
        }

        if (class_exists('\\PHPMailer\\PHPMailer\\PHPMailer')) {
            try {
                $mail = new \PHPMailer\PHPMailer\PHPMailer(true);
                $mail->isSMTP();
                $mail->Host = (string) ($smtp['host'] ?? '');
                $mail->SMTPAuth = true;
                $mail->Username = (string) ($smtp['user'] ?? '');
                $mail->Password = (string) ($smtp['pass'] ?? '');
                $mail->SMTPSecure = (string) ($smtp['encryption'] ?? 'tls');
                $mail->Port = (int) ($smtp['port'] ?? 587);
                $mail->setFrom((string) ($smtp['from_email'] ?? 'noreply@prepos.local'), (string) ($smtp['from_name'] ?? 'PrepOS'));
                $mail->addAddress($toEmail, $toName);
                $mail->Subject = $subject;
                $mail->Body = $body;
                return $mail->send();
            } catch (\Throwable $e) {
                Logger::error('PHPMailer delivery failed', ['error' => $e->getMessage()]);
                return false;
            }
        }

        Logger::info('PHPMailer package not installed; email logged locally', [
            'to' => $toEmail,
            'subject' => $subject,
        ]);
        return true;
    }
}

