PrepOS — Your Personal Placement Preparation Operating System
Final product name selected
 PWA enabled

Tagline: Prepare with purpose. Practice with discipline. Perform with confidence.

PrepOS will be a complete personal competitive-programming, placement-preparation and productivity platform. It should function like a combination of LeetCode, a personal study planner, a competitive programming contest platform and a progress analytics system.

The following master prompt incorporates your new requirements, including calendar-based planning, question pagination, scheduled question uploads, three-day examinations, programming language selection, timed CP contests and privacy-conscious contest integrity monitoring.

One important adjustment: webcam or sound spikes alone cannot establish cheating. The application should use transparent integrity signals, not automatically deduct marks based on someone's appearance or background noise. Webcam monitoring must be explicitly opt-in, and no covert recording should take place.

# PROJECT: PrepOS
## Personal Placement Preparation, Competitive Programming & Productivity Operating System

**Tagline:** Prepare with purpose. Practice with discipline. Perform with confidence.

Build a complete, production-quality, responsive personal web application named **PrepOS**. This is not a static dashboard, UI prototype, or ordinary habit tracker. It must be a fully functional application with persistent database storage, authentication, question management, programming execution, automated examinations, calendar scheduling, analytics, notifications, and PWA capabilities.

The application is initially intended for one personal user, but the architecture should support multiple accounts without requiring a major redesign.

---

# 1. CORE TECHNOLOGY STACK AND DEVELOPMENT CONSTRAINTS

Use an entirely free and open-source technology stack. Do not introduce paid SaaS dependencies, premium APIs, paid UI libraries, or proprietary services as mandatory requirements.

### Frontend
- React.js
- Vite
- JavaScript or TypeScript (prefer TypeScript)
- React Router
- Tailwind CSS
- shadcn/ui or equivalent open-source components
- Lucide React icons
- Recharts for analytics
- FullCalendar or an equivalent open-source calendar
- Zustand or Context API for state management
- Axios for API requests
- React Hook Form + Zod for form validation

### Backend
- PHP 8.2+
- Modular PHP architecture
- RESTful API
- PDO for database access
- PHP sessions or secure token-based authentication
- PHPMailer for email delivery
- PHP Cron jobs for automated scheduling
- MySQL or MariaDB

### Database
- MySQL / MariaDB
- Proper relational database design
- Foreign keys
- Indexing
- Transactions where necessary
- Prepared statements
- Database migrations and seed scripts

### Code execution
- Native OS-level isolated code execution runner (no Docker required; e.g., `isolate` / Bubblewrap `bwrap` on Linux or dedicated unprivileged sandbox worker with strict CPU, memory, and timeout limits).
- Support Java, Python and C++.
- Strict execution time and memory limits.

Never execute submitted code directly inside the PHP application server.

### PWA
- Web App Manifest
- Service Worker
- Workbox
- Installable on desktop and mobile
- Offline dashboard shell
- Cached static resources
- Offline task updates with synchronisation when connectivity returns
- Push notification support where the browser supports it

### Folder structure

Maintain a clean monorepo with strict frontend/backend separation.

```text
PrepOS/
│
├── client/
│   ├── public/
│   │   ├── icons/
│   │   ├── manifest.json
│   │   └── assets/
│   │
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── common/
│   │   │   ├── layout/
│   │   │   ├── dashboard/
│   │   │   ├── calendar/
│   │   │   ├── questions/
│   │   │   ├── contests/
│   │   │   ├── analytics/
│   │   │   └── forms/
│   │   │
│   │   ├── pages/
│   │   │   ├── auth/
│   │   │   ├── Dashboard/
│   │   │   ├── DSA/
│   │   │   ├── Exams/
│   │   │   ├── Contests/
│   │   │   ├── QuestionPlanner/
│   │   │   ├── CSFundamentals/
│   │   │   ├── Placement/
│   │   │   ├── Calendar/
│   │   │   ├── Habits/
│   │   │   ├── Analytics/
│   │   │   ├── Journal/
│   │   │   ├── KnowledgeBase/
│   │   │   ├── Notifications/
│   │   │   └── Settings/
│   │   │
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── store/
│   │   ├── contexts/
│   │   ├── utils/
│   │   ├── types/
│   │   ├── routes/
│   │   ├── styles/
│   │   ├── App.tsx
│   │   └── main.tsx
│   │
│   ├── vite.config.ts
│   ├── package.json
│   └── .env.example
│
├── server/
│   ├── public/
│   │   └── index.php
│   │
│   ├── app/
│   │   ├── Controllers/
│   │   ├── Models/
│   │   ├── Services/
│   │   ├── Repositories/
│   │   ├── Middleware/
│   │   ├── Validators/
│   │   ├── Helpers/
│   │   ├── Jobs/
│   │   └── Routes/
│   │
│   ├── config/
│   ├── database/
│   │   ├── migrations/
│   │   └── seeds/
│   │
│   ├── storage/
│   │   ├── logs/
│   │   ├── uploads/
│   │   └── backups/
│   │
│   ├── cron/
│   ├── tests/
│   ├── composer.json
│   └── .env.example
│
├── compiler/
│   ├── configuration/
│   └── README.md
│
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── API.md
│   ├── DEPLOYMENT.md
│   └── USER_GUIDE.md
│
├── scripts/
├── .gitignore
└── README.md
```

