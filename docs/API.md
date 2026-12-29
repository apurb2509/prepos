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
- `GET /api/auth/check-username?username=...` — Live DB availability check for registration
- `POST /api/auth/login` — Authenticate with email or username, supports `remember_me`
- `POST /api/auth/quick-login` — Passwordless login via hashed trusted remember token
- `POST /api/auth/remember-me` — Enable/disable passwordless next-login token
- `POST /api/auth/logout` — Revoke current session
- `GET /api/auth/me` — Current authenticated user, profile, and settings
- `POST /api/auth/forgot-password` — Generate stateless 6-digit HMAC OTP (5-min expiry, cooldown) and return `masked_email` + `challenge_token`
- `POST /api/auth/verify-otp` — Verify stateless OTP challenge and issue single-use recovery token
- `POST /api/auth/reset-password` — Reset password using recovery token
- `GET /api/dashboard` — Live DB-backed welcome stats, dynamic daily completion %, current-month streak graph, metrics, checklist, and charts
- `GET /api/dashboard/streak?year=YYYY` — Full 12-month daily task-completion percentage heatmap for the requested year
- `POST /api/dashboard/tasks` — Add task to today's checklist
- `PATCH /api/dashboard/tasks/{id}/toggle` — Toggle task completion
- `GET /api/settings` — Fetch profile, settings, and active sessions
- `GET /api/settings/check-username?username=...` — Live DB username availability + one-time change eligibility check
- `PUT /api/settings/profile` — Update user profile, PFP avatar (set/replace/remove), and one-time username change (sends notice email)
- `PUT /api/settings/preferences` — Update appearance, DSA, exam, calendar, and notification settings
- `POST /api/settings/password/request-otp` — Send 6-digit email OTP to confirm password change in Settings
- `POST /api/settings/password/confirm` — Verify OTP, update password, log `password_change_history`, and send confirmation email
- `DELETE /api/settings/sessions` — Logout all other sessions
- `GET /api/settings/export` — Export account data (JSON or CSV)

## Implemented Phase 2 Endpoints (12-Week DSA Course & Question Library)
- `GET /api/dsa/course` — Load 12-week DSA course overview, weeks, Day `N` questions, prerequisites & study playlists
- `POST /api/dsa/course/start` — Start (or restart) user journey (`started_date` = today = **Day 1**) and materialize course questions
- `GET /api/dsa/course/day?day=N` — Fetch Day `N`'s approximated Easy / Medium / Hard questions
- `POST /api/dsa/course/import` — Upload `.xlsx` weekly DSA workbook (`multipart/form-data`), save under `server/storage/uploads/planners/`, parse & enroll Day 1
- `GET /api/dsa/questions` — Server-side paginated & filtered Question Library (`difficulty`, `status`, `topic`, `platform`, `week`, `search`)
- `GET /api/dsa/questions/{id}` — Load full problem statement, I/O formats, constraints, sample test cases, hidden case count (`P01-Q01..P12-Q27`), and per-user run attempts with timestamps & timer duration
- `POST /api/dsa/questions/{id}/submit` — Compile once and evaluate all sample + 32 hidden test cases on the server, auto-marking Solved when all pass
- `POST /api/dsa/questions` — Add personal questions (single payload or bulk CSV/Markdown/lines)
- `PATCH /api/dsa/questions/{id}` — Update solve status, log attempt for streaks, and save personal notes

## Implemented Offline Compiler Endpoints (Docker-Free Native Sandbox)
- `GET /api/compiler/status` — Check live local compiler availability (`python`, `cpp`, `java`)
- `POST /api/compiler/run` — Execute Python, C++17, or Java code with custom stdin cleanly offline (supports optional `duration_seconds` from question timer)
- `POST /api/compiler/evaluate` — Compile once and evaluate sample/custom test cases efficiently in batch (supports optional `duration_seconds`)

