<?php

declare(strict_types=1);

namespace PrepOS\Helpers;

final class Mailer
{
    public static function sendOtpEmail(
        string $toEmail,
        string $toName,
        string $otpCode,
        string $purpose,
        int $expiryMinutes
    ): bool {
        $isVerification = $purpose === 'email_verify';
        $subject = $isVerification
            ? 'Verify your PrepOS email address'
            : 'PrepOS Password Recovery Code';

        $heading = $isVerification ? 'Verify your PrepOS account' : 'Reset your PrepOS password';
        $actionNote = $isVerification
            ? 'Enter this 6-digit verification code to activate your PrepOS workspace:'
            : 'Enter this 6-digit code to verify your password reset request:';

        $plainBody = "{$heading}\n\n{$actionNote}\n\nCode: {$otpCode}\n\nThis code expires in {$expiryMinutes} minutes. If you did not request this, you can safely ignore this email.";

        $safeName = htmlspecialchars($toName, ENT_QUOTES, 'UTF-8');
        $htmlBody = <<<HTML
<!doctype html>
<html>
  <body style="font-family: Inter, Segoe UI, Arial, sans-serif; background:#F7F8FC; padding:24px; color:#172033;">
    <div style="max-width:480px; margin:0 auto; background:#FFFFFF; border:1px solid #E5E7EB; border-radius:16px; padding:28px;">
      <h2 style="margin:0 0 8px; color:#12165c; font-size:20px;">{$heading}</h2>
      <p style="margin:0 0 18px; font-size:14px; color:#475569;">Hi {$safeName}, {$actionNote}</p>
      <div style="background:#EEF2FF; border:1px solid #C7D2FE; border-radius:12px; padding:16px; text-align:center; letter-spacing:8px; font-size:28px; font-weight:700; color:#12165c; font-family:monospace;">
        {$otpCode}
      </div>
      <p style="margin:18px 0 0; font-size:12px; color:#64748B;">
        Expires in {$expiryMinutes} minutes. Never share this code with anyone.
      </p>
    </div>
  </body>
</html>
HTML;

        return self::send($toEmail, $toName, $subject, $plainBody, $htmlBody);
    }

    public static function send(
        string $toEmail,
        string $toName,
        string $subject,
        string $plainBody,
        ?string $htmlBody = null
    ): bool {
        $smtp = Config::get('app', 'smtp', []);
        if (!is_array($smtp) || empty($smtp['enabled'])) {
            Logger::info('Email delivery skipped (SMTP_ENABLED=false)', [
                'to' => Security::maskEmail($toEmail),
                'subject' => $subject,
            ]);
            return true;
        }

        $html = $htmlBody ?? nl2br(htmlspecialchars($plainBody, ENT_QUOTES, 'UTF-8'));

        if (class_exists('\\PHPMailer\\PHPMailer\\PHPMailer')) {
            try {
                $mail = new \PHPMailer\PHPMailer\PHPMailer(true);
                $mail->isSMTP();
                $mail->Host = (string) ($smtp['host'] ?? '');
                $mail->SMTPAuth = !empty($smtp['user']);
                $mail->Username = (string) ($smtp['user'] ?? '');
                $mail->Password = (string) ($smtp['pass'] ?? '');
                $mail->SMTPSecure = (string) ($smtp['encryption'] ?? 'tls');
                $mail->Port = (int) ($smtp['port'] ?? 587);
                $mail->setFrom((string) ($smtp['from_email'] ?? 'noreply@prepos.local'), (string) ($smtp['from_name'] ?? 'PrepOS'));
                $mail->addAddress($toEmail, $toName);
                $mail->isHTML(true);
                $mail->Subject = $subject;
                $mail->Body = $html;
                $mail->AltBody = $plainBody;
                return $mail->send();
            } catch (\Throwable $e) {
                Logger::error('PHPMailer delivery failed', ['error' => $e->getMessage()]);
                return false;
            }
        }

        try {
            SmtpMailer::send(
                (string) ($smtp['host'] ?? ''),
                (int) ($smtp['port'] ?? 587),
                (string) ($smtp['encryption'] ?? 'tls'),
                (string) ($smtp['user'] ?? ''),
                (string) ($smtp['pass'] ?? ''),
                (string) ($smtp['from_email'] ?? 'noreply@prepos.local'),
                (string) ($smtp['from_name'] ?? 'PrepOS'),
                $toEmail,
                $toName,
                $subject,
                $html,
                $plainBody
            );
            return true;
        } catch (\Throwable $e) {
            Logger::error('Built-in SMTP delivery failed', ['error' => $e->getMessage()]);
            return false;
        }
    }
}