Keep every module inside its appropriate directory. Do not create unnecessary duplicate files, oversized components, monolithic PHP files, or a single file containing the entire application.

Use reusable components, modular services, centralised error handling and consistent naming conventions.

---

# 2. BRANDING AND DESIGN SYSTEM

Product name: **PrepOS**

Visual direction: Premium, minimal, professional developer productivity platform.

The application should look like a polished modern SaaS product rather than a generic student dashboard.

### Colour palette

Dark mode:
- Background: #0B1120
- Sidebar: #111827
- Cards: #151F30
- Primary accent: #638BFF
- Secondary accent: #8B9BB8
- Success: #22C55E
- Warning: #F59E0B
- Error: #EF4444
- Main text: #F8FAFC

Light mode:
- Background: #F7F8FC
- Cards: #FFFFFF
- Primary: #4263EB
- Text: #172033
- Secondary text: #64748B
- Borders: #E5E7EB

Support:
- Light mode
- Dark mode
- System preference

### Design requirements

1. Consistent spacing and typography.
2. Clean rounded cards.
3. Subtle borders and shadows.
4. No excessive gradients.
5. Smooth and restrained transitions.
6. Responsive charts.
7. Elegant empty states.
8. Loading skeletons.
9. Toast notifications.
10. Accessible contrast.
11. Proper error messages.
12. Keyboard accessibility.
13. Mobile-friendly interactions.

Use a consistent component design system throughout the application.

---

# 3. AUTHENTICATION AND PERSONAL ACCOUNT

Create a personalised authentication experience.

### Login
- Email or username.
- Password.
- Show/hide password.
- Remember me.
- Forgot password.
- Registration.
- Personalised welcome screen.

### Registration
- Full name.
- Username.
- Email.
- Phone number.
- Password.
- Confirm password.
- Email verification.
- Optional phone verification.

### Password recovery

Implement:
- Email OTP recovery using stateless HMAC-SHA256 challenge tokens (no OTPs persisted in database).
- Optional phone OTP recovery through a configurable gateway.
- Six-digit OTP.
- Five-minute expiration.
- Resend cooldown.
- Maximum verification attempts enforced via sliding-window rate limits.
- Secure password reset.
- Single-use stateless recovery tokens bound to current password hash fingerprint.

For a completely free deployment, email uses free SMTP delivery (built-in PHP STARTTLS/SSL SMTP client or PHPMailer with Gmail App Password, Brevo free tier, or local dev mailers). SMS and WhatsApp gateways may impose charges or usage restrictions; do not falsely represent them as universally free. Keep those integrations optional.

### Security
- Multi-layer password hashing: secret `HMAC-SHA512` pepper + `Argon2id` memory-hard KDF + `AES-256-GCM` storage envelope.
- CSRF protection.
- Secure cookies.
- Session expiration.
- Login rate limiting.
- Account lockout protection.
- Input validation.
- SQL injection protection.
- XSS protection.
- Secure logout.
- Authentication middleware for private routes.

---

# 4. MAIN DASHBOARD

Create a central PrepOS dashboard.

### Welcome section
- Personalised greeting.
- Current date.
- Profile image.
- Daily preparation summary.
- Current streak.
- Today's completion percentage.

### Main metric cards

Display:
- Total DSA problems solved.
- Total study hours.
- Current DSA streak.
- Upcoming exam.
- Weekly completion rate.
- Placement preparation score.

### Today's preparation

Show an automatically generated daily checklist:

1. DSA Question 1.
2. DSA Question 2.
3. DSA Question 3.
4. CS fundamentals study.
5. Revision session.
6. Custom placement task.

Allow manual task addition and completion.

### Dashboard visualisations
- Weekly activity graph.
- Monthly activity graph.
- DSA difficulty distribution.
- Topic completion chart.
- Study hours.
- Habit consistency.
- Upcoming examination countdown.

