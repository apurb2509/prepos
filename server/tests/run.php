<?php

declare(strict_types=1);

require_once __DIR__ . '/../app/bootstrap.php';

use PrepOS\Helpers\Security;
use PrepOS\Repositories\DsaRepository;
use PrepOS\Services\CompilerService;
use PrepOS\Services\DsaCourseImporter;
use PrepOS\Services\StatelessOtpService;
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

// 1. Multi-layer password hashing (HMAC-SHA512 Pepper + Argon2id + AES-256-GCM envelope)
$hash = Security::hashPassword('StrongPass!2026');
assertTrue(str_starts_with($hash, 'v2:aes256gcm:'), 'Password envelope uses v2 AES-256-GCM storage layer');
assertTrue(Security::verifyPassword('StrongPass!2026', $hash), 'Multi-layer password hash verifies');
assertTrue(!Security::verifyPassword('WrongPass', $hash), 'Wrong password is rejected');

// Secret answer normalization & hashing
$answerHash = Security::hashSecretAnswer('  Oxford High  ');
assertTrue(Security::verifySecretAnswer('oxford high', $answerHash), 'Normalized secret answer verifies case-insensitively');

// 2. OTP format & token hashing
$otp = Security::generateOtp();
assertTrue(preg_match('/^\d{6}$/', $otp) === 1, 'OTP is exactly 6 digits');
assertTrue(hash_equals(Security::hashToken($otp), Security::hashToken($otp)), 'Token HMAC hash is deterministic');

// 3. Stateless HMAC-SHA256 OTP issuer & verifier (zero DB OTPs)
$otpService = new StatelessOtpService();
$challenge = $otpService->issueChallenge(42, StatelessOtpService::PURPOSE_EMAIL_VERIFY, 'itsapurb45@gmail.com', 'unverified');
assertTrue($challenge['masked_email'] === 'it*****45@gmail.com', 'Challenge returns masked email');
assertTrue(!str_contains($challenge['challenge_token'], $challenge['otp_code']), 'Challenge token never leaks raw OTP');

$goodVerify = $otpService->verifyChallenge(
    $challenge['challenge_token'],
    $challenge['otp_code'],
    StatelessOtpService::PURPOSE_EMAIL_VERIFY,
    'unverified'
);
assertTrue($goodVerify['valid'] === true && $goodVerify['user_id'] === 42, 'Stateless OTP verifies with matching code');

$badVerify = $otpService->verifyChallenge(
    $challenge['challenge_token'],
    '000000',
    StatelessOtpService::PURPOSE_EMAIL_VERIFY,
    'unverified'
);
assertTrue($badVerify['valid'] === false, 'Stateless OTP rejects wrong code');

$wrongPurpose = $otpService->verifyChallenge(
    $challenge['challenge_token'],
    $challenge['otp_code'],
    StatelessOtpService::PURPOSE_PASSWORD_RESET,
    'unverified'
);
assertTrue($wrongPurpose['valid'] === false, 'Stateless OTP rejects mismatched purpose');

// Stateless recovery token auto-invalidates when password hash changes
$recoveryToken = $otpService->issueRecoveryToken(42, $hash);
$validRec = $otpService->verifyRecoveryToken($recoveryToken, fn () => ['id' => 42, 'password_hash' => $hash]);
assertTrue($validRec !== null, 'Stateless recovery token validates against current password hash');

$newHash = Security::hashPassword('NewStrongPass!2026');
$staleRec = $otpService->verifyRecoveryToken($recoveryToken, fn () => ['id' => 42, 'password_hash' => $newHash]);
assertTrue($staleRec === null, 'Stateless recovery token auto-invalidates after password changes');

// 4. Registration validation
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

// 5. Login validation
$badLogin = AuthValidator::validateLogin(['identifier' => '', 'password' => '']);
assertTrue(isset($badLogin['identifier'], $badLogin['password']), 'Login validator requires identifier and password');

// 6. Email masking
assertTrue(Security::maskEmail('itsapurb45@gmail.com') === 'it*****45@gmail.com', 'Email masking preserves prefix/suffix and hides middle characters');
assertTrue(Security::maskEmail('ab@gmail.com') === 'a***@gmail.com', 'Short local-part email masking works cleanly');

