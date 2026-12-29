# PrepOS Architecture

PrepOS follows a strict decoupled client-server monorepo architecture without Docker dependencies:

1. **Client (`client/`)**: React + TypeScript + Vite SPA with Tailwind CSS, React Router, Zustand, Axios, React Hook Form + Zod, Recharts, and Workbox PWA offline support.
2. **Server (`server/`)**: Modular PHP 8.2+ REST API structured into Controllers, Services, Repositories, Middleware, Validators, Helpers, and Cron Jobs using PDO prepared statements against MySQL/MariaDB.
3. **Compiler (`compiler/`)**: Docker-free isolated native sandbox runner for Java, Python, and C++ with strict CPU, memory, filesystem, and timeout limits.

## Domain Separation
- **Question Library**: Central normalized question & test-case store (hidden test cases are never exposed to client APIs).
- **Daily DSA Engine**, **Question Planner**, **Three-Day Exam Engine**, and **CP Contest Engine** are strictly separate modules reading from the shared question store without tangling histories or scheduling state.