All dashboard metrics must come from actual database records.

---

# 5. DSA QUESTION MANAGEMENT SYSTEM

This is one of the most important modules.

Build a complete question management system, not merely a list of problem links.

### Question information

Every question must support:

- Question title.
- Unique question ID.
- Problem statement.
- Difficulty.
- Topic.
- Subtopic.
- Source/platform.
- External problem URL.
- Constraints.
- Input format.
- Output format.
- Sample input.
- Sample output.
- Explanation.
- Hidden test cases.
- Expected output.
- Time limit.
- Memory limit.
- Tags.
- Creation date.
- Scheduled date.
- Revision date.

### Difficulty levels

- Easy
- Moderate
- Hard

### Topics

Include:

- Arrays
- Strings
- Hashing
- Sorting
- Binary Search
- Two Pointers
- Sliding Window
- Linked Lists
- Stacks
- Queues
- Trees
- BST
- Heaps
- Recursion
- Backtracking
- Greedy
- Dynamic Programming
- Graphs
- Tries
- Bit Manipulation
- Advanced Algorithms

Allow custom topics.

### Question status

- Not Started
- Attempted
- Solved
- Needs Revision
- Failed
- Skipped

Store each attempt separately, so solving a problem again does not overwrite previous history.

### Question filters

Implement multi-filter functionality:

- Difficulty.
- Topic.
- Subtopic.
- Status.
- Date added.
- Scheduled date.
- Completion date.
- Source/platform.
- Revision required.
- Exam eligibility.
- Custom tags.

Allow multiple filters simultaneously.

Include:
- Search by question name.
- Search by question ID.
- Sort ascending/descending.
- Reset filters.
- Saved filter presets.
- Filter count indicator.

### Pagination

Implement real server-side pagination.

Requirements:
- Default 10 questions per page.
- Options: 10, 20, 50, 100.
- Previous/Next.
- First/Last page.
- Current page indicator.
- Total question count.
- Total filtered results.
- Preserve filters while changing pages.
- Preserve search query while changing pages.
- URL query parameters for filter and pagination state.

Use database LIMIT/OFFSET or an efficient cursor-based alternative where appropriate.

Do not fetch every question into React and perform pagination only on the client.

---

# 6. DAILY DSA DELIVERY ENGINE

Every day, generate three questions:

| Position | Difficulty | Objective |
|---|---|---|
| Q1 | Easy | Fundamentals |
| Q2 | Moderate | Problem-solving |
| Q3 | Hard | Advanced thinking |

### Daily workflow

1. Scheduler executes at the configured delivery time.
2. Select eligible questions from the database.
3. Avoid unnecessary repetitions.
4. Check the question history.
5. Store the three questions against the correct date.
6. Display them on the dashboard.
7. Send notification through enabled channels.
8. Record delivery status.

### Question distribution

Ensure topic diversity and balanced syllabus coverage.

Use a question selection algorithm that considers:
- Previously attempted questions.
- Weak topics.
- Uncovered topics.
- Difficulty distribution.
- Recently revised questions.
- Question frequency.

Allow manual replacement of a daily question.

### Daily question notifications

Support:
- Email.
- Optional WhatsApp integration.
- In-app notifications.

All notification settings should be configurable.

---

# 7. THREE-DAY EXAMINATION ENGINE

Implement a recurring examination system.

Every third day, automatically create a timed examination.

### Examination cycle

Use the three preceding daily question sets as the question pool.

For example:

Day 1:
- Easy A
- Moderate B
- Hard C

Day 2:
- Easy D
- Moderate E
- Hard F

Day 3:
- Easy G
- Moderate H
- Hard I

At the end of the third-day cycle, the system has nine questions available.

Randomly select:
- One Easy question.
- One Moderate question.
- One Hard question.

Shuffle the displayed order.

The selected three questions must be different from one another.

Do not reveal the answers before submission.

Use a reproducible random selection seed and persist the exam question IDs so refreshing the browser cannot generate a different exam.

### Exam interface

Display:
- Exam title.
- Examination number.
- Date.
- Countdown timer.
- Three questions.
- Difficulty labels.
- Question navigation.
- Language selector.
- Code editor.
- Run button.
- Submit button.

### Language selection

Initially support only:

1. Java
2. Python
3. C++

Use a language selector before starting the examination.

The selected language should apply to all three questions.

Allow the user to change the language before starting, but lock it once the examination begins unless the exam is explicitly configured otherwise.

### Time-based examination

