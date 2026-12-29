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
        $isPasswordChange = $purpose === 'password_change';
        $subject = $isVerification
            ? 'Verify your PrepOS email address'
            : ($isPasswordChange ? 'PrepOS Password Change Verification Code' : 'PrepOS Password Recovery Code');

        $heading = $isVerification
            ? 'Verify your PrepOS account'
            : ($isPasswordChange ? 'Confirm your password change' : 'Reset your PrepOS password');
        $actionNote = $isVerification
            ? 'Enter this 6-digit verification code to activate your PrepOS workspace:'
            : ($isPasswordChange
                ? 'Enter this 6-digit code in Settings to confirm updating your password:'
                : 'Enter this 6-digit code to verify your password reset request:');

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

    public static function sendWelcomeEmail(string $toEmail, string $firstName): bool
    {
        $cleanName = trim($firstName) !== '' ? trim($firstName) : 'Learner';
        $safeName = htmlspecialchars($cleanName, ENT_QUOTES, 'UTF-8');
        $subject = 'Welcome to PrepOS — Prepare, Practice, Perform!';
        $plainBody = "Hi {$cleanName},\n\nWelcome to PrepOS! Your account is verified and ready.\n\n"
            . "What you get with PrepOS:\n"
            . "• 12-Phase Daily 3-Question DSA Engine (Easy, Medium, Hard cadence)\n"
            . "• Offline Native Python 3, Java & C++17 IDE with 30+ Test Cases\n"
            . "• 3-Day Timed Assessments & Placement Readiness Analytics\n"
            . "• Unified Calendar, CS Fundamentals & Productivity Workspace\n\n"
            . "Wishing you all the very best on your placement preparation journey!\n\n— Team PrepOS";

        $htmlBody = <<<HTML
<!doctype html>
<html>
  <body style="font-family: Inter, Segoe UI, Arial, sans-serif; background:#F7F8FC; padding:24px; color:#172033;">
    <div style="max-width:520px; margin:0 auto; background:#FFFFFF; border:1px solid #E5E7EB; border-radius:16px; padding:28px;">
      <h2 style="margin:0 0 8px; color:#12165c; font-size:22px;">Welcome to PrepOS, {$safeName}!</h2>
      <p style="margin:0 0 14px; font-size:14px; color:#475569;">
        Your email has been verified and your workspace is officially ready. Here is what awaits you inside PrepOS:
      </p>
      <ul style="margin:0 0 18px; padding-left:18px; font-size:13px; color:#1E293B; line-height:1.7;">
        <li><strong>12-Phase Daily 3-Question DSA Engine</strong> — Balanced Easy, Medium, and Hard practice every day.</li>
        <li><strong>Offline Code Runner &amp; 30+ Test Cases</strong> — Instant Python 3, Java, and C++17 evaluation.</li>
        <li><strong>3-Day Timed Exams &amp; CS Fundamentals</strong> — Measure interview readiness cleanly.</li>
        <li><strong>Calendar, Habits &amp; Placement Tracker</strong> — Everything organized in one workspace.</li>
      </ul>
      <p style="margin:0; font-size:14px; font-weight:600; color:#12165c;">
        Wishing you discipline, consistency, and great success on your preparation journey!
      </p>
    </div>
  </body>
</html>
HTML;

        return self::send($toEmail, $cleanName, $subject, $plainBody, $htmlBody);
    }

    public static function sendAccountNoticeEmail(
        string $toEmail,
        string $toName,
        string $subject,
        string $headline,
        string $detailText
    ): bool {
        $safeName = htmlspecialchars($toName, ENT_QUOTES, 'UTF-8');
        $safeHeadline = htmlspecialchars($headline, ENT_QUOTES, 'UTF-8');
        $safeDetail = htmlspecialchars($detailText, ENT_QUOTES, 'UTF-8');
        $plainBody = "Hi {$toName},\n\n{$headline}\n{$detailText}\n\nTimestamp (UTC): " . gmdate('Y-m-d H:i:s') . "\n\n— PrepOS Security";

        $htmlBody = <<<HTML
<!doctype html>
<html>
  <body style="font-family: Inter, Segoe UI, Arial, sans-serif; background:#F7F8FC; padding:24px; color:#172033;">
    <div style="max-width:480px; margin:0 auto; background:#FFFFFF; border:1px solid #E5E7EB; border-radius:16px; padding:28px;">
      <h2 style="margin:0 0 8px; color:#12165c; font-size:19px;">{$safeHeadline}</h2>
      <p style="margin:0 0 12px; font-size:14px; color:#475569;">Hi {$safeName},</p>
      <p style="margin:0 0 16px; font-size:14px; color:#1E293B;">{$safeDetail}</p>
      <p style="margin:0; font-size:12px; color:#64748B;">If you did not perform this change, please reset your password immediately.</p>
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
