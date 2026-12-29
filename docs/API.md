# PrepOS REST API Reference

Base URL: `/api`
Response format:
```json
{
  "success": true,
  "data": {},
  "message": "OK",
  "meta": {}
}
```

## Implemented Foundation Endpoints (Phase 1)
- `GET /api/health` — API & DB health check
- `GET /api/auth/csrf` — Issue CSRF token
- `POST /api/auth/register` — Register user (Pepper + Argon2id + AES-256-GCM hashing) and issue stateless email verification OTP
- `POST /api/auth/verify-email-otp` — Verify stateless 6-digit registration OTP and establish session
- `POST /api/auth/resend-verification` — Resend email verification OTP (cooldown enforced)
- `POST /api/auth/login` — Authenticate with email or username, supports `remember_me`
- `POST /api/auth/logout` — Revoke current session
- `GET /api/auth/me` — Current authenticated user, profile, and settings
- `POST /api/auth/forgot-password` — Generate stateless 6-digit HMAC OTP (5-min expiry, cooldown) and return `masked_email` + `challenge_token`
- `POST /api/auth/verify-otp` — Verify stateless OTP challenge and issue single-use recovery token
- `POST /api/auth/reset-password` — Reset password using recovery token
- `GET /api/dashboard` — Live DB-backed welcome stats, metrics, checklist, and charts
- `POST /api/dashboard/tasks` — Add task to today's checklist
- `PATCH /api/dashboard/tasks/{id}/toggle` — Toggle task completion
- `GET /api/settings` — Fetch profile, settings, and active sessions
- `PUT /api/settings/profile` — Update user profile
- `PUT /api/settings/preferences` — Update appearance, DSA, exam, calendar, and notification settings
- `PUT /api/settings/password` — Change password
- `DELETE /api/settings/sessions` — Logout all other sessions
- `GET /api/settings/export` — Export account data (JSON or CSV)