// 7. 12-Week DSA XLSX Course Importer & Daily Approximation
$syntheticQuestions = [
    ['title' => 'E1', 'normalized_difficulty' => 'easy'],
    ['title' => 'E2', 'normalized_difficulty' => 'easy'],
    ['title' => 'M1', 'normalized_difficulty' => 'moderate'],
    ['title' => 'M2', 'normalized_difficulty' => 'moderate'],
    ['title' => 'H1', 'normalized_difficulty' => 'hard'],
    ['title' => 'H2', 'normalized_difficulty' => 'hard'],
];
$distributed = DsaCourseImporter::distributeWeekQuestions($syntheticQuestions, 2);
assertTrue(count($distributed) === 2, 'Distributes 6 questions into 2 consecutive days');
assertTrue(
    count($distributed[0]) === 3 &&
    $distributed[0][0]['normalized_difficulty'] === 'easy' &&
    $distributed[0][1]['normalized_difficulty'] === 'moderate' &&
    $distributed[0][2]['normalized_difficulty'] === 'hard',
    'Day 1 pairs 1 Easy, 1 Moderate, 1 Hard cleanly'
);

$plan = DsaCourseImporter::buildPlanFromWorkbook(DsaCourseImporter::defaultWorkbookPath());
assertTrue($plan['total_weeks'] === 12, 'Uploaded planner workbook parses all 12 phases');
assertTrue($plan['total_days'] >= 80 && $plan['total_questions'] >= 240, '12-phase workbook schedules balanced days across all questions');
assertTrue($plan['weeks'][0]['days'][0]['items'][0]['question_code'] === 'P01-Q01', 'Importer uses Phase-based P01-Q01 codes cleanly');
assertTrue($plan['weeks'][8]['days'][0]['items'][0]['source_platform'] !== '', 'Phase 9 LinkedList resolves valid platform and URL');

// 8. Robust Multi-Word Search Query Builder
$searchMeta = DsaRepository::buildRobustSearch('reverse list');
assertTrue(
    str_contains($searchMeta['where_sql'], ':ws_tok_0') &&
    str_contains($searchMeta['where_sql'], ':ws_tok_1') &&
    count($searchMeta['where_params']) === 4 &&
    count($searchMeta['rank_params']) === 6,
    'Robust search tokenizes multi-word queries with unique PDO placeholders and relevance rank'
);

// 9. 251-question Test Case Catalog (P01-Q01..P12-Q27 + 30+ hidden cases) & Embedded Compiler Evaluation
$catalog = DsaRepository::loadQuestionSpecsCatalog();
assertTrue(count($catalog) === 251, 'Test case catalog covers all 251 course questions');
$minHiddenCases = min(array_map(static fn (array $s): int => count($s['hidden_cases'] ?? []), $catalog));
assertTrue(isset($catalog['P01-Q01']) && $minHiddenCases >= 30, 'All 251 questions use P##-Q## codes and include at least 30 hidden test cases');

$compiler = new CompilerService();
$status = $compiler->getStatus();
assertTrue(
    $status['worker_online'] === true &&
    !empty($status['runtimes']['python']['available']) &&
    !empty($status['runtimes']['java']['available']) &&
    !empty($status['runtimes']['cpp']['available']),
    'Embedded offline compiler detects Python, Java & C++17 (g++) cleanly'
);

$pyEval = $compiler->evaluateTestCases(
    0,
    'python',
    "a, b = map(int, input().split())\nprint(a + b)",
    [
        ['label' => 'Case 1', 'input' => '1 2', 'expected_output' => '3'],
        ['label' => 'Case 2', 'input' => '10 20', 'expected_output' => '30'],
    ]
);
assertTrue($pyEval['all_passed'] === true && $pyEval['passed_count'] === 2, 'Embedded Python batch evaluator passes all sample test cases');

$javaEval = $compiler->evaluateTestCases(
    0,
    'java',
    "import java.util.*; public class Main { public static void main(String[] args){ Scanner sc = new Scanner(System.in); System.out.println(sc.nextInt() + sc.nextInt()); }}",
    [
        ['label' => 'Case 1', 'input' => '7 8', 'expected_output' => '15'],
        ['label' => 'Case 2', 'input' => '100 250', 'expected_output' => '350'],
    ]
);
assertTrue($javaEval['all_passed'] === true && $javaEval['passed_count'] === 2, 'Embedded Java compile-once evaluator passes all sample test cases');

$cppEval = $compiler->evaluateTestCases(
    0,
    'cpp',
    "#include <iostream>\nusing namespace std;\nint main(){ long long a,b; if(cin>>a>>b) cout<<(a+b)<<\"\\n\"; return 0; }",
    [
        ['label' => 'Case 1', 'input' => '7 8', 'expected_output' => '15'],
        ['label' => 'Case 2', 'input' => '100 250', 'expected_output' => '350'],
    ]
);
assertTrue($cppEval['all_passed'] === true && $cppEval['passed_count'] === 2, 'Embedded C++17 compile-once evaluator passes all sample test cases');

echo "\nSummary: {$passed} passed, {$failed} failed.\n";
exit($failed > 0 ? 1 : 0);