Default duration: 90 minutes.

Allow configuration in settings.

Each question should have:
- Its own execution environment.
- Run code.
- Submit code.
- Sample test cases.
- Hidden test cases.
- Execution results.

### Examination scoring

Suggested scoring:

- Easy: 20 points.
- Moderate: 30 points.
- Hard: 50 points.

Maximum: 100 points.

Use actual test-case results to determine accepted solutions.

Provide:
- Total score.
- Questions accepted.
- Questions partially passed.
- Questions failed.
- Time taken.
- Accuracy.
- Submission history.

Do not award points merely because the user clicks Submit.

### Examination rules

- Auto-submit at timeout.
- Prevent duplicate exam creation.
- Prevent changing questions after exam start.
- Persist answers periodically.
- Recover exam state after accidental refresh.
- Prevent access to future answers.
- Store all examination attempts.
- Provide a detailed result page.

### Exam history

Include:
- Exam number.
- Exam date.
- Score.
- Time taken.
- Difficulty-wise results.
- Language used.
- Question-wise outcomes.
- Improvement compared with previous exams.

---

# 8. COMPETITIVE PROGRAMMING CONTEST MODULE

Create a dedicated CP contest environment.

The interface should resemble a simplified competitive programming platform.

### Contest types

- Personal practice contest.
- Scheduled contest.
- Custom question contest.
- Three-question challenge.
- Topic-based contest.

### Contest creation

Allow:
- Contest name.
- Start date.
- Start time.
- Duration.
- Questions.
- Difficulty distribution.
- Programming language.
- Maximum attempts.
- Scoring rules.

### Contest interface

Include:

- Contest timer.
- Problem navigation.
- Question statement.
- Constraints.
- Sample tests.
- Code editor.
- Language selector.
- Run button.
- Submit button.
- Submission history.
- Scoreboard.
- Remaining time.

### Code editor

Use Monaco Editor or another open-source editor.

Support:
- Syntax highlighting.
- Auto-indentation.
- Code formatting.
- Line numbers.
- Bracket matching.
- Resizable panels.
- Keyboard shortcuts.
- Theme support.
- Copy/paste functionality according to contest settings.

### Compilers

Support only:

**Java**
- Appropriate JDK version.
- Standard input/output.
- Main class execution.

**Python**
- Python 3.
- Standard input/output.

**C++**
- Modern C++ standard.
- Standard input/output.

### Code execution architecture

Use an isolated execution service.

Requirements:
- Native OS-level process isolation (Bubblewrap / `isolate` / unprivileged sandbox worker — no Docker).
- CPU limits.
- Memory limits.
- Execution timeout.
- Restricted filesystem.
- No unrestricted network access.
- Temporary source files.
- Automatic cleanup.
- Output size limits.
- Process termination on timeout.

Never allow arbitrary user code to execute with unrestricted server permissions.

### Test-case evaluation

Support:
- Sample test cases.
- Hidden test cases.
- Multiple test cases.
- Standard input/output.
- Exact or configurable output comparison.
- Compilation errors.
- Runtime errors.
- Time-limit exceeded.
- Memory-limit exceeded.
- Wrong answer.
- Accepted.

Never expose hidden test cases to the frontend.

### Contest scoring

Use configurable scoring.

For example:
- Easy: 20 points.
- Moderate: 30 points.
- Hard: 50 points.

Provide partial scoring only where the evaluation model supports it.

---

# 9. CONTEST INTEGRITY AND PRIVACY-AWARE MONITORING

Build an optional integrity monitoring module for personal contest sessions.

The objective is to identify unusual contest-session events, not to make unsupported accusations.

### Monitoring signals

Track:

1. Tab switching.
2. Browser focus loss.
3. Fullscreen exit.
4. Repeated suspicious navigation events.
5. Unexpected interruptions.
6. Repeated abnormal microphone sound-level spikes, only with explicit permission.
7. Optional webcam-based presence checks, only with explicit permission.

### Webcam functionality

- Request camera permission before a monitored contest.
- Explain exactly what is being checked.
- Optional local presence detection.
- No facial recognition.
- No identity recognition.
- No covert camera activation.
- No recording or storing webcam footage.
- Allow the user to disable camera monitoring.
- Provide clear monitoring status.

### Sound monitoring

- Request microphone permission explicitly.
- Detect unusually large changes in ambient sound amplitude locally.
- Do not store raw audio.
- Do not record conversations.
- Do not transmit microphone data to the server.
- Provide a visible microphone-active indicator.
- Allow disabling microphone monitoring.

