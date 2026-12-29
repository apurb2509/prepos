<?php

declare(strict_types=1);

require_once __DIR__ . '/../app/bootstrap.php';

use PrepOS\Helpers\Security;
use PrepOS\Validators\AuthValidator;

$passed = 0;
$failed = 0;

function assertTrue(bool $condition, string $label): void
{
    global $passed, $failed;
    if ($condition) {
        $passed++;
        echo "[PASS] {$label}\n";
    } else {
        $failed++;
        echo "[FAIL] {$label}\n";
    }
}

// 1. Security password hashing & verification
$hash = Security::hashPassword('StrongPass!2026');
assertTrue(Security::verifyPassword('StrongPass!2026', $hash), 'Argon2id/bcrypt password hash verifies');
assertTrue(!Security::verifyPassword('WrongPass', $hash), 'Wrong password is rejected');

// 2. OTP format & token hashing
$otp = Security::generateOtp();
assertTrue(preg_match('/^\d{6}$/', $otp) === 1, 'OTP is exactly 6 digits');
assertTrue(hash_equals(Security::hashToken($otp), Security::hashToken($otp)), 'Token HMAC hash is deterministic');

// 3. Registration validation
$badReg = AuthValidator::validateRegister([
    'full_name' => 'A',
    'username' => 'ab',
    'email' => 'not-an-email',
    'password' => '123',
    'confirm_password' => '456',
]);
assertTrue(isset($badReg['full_name'], $badReg['username'], $badReg['email'], $badReg['password'], $badReg['confirm_password']), 'Registration validator catches invalid fields');

$goodReg = AuthValidator::validateRegister([
    'full_name' => 'Apurb Baba',
    'username' => 'apurb_dev',
    'email' => 'apurb@example.com',
    'phone' => '+91 9876543210',
    'password' => 'SecurePass#2026',
    'confirm_password' => 'SecurePass#2026',
]);
assertTrue($goodReg === [], 'Valid registration payload passes validation');

// 4. Login validation
$badLogin = AuthValidator::validateLogin(['identifier' => '', 'password' => '']);
assertTrue(isset($badLogin['identifier'], $badLogin['password']), 'Login validator requires identifier and password');

// 5. Email masking for OTP recovery
assertTrue(Security::maskEmail('itsapurb45@gmail.com') === 'it*****45@gmail.com', 'Email masking preserves prefix/suffix and hides middle characters');
assertTrue(Security::maskEmail('ab@gmail.com') === 'a***@gmail.com', 'Short local-part email masking works cleanly');

echo "\nSummary: {$passed} passed, {$failed} failed.\n";
exit($failed > 0 ? 1 : 0);

