<?php

declare(strict_types=1);

namespace PrepOS\Validators;

final class AuthValidator
{
    /**
     * @param array<string, mixed> $input
     * @return array<string, string>
     */
    public static function validateRegister(array $input): array
    {
        $errors = [];

        $firstName = trim((string) ($input['first_name'] ?? ''));
        $lastName = trim((string) ($input['last_name'] ?? ''));
        $fullName = trim((string) ($input['full_name'] ?? trim($firstName . ' ' . $lastName)));

        if (strlen($fullName) < 2 || strlen($fullName) > 120) {
            $errors['full_name'] = 'Full name must be between 2 and 120 characters.';
        }

        $username = trim((string) ($input['username'] ?? ''));
        if (!preg_match('/^[a-zA-Z0-9_]{3,30}$/', $username)) {
            $errors['username'] = 'Username must be 3-30 characters (letters, numbers, underscores).';
        }

        $email = trim((string) ($input['email'] ?? ''));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $errors['email'] = 'Please enter a valid email address.';
        }

        $phone = trim((string) ($input['phone'] ?? ''));
        if ($phone !== '' && !preg_match('/^[+\d\s()-]{7,24}$/', $phone)) {
            $errors['phone'] = 'Please enter a valid phone number.';
        }

        $gender = $input['gender'] ?? null;
        if ($gender !== null && !in_array($gender, ['M', 'F', 'Others'], true)) {
            $errors['gender'] = 'Invalid gender selection.';
        }

        if (array_key_exists('dob', $input) && trim((string) $input['dob']) !== '') {
            $dob = trim((string) $input['dob']);
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $dob) || strtotime($dob) === false || $dob > date('Y-m-d')) {
                $errors['dob'] = 'Please enter a valid date of birth.';
            }
        }

        if (array_key_exists('security_question', $input)) {
            $sq = trim((string) $input['security_question']);
            $sa = trim((string) ($input['security_answer'] ?? ''));
            if ($sq === '') {
                $errors['security_question'] = 'Please select a security question.';
            }
            if (strlen($sa) < 2) {
                $errors['security_answer'] = 'Security answer is required.';
            }
        }

        if (array_key_exists('terms_accepted', $input) && empty($input['terms_accepted'])) {
            $errors['terms_accepted'] = 'You must agree to the PrepOS Terms & Conditions.';
        }

        $password = (string) ($input['password'] ?? '');
        if (strlen($password) < 8) {
            $errors['password'] = 'Password must be at least 8 characters long.';
        }

        $confirm = (string) ($input['confirm_password'] ?? '');
        if ($password !== $confirm) {
            $errors['confirm_password'] = 'Passwords do not match.';
        }

        return $errors;
    }

    /**
     * @param array<string, mixed> $input
     * @return array<string, string>
     */
    public static function validateLogin(array $input): array
    {
        $errors = [];
        if (trim((string) ($input['identifier'] ?? '')) === '') {
            $errors['identifier'] = 'Email or username is required.';
        }
        if ((string) ($input['password'] ?? '') === '') {
            $errors['password'] = 'Password is required.';
        }
        return $errors;
    }
}