### Integrity scoring

Maintain a separate session integrity indicator based on recorded events.

For example:
- Browser focus loss: event recorded.
- Fullscreen exit: event recorded.
- Repeated interruptions: event recorded.
- Unusual sound-level spike: event recorded.

Important:
- An abnormal sound spike is not proof of cheating.
- A webcam presence change is not proof of cheating.
- Do not automatically deduct examination points based on webcam or microphone events.
- Never automatically penalise the user based on environmental noise.
- Display flagged events in the contest report for review.
- Keep integrity events separate from programming scores.
- Provide an option to exclude an event when it is clearly accidental.

The contest should remain usable without camera or microphone permission.

---

# 10. QUESTION PLANNER AND PERSONAL QUESTION LIBRARY

Create a dedicated page named **Question Planner**.

This is where the user can plan future practice sessions and upload their own questions.

### Question creation

Allow manually adding questions with:

- Title.
- Problem statement.
- Difficulty.
- Topic.
- Source.
- URL.
- Constraints.
- Input/output format.
- Sample test cases.
- Hidden test cases.
- Time limit.
- Memory limit.
- Personal notes.

### Question uploads

Support:
- TXT.
- Markdown.
- PDF.
- CSV.
- JSON.

Allow bulk import of questions using a predefined JSON/CSV template.

For PDF uploads, provide text extraction where possible and let the user verify the extracted content before saving.

Never automatically trust uploaded executable code or imported test cases.

### Question scheduling

Allow selecting:
- Practice date.
- Practice time.
- Priority.
- Difficulty.
- Topic.
- Estimated duration.
- Revision date.

Add a question to:
- Today's practice.
- Tomorrow's practice.
- A future date.
- A custom practice session.
- An examination pool.

### Planner views

- Calendar view.
- List view.
- Kanban view.
- Upcoming questions.
- Unscheduled questions.
- Completed questions.
- Revision queue.

### Scheduling functionality

Allow:
- Drag-and-drop scheduling.
- Rescheduling.
- Duplicate scheduling warnings.
- Bulk scheduling.
- Bulk deletion.
- Bulk editing.
- Priority changes.
- Reminder creation.

Do not silently delete questions when their scheduled date changes.

---

# 11. CALENDAR AND SCHEDULING SYSTEM

Create a unified calendar page.

### Calendar views

- Day.
- Week.
- Month.
- Year.
- Agenda/list.

### Calendar categories

Use separate colour-coded categories:

- DSA.
- CS Fundamentals.
- Examinations.
- CP Contests.
- Revision.
- Projects.
- Aptitude.
- Mock Interviews.
- Personal Habits.
- Custom Events.

### Calendar functionality

- Create events.
- Edit events.
- Delete events.
- Drag-and-drop rescheduling.
- Recurring events.
- Event reminders.
- Event completion status.
- Filter by category.
- Filter by status.
- Search events.
- Display overdue activities.

### Integration

Automatically place:
- Daily DSA questions.
- Three-day examinations.
- Scheduled contests.
- Revision activities.
- CS study sessions.
- Personal tasks.

Calendar events should be linked to their actual database records.

Clicking an event should open its relevant question, exam, contest or task.

Support IST and configurable timezone settings.

---

# 12. CS FUNDAMENTALS TRACKER

Create a dedicated module for theoretical preparation.

Include:

1. Operating Systems.
2. Database Management Systems.
3. Computer Networks.
4. Object-Oriented Programming.
5. Computer Architecture.

Allow additional custom subjects.

### Topic tracking

Each topic should contain:
- Topic name.
- Subtopics.
- Study status.
- Confidence rating.
- Notes.
- Learning resources.
- Last studied date.
- Next revision date.

Statuses:
- Not Started.
- Learning.
- Completed.
- Needs Revision.

### Revision engine

Implement spaced repetition with configurable intervals:

- Day 1.
- Day 3.
- Day 7.
- Day 15.
- Day 30.

Allow custom revision intervals.

Provide a revision dashboard showing:
- Due today.
- Overdue.
- Upcoming.
- Completed.

---

# 13. PLACEMENT PREPARATION MODULE

Create a complete placement preparation workspace.

### Sections

**Technical Interview Preparation**
- DSA interviews.
- CS questions.
- Technical mock interviews.
- Coding assessments.
- Interview notes.

**Aptitude**
- Quantitative aptitude.
- Logical reasoning.
- Verbal ability.
- Data interpretation.

**Resume**
- Upload resumes.
- Maintain versions.
- Store achievements.
- Track resume improvements.
- Maintain skill lists.

