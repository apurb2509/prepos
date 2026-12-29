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

        $fullName = trim((string) ($input['full_name'] ?? ''));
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
        if ($phone !== '' && !preg_match('/^[+\d\s()-]{7,20}$/', $phone)) {
            $errors['phone'] = 'Please enter a valid phone number.';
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