**Projects**
- Project name.
- Description.
- Technology stack.
- GitHub URL.
- Deployment URL.
- Progress.
- Pending tasks.
- Completed features.

**Company Tracker**

Allow adding companies and tracking:
- Company name.
- Job role.
- Eligibility.
- Application status.
- Required skills.
- Preparation topics.
- Assessment dates.
- Interview dates.
- Notes.

**Mock Interviews**
- Interview date.
- Interview type.
- Company.
- Topics.
- Performance.
- Feedback.
- Improvement tasks.

---

# 14. PERSONAL PRODUCTIVITY MODULE

Include these additional modules.

### Habit tracker
- Custom habits.
- Daily check-in.
- Weekly frequency.
- Monthly consistency.
- Streak tracking.
- Completion calendar.

### Journal
Daily entries:
- What did I accomplish?
- What did I learn?
- What could be improved?
- Tomorrow's priorities.

### Focus timer
- 25/5 Pomodoro.
- 50/10 Pomodoro.
- Custom sessions.
- Track study duration.
- Associate sessions with subjects.

### Mistake notebook
Record:
- Question or concept.
- Mistake.
- Correct approach.
- Root cause.
- Revision date.
- Repeat mistake count.

### Knowledge base
Store:
- Notes.
- Important links.
- Code snippets.
- Interview experiences.
- Technical explanations.
- Learning resources.

Support search, categories and tags.

---

# 15. ANALYTICS AND REPORTING

Create a dedicated Analytics page.

### Daily reports
- Tasks completed.
- DSA problems solved.
- Study duration.
- Subjects covered.
- Habits completed.
- Pending activities.

### Weekly reports
- Questions solved.
- Difficulty distribution.
- Topic coverage.
- Study hours.
- Exam performance.
- Consistency percentage.
- Previous-week comparison.

### Monthly reports
- Total questions.
- DSA progress.
- CS completion.
- Placement preparation.
- Total study hours.
- Monthly goals.
- Improvement trends.

### Yearly reports
- Total questions solved.
- Total study hours.
- Total examinations.
- Average examination score.
- Contest performance.
- Topic-wise proficiency.
- Habit consistency.
- Monthly comparisons.

### Charts

Implement:
- GitHub-style contribution heatmap.
- Daily activity bar chart.
- Weekly study graph.
- Monthly progress graph.
- Difficulty distribution.
- Topic-wise performance.
- Examination score history.
- Study time distribution.

### Placement readiness score

Create a transparent composite indicator using:
- DSA preparation.
- CS fundamentals.
- Aptitude.
- Projects.
- Mock interviews.
- Resume preparation.

Make the weights configurable.

Show the individual components instead of displaying an unexplained overall score.

---

# 16. NOTIFICATIONS AND AUTOMATION

Create a central notification service.

### Notifications

- Daily DSA questions.
- Upcoming exams.
- Exam completion.
- Scheduled contest.
- Revision reminders.
- Pending tasks.
- Weekly summary.
- Monthly summary.
- Habit reminders.

### Notification channels

- In-app.
- Email.
- Browser push.
- Optional WhatsApp.

Allow individual channel configuration.

### Automation

Use PHP Cron jobs and persistent scheduled jobs.

Implement:
- Daily DSA generation.
- Three-day exam generation.
- Daily reminders.
- Weekly report generation.
- Monthly report generation.
- Revision reminders.
- Notification retry handling.

Every job must:
- Be idempotent.
- Prevent duplicate execution.
- Record success/failure.
- Log errors.
- Retry recoverable failures.

All date calculations must use the configured timezone.

---

# 17. SETTINGS PAGE

Create a comprehensive settings section.

### Profile
- Name.
- Username.
- Email.
- Phone.
- Profile photo.

### Account security
- Change password.
- Email verification.
- Phone verification.
- Login sessions.
- Logout all devices.

### DSA settings
- Daily question time.
- Difficulty distribution.
- Topic preferences.
- Question repetition policy.

### Examination settings
- Examination frequency.
- Duration.
- Scoring.
- Language preference.
- Integrity monitoring preferences.

### Calendar settings
- Timezone.
- First day of week.
- Default calendar view.

### Notifications
- Email.
- Browser.
- WhatsApp.
- Reminder frequency.

### Appearance
- Dark mode.
- Light mode.
- System theme.

### Data management
- Export JSON.
- Export CSV.
- Database backup.
- Restore backup.
- Delete account.

---

# 18. PWA IMPLEMENTATION

PrepOS must be installable as a Progressive Web App.

### Requirements

- Install prompt.
- Custom app icons.
- Splash screen.
- Offline application shell.
- Service worker.
- Offline dashboard access.
- Cached static resources.
- Background synchronisation where supported.
- Notification support.
- Update notification when a new version is available.

### Offline functionality

Allow:
- Viewing previously loaded questions.
- Viewing saved notes.
- Viewing cached calendar data.
- Creating offline task updates.
- Saving journal entries locally until synchronisation.

Show a visible offline indicator.

Do not allow examinations or code submissions to be falsely marked as successful while offline.

Ensure secure synchronisation and conflict handling when reconnecting.

---

# 19. DATABASE DESIGN

Create normalised relational tables.

At minimum, include:

- users
- user_profiles
- user_settings
- rate_limits
- security_audit_logs
- sessions
- questions
- question_topics
- question_tags
- question_attempts
- daily_question_sets
- daily_question_items
- exams
- exam_questions
- exam_attempts
- exam_submissions
- contests
- contest_questions
- contest_submissions
- contest_integrity_events
- scheduled_practice
- calendar_events
- study_sessions
- subjects
- subject_topics
- revision_schedules
- habits
- habit_logs
- tasks
- goals
- milestones
- journal_entries
- knowledge_notes
- companies
- applications
- projects
- mock_interviews
- notifications
- notification_logs
- report_snapshots

Use appropriate foreign keys, indexes, timestamps, status fields and ownership constraints.

All user-specific information must be isolated by user ID.

Use database transactions for exam creation, scoring and submission operations.

---

# 20. API ARCHITECTURE

Implement modular REST endpoints.

Example:

Authentication:
- POST /api/auth/register
- POST /api/auth/login
- POST /api/auth/logout
- POST /api/auth/forgot-password
- POST /api/auth/verify-otp
- POST /api/auth/reset-password

Questions:
- GET /api/questions
- POST /api/questions
- GET /api/questions/{id}
- PUT /api/questions/{id}
- DELETE /api/questions/{id}
- POST /api/questions/import
- GET /api/questions/daily

Exams:
- GET /api/exams
- POST /api/exams/generate
- GET /api/exams/{id}
- POST /api/exams/{id}/start
- POST /api/exams/{id}/submit
- GET /api/exams/{id}/result

Contests:
- GET /api/contests
- POST /api/contests
- POST /api/contests/{id}/start
- POST /api/contests/{id}/submit
- GET /api/contests/{id}/results

Calendar:
- GET /api/calendar
- POST /api/calendar/events
- PUT /api/calendar/events/{id}
- DELETE /api/calendar/events/{id}

Planner:
- GET /api/planner
- POST /api/planner/schedule
- PUT /api/planner/schedule/{id}
- DELETE /api/planner/schedule/{id}

Analytics:
- GET /api/analytics/daily
- GET /api/analytics/weekly
- GET /api/analytics/monthly
- GET /api/analytics/yearly

Create consistent JSON response formats, proper HTTP status codes and centralised error handling.

---

# 21. TESTING AND QUALITY ASSURANCE

Implement real testing.

### Frontend
- Component tests.
- Form validation tests.
- Route protection tests.
- Pagination tests.
- Filter tests.
- Calendar interaction tests.

### Backend
- Authentication tests.
- OTP expiry tests.
- Database tests.
- API tests.
- Scheduler tests.
- Duplicate question prevention.
- Exam generation tests.
- Scoring tests.

### Critical examination tests
- Exam cannot generate twice for the same cycle.
- Exactly three questions are selected.
- One Easy, one Moderate and one Hard.
- Question order is randomised.
- Language selection works.
- Timer survives refresh.
- Timeout triggers automatic submission.
- Duplicate submissions are prevented.
- Hidden test cases remain private.

### Security tests
- SQL injection.
- XSS.
- CSRF.
- Session security.
- Upload validation.
- Compiler sandbox isolation.
- User data isolation.

### Performance
- Server-side pagination.
- Indexed database queries.
- Lazy loading.
- Optimised assets.
- Proper caching.

---

# 22. DEVELOPMENT AND DEPLOYMENT

Provide:

1. Complete README.
2. Environment variable templates.
3. Database migrations.
4. Database seed scripts.
5. Native local setup & process sandbox configuration (no Docker).
6. Local development instructions.
7. Cron configuration.
8. Compiler setup instructions.
9. PWA setup.
10. Deployment instructions.

Use environment variables for all secrets.

Never commit:
- Database passwords.
- API credentials.
- OTP secrets.
- SMTP credentials.
- Private keys.
- User data.

Do not introduce mandatory paid dependencies.

For free operation, prioritise self-hosting and open-source components. Clearly document any infrastructure requirements, resource limits or optional services that could incur costs.

---

# 23. IMPORTANT DEVELOPMENT INSTRUCTIONS

Follow these rules strictly:

1. Build a real, working application, not a static UI mockup.
2. Implement frontend and backend together.
3. Connect every page to actual backend APIs.
4. Persist all relevant information in MySQL/MariaDB.
5. Do not use dummy data in production views.
6. Demo/seed data must be clearly separated from real user data.
7. Every button must have a functional action.
8. Every form must have validation.
9. Every dashboard statistic must be database-driven.
10. Every chart must use actual recorded data.
11. Every question filter must work.
12. Pagination must be server-side.
13. All modules must be responsive.
14. Maintain reusable components.
15. Maintain strict separation between client and server.
16. Avoid unnecessary dependencies.
17. Avoid hardcoded user information.
18. Prevent duplicate scheduled jobs.
19. Handle network errors and failed requests gracefully.
20. Implement proper authentication and route protection.
21. Never expose hidden test cases or server secrets.
22. Ensure compiler isolation.
23. Ensure PWA functionality.
24. Provide complete installation and deployment documentation.

# 24. IMPLEMENTATION ORDER

Build in the following sequence.

**Phase 1 — Foundation**
- Project structure.
- Design system.
- Authentication.
- Database.
- Dashboard.
- Navigation.
- User settings.

**Phase 2 — DSA**
- Question management.
- Question library.
- Filters.
- Pagination.
- Daily question engine.
- Question history.
- Question Planner.

**Phase 3 — Examination and CP**
- Three-day exam scheduler.
- Random question selection.
- Timed examination interface.
- Java/Python/C++ selection.
- Compiler integration.
- Test-case evaluation.
- Contest module.
- Integrity monitoring.

**Phase 4 — Planning**
- Calendar.
- Scheduled practice.
- Revision engine.
- CS fundamentals.
- Placement preparation.

**Phase 5 — Productivity**
- Habit tracker.
- Journal.
- Focus timer.
- Mistake notebook.
- Knowledge base.

**Phase 6 — Analytics and Automation**
- Daily reports.
- Weekly reports.
- Monthly reports.
- Yearly reports.
- Email notifications.
- Browser notifications.
- Optional WhatsApp integration.
- Automated reminders.

**Phase 7 — Finalisation**
- PWA.
- Responsive optimisation.
- Security testing.
- Performance testing.
- Deployment.
- Documentation.

---

# FINAL EXPECTATION

PrepOS must be a complete personal preparation operating system.

The user should be able to:

- Log in securely.
- Plan the entire preparation journey using a calendar.
- Receive three DSA questions every day.
- Maintain a searchable and filterable question library.
- Upload personal questions.
- Schedule future practice.
- Take an automatically generated three-question examination every third day.
- Select Java, Python or C++.
- Write and execute actual code.
- Participate in timed competitive programming contests.
- Track contest integrity events transparently.
- Monitor DSA and CS fundamentals.
- Manage placement preparation.
- Record habits and study sessions.
- Review daily, weekly, monthly and yearly reports.
- Install PrepOS as a PWA.
- Access the application across desktop, tablet and mobile.

**Build PrepOS as a cohesive, polished and reliable application. Prioritise functional correctness, maintainable architecture, privacy, data integrity and a premium user experience over unnecessary visual complexity.**

A few implementation decisions I've locked in
Feature	Decision
Three-day exam	3 questions selected from the preceding 9
Difficulty	Exactly 1 Easy, 1 Moderate, 1 Hard
Programming languages	Java, Python, C++
Exam duration	90 minutes, configurable
Default pagination	10 questions
Calendar	Day, week, month, year, agenda
Code execution	Self-hosted isolated compiler
Monitoring	Opt-in, event-based, no automatic unfair penalties
Application	Installable PWA
Architecture	React client + PHP server
One particularly important point: A completely free stack is achievable with open-source software, but reliable email delivery, SMS/WhatsApp delivery and hosting are not guaranteed to remain free. PrepOS should still work fully without those external paid services.

The most important architectural distinction is that the Question Planner, Daily DSA Engine, Three-Day Exam Engine and CP Contest Engine must be separate modules, sharing the same question database. This prevents scheduling, question selection and exam history from becoming tangled as the application grows.

Note: All things should be completely free of cost, requires no billing plan/card details. Also, if we are deviating from the original plan, make sure to change the prompt here too, at the same time.