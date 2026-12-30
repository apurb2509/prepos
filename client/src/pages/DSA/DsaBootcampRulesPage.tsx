import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Code2,
  Coins,
  Scale,
  ShieldAlert,
  Timer,
} from 'lucide-react';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { PosCoinIcon } from '../../components/common/PosCoinIcon';

const COURSE_PHASES = [
  'Phase 1: Maths + Time Complexity',
  'Phase 2: Recursion + Arrays + Hashing + Sorting + Searching',
  'Phase 3: Bit Manipulation + Two Pointers + Sliding Window + Greedy',
  'Phase 4: Linked Lists + Stacks + Queues',
  'Phase 5: Trees & Binary Search Trees',
  'Phase 6: Heaps & Priority Queues',
  'Phase 7: Dynamic Programming (1D, 2D & Grid)',
  'Phase 8: Graphs & Shortest Paths',
  'Phase 9: Tries & String Algorithms',
  'Phase 10: Disjoint Set Union & Advanced Graphs',
  'Phase 11: Segment Trees & Range Queries',
  'Phase 12: Mixed Interview Revision & Mock Sets',
];

export function DsaBootcampRulesPage() {
  return (
    <div className="space-y-6">
      {/* Header Banner Card */}
      <Card glass className="relative overflow-hidden p-6">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">DSA Bootcamp Course</Badge>
              <Badge variant="default">12 Phases · 87 Days · 251 Problems</Badge>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-main tracking-tight">
              Official Rules &amp; POS Coin Policy
            </h1>
            <p className="text-sm text-muted max-w-3xl">
              Complete rulebook for the PrepOS DSA Bootcamp Course, covering enrollment, the unpausable 87-day timer,
              daily submission mechanics, deregistration resets, and exact POS Coin gains &amp; penalty deductions.
            </p>
          </div>

          <Link
            to="/dsa"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#3730A3] hover:bg-[#312E81] text-white text-xs font-semibold shadow-sm shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to DSA Arena
          </Link>
        </div>
      </Card>

      {/* Rule Category Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Category 1: Enrollment & Unpausable 87-Day Timer */}
        <Card glass className="space-y-3">
          <div className="relative z-10 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#3730A3]/15 text-[#3730A3] dark:text-[#818CF8] flex items-center justify-center">
              <CalendarClock className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-main">1. Enrollment &amp; Unpausable 87-Day Timer</h2>
              <p className="text-xs text-muted">How registration locks in your start date</p>
            </div>
          </div>

          <ul className="relative z-10 space-y-2 text-xs text-main/90 leading-relaxed list-disc pl-5">
            <li>
              <strong>Three Mandatory Acknowledgements:</strong> All 3 enrollment checkboxes on DSA Arena must be
              confirmed before the <strong>Register</strong> button becomes active.
            </li>
            <li>
              <strong>1.5s Hold-to-Register:</strong> Holding the <strong>Register</strong> button for{' '}
              <strong>1.5 seconds</strong> confirms your enrollment, unlocks all 5 Bootcamp tabs, and sends a
              confirmation email and in-app notification summarizing all covered phases.
            </li>
            <li>
              <strong>Unpausable Day Clock:</strong> Your registration calendar date immediately becomes{' '}
              <strong>Day 1</strong>. The 87-day countdown advances automatically every calendar day according to your
              configured timezone (default <code>Asia/Kolkata</code>) and <strong>cannot be paused or frozen</strong>.
            </li>
            <li>
              <strong>Schedule Cadence:</strong> Each phase spans 5–10 consecutive days with up to{' '}
              <strong>3 curated problems/day</strong> balanced across Easy, Medium, and Hard tiers.
            </li>
            <li>
              <strong>Rolling 3-Day Forward Window:</strong> You can navigate backwards and review any completed or
              past day (<code>Day 1</code> through your active day) without limit. Forward previews in{' '}
              <strong>Daily Engine</strong> and the <strong>12-Phase Topic Roadmap</strong> unlock strictly up to the{' '}
              <strong>next consecutive 3 days ahead</strong>; days further ahead stay blurred until reached.
            </li>
            <li>
              <strong>Question Library Storehouse:</strong> All <strong>251 problems</strong> remain searchable and
              accessible inside the <strong>DSA Question Library</strong> indexed cleanly by serial number (<code>Sl. No.</code>).
            </li>
          </ul>
        </Card>

        {/* Category 2: Deregistration & Permanent Reset */}
        <Card glass className="space-y-3">
          <div className="relative z-10 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <ShieldAlert className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-main">2. Deregistration &amp; Start-Over Policy</h2>
              <p className="text-xs text-muted">What happens if you leave the Bootcamp</p>
            </div>
          </div>

          <ul className="relative z-10 space-y-2 text-xs text-main/90 leading-relaxed list-disc pl-5">
            <li>
              <strong>1.5s Hold Confirmation:</strong> Both <strong>Register</strong> and{' '}
              <strong>Yes, Deregister &amp; Reset</strong> require holding continuously for{' '}
              <strong>1.5 seconds</strong> to prevent accidental progress loss.
            </li>
            <li>
              <strong>Complete Course Reset:</strong> Choosing <strong>Deregister</strong> permanently clears your
              enrollment, resets all <strong>251 problem statuses</strong> back to <code>Not Started</code>, erases
              course personal notes, clears problem run attempts for those questions, and removes generated daily sets.
            </li>
            <li>
              <strong>Restart From Day 1:</strong> If you re-register after deregistering, there is no resume checkpoint
              — you must start cleanly from <strong>Day 1 (0/251 solved)</strong>.
            </li>
            <li>
              <strong>POS Coin History Preserved:</strong> Previously recorded POS Coin transactions and notifications
              remain on your ledger so coin accounting stays strictly auditable.
            </li>
          </ul>
        </Card>

        {/* Category 3: Code in POS IDE, Submission & Timer */}
        <Card glass className="space-y-3">
          <div className="relative z-10 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#3730A3]/15 text-[#3730A3] dark:text-[#818CF8] flex items-center justify-center">
              <Code2 className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-main">3. Code in POS, Test Cases &amp; Solve Rules</h2>
              <p className="text-xs text-muted">Execution environment &amp; completion tracking</p>
            </div>
          </div>

          <ul className="relative z-10 space-y-2 text-xs text-main/90 leading-relaxed list-disc pl-5">
            <li>
              <strong>Supported Offline Runtimes:</strong> Solve problems directly inside{' '}
              <strong>Code in POS</strong> using <strong>Python 3</strong>, <strong>Java</strong> (entry{' '}
              <code>public class Main</code>), or <strong>C++17</strong> (<code>-O2</code>).
            </li>
            <li>
              <strong>Sample Runs vs. Full Submit:</strong> <strong>Run Samples</strong> evaluates visible sample and
              custom test cases; <strong>Submit</strong> runs all visible samples plus{' '}
              <strong>30+ hidden suite cases</strong> per question.
            </li>
            <li>
              <strong>Automatic Accepted Promotion:</strong> Passing 100% of sample and hidden test cases on Submit
              automatically sets the problem to <strong>Solved</strong> and syncs across Daily Engine and Library.
            </li>
            <li>
              <strong>Per-Question Attempt Timer:</strong> Starting the header timer records elapsed solve time
              alongside exact date/time, passed/total test cases, runtime (ms), and verdict under{' '}
              <strong>Notes &amp; Runs</strong> per user.
            </li>
          </ul>
        </Card>

        {/* Category 4: Problem Status Lifecycle */}
        <Card glass className="space-y-3">
          <div className="relative z-10 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#3730A3]/15 text-[#3730A3] dark:text-[#818CF8] flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-main">4. Status Tags &amp; Daily Accountability</h2>
              <p className="text-xs text-muted">How each status affects tracking &amp; streaks</p>
            </div>
          </div>

          <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-white/40 dark:bg-white/[0.04] border border-white/60 dark:border-white/10">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Not Started:</span> Default untouched
              problem state.
            </div>
            <div className="p-2.5 rounded-xl bg-white/40 dark:bg-white/[0.04] border border-white/60 dark:border-white/10">
              <span className="font-semibold text-sky-600 dark:text-sky-300">Attempted:</span> Tried or partially
              tested in Code in POS.
            </div>
            <div className="p-2.5 rounded-xl bg-white/40 dark:bg-white/[0.04] border border-white/60 dark:border-white/10">
              <span className="font-semibold text-emerald-600 dark:text-emerald-300">Solved:</span> Accepted solution;
              grants DSA POS Coins once per problem.
            </div>
            <div className="p-2.5 rounded-xl bg-white/40 dark:bg-white/[0.04] border border-white/60 dark:border-white/10">
              <span className="font-semibold text-amber-600 dark:text-amber-300">Needs Revision:</span> Marked for
              spaced-repetition review.
            </div>
            <div className="p-2.5 rounded-xl bg-white/40 dark:bg-white/[0.04] border border-white/60 dark:border-white/10">
              <span className="font-semibold text-rose-600 dark:text-rose-300">Needs Retry:</span> Failed test suite;
              scheduled to revisit.
            </div>
            <div className="p-2.5 rounded-xl bg-white/40 dark:bg-white/[0.04] border border-white/60 dark:border-white/10">
              <span className="font-semibold text-zinc-600 dark:text-zinc-300">Skipped:</span> Triggers immediate -2 POS
              Coin penalty (if balance &gt; 0).
            </div>
          </div>
        </Card>
      </div>

      {/* Category 5: Exact POS Coins Gain & Penalty Rules */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card glass className="space-y-3">
          <div className="relative z-10 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-amber-500/15 flex items-center justify-center">
              <PosCoinIcon className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-main">5. POS Coins Gain Rules (Strict &amp; Deduplicated)</h2>
              <p className="text-xs text-muted">How coins are rewarded fairly per action</p>
            </div>
          </div>

          <div className="relative z-10 space-y-2 text-xs">
            {[
              { label: 'Daily Login Bonus (once per calendar day)', amount: '+10 POS Coins' },
              { label: 'Solve an Easy DSA Problem (once per unique problem)', amount: '+15 POS Coins' },
              { label: 'Solve a Medium DSA Problem (once per unique problem)', amount: '+30 POS Coins' },
              { label: 'Solve a Hard DSA Problem (once per unique problem)', amount: '+60 POS Coins' },
              { label: 'Complete 1 Daily Checklist Task (current IST day)', amount: '+5 POS Coins' },
              { label: 'Complete 100% of Daily Checklist Tasks Bonus (current IST day)', amount: '+20 POS Coins' },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white/40 dark:bg-white/[0.04] border border-white/60 dark:border-white/10"
              >
                <span className="text-main">{row.label}</span>
                <Badge variant="success" className="shrink-0 font-bold tabular-nums">
                  {row.amount}
                </Badge>
              </div>
            ))}
            <p className="text-[11px] text-muted pt-1">
              <Timer className="w-3.5 h-3.5 inline mr-1 -mt-0.5 text-[#3730A3] dark:text-[#818CF8]" />
              <strong>23:59:59 IST Daily Cutoff:</strong> Same-day checklist tasks can earn (+5/+20) or revoke
              (-5/-20) coins only until 23:59:59 IST. Once a day closes, its task coin total is locked permanently.
            </p>
          </div>
        </Card>

        <Card glass className="space-y-3">
          <div className="relative z-10 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-main">6. POS Coins Loss &amp; Penalty Rules</h2>
              <p className="text-xs text-muted">Proportional penalties &amp; automatic notifications</p>
            </div>
          </div>

          <div className="relative z-10 space-y-2 text-xs">
            {[
              { label: 'Uncheck a previously checked daily task today (same IST day)', amount: '-5 POS Coins' },
              { label: 'Break 100% daily checklist completion on the same IST day', amount: '-20 POS Coins bonus revoked' },
              { label: 'Mark a DSA exercise as "Skipped" (once per problem/day)', amount: '-2 POS Coins' },
              { label: 'Closed-day completion < 100% (80%–99% completed)', amount: '-1 POS Coin' },
              { label: 'Closed-day completion (60%–79% completed)', amount: '-2 POS Coins' },
              { label: 'Closed-day completion (40%–59% completed)', amount: '-3 POS Coins' },
              { label: 'Closed-day completion (20%–39% completed)', amount: '-4 POS Coins' },
              { label: 'Closed-day completion (0%–19% completed)', amount: '-5 POS Coins' },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white/40 dark:bg-white/[0.04] border border-white/60 dark:border-white/10"
              >
                <span className="text-main">{row.label}</span>
                <Badge variant="error" className="shrink-0 font-bold tabular-nums">
                  {row.amount}
                </Badge>
              </div>
            ))}
            <p className="text-[11px] text-muted pt-1">
              <Coins className="w-3.5 h-3.5 inline mr-1 -mt-0.5 text-amber-500" />
              All deductions clamp safely at <strong>0 POS Coins minimum</strong> (your balance never goes negative) and
              are logged immediately in both <strong>POS Coins → Recent Activity</strong> and{' '}
              <strong>Navbar → Notifications</strong>.
            </p>
          </div>
        </Card>
      </div>

      {/* Category 7: Curriculum Overview */}
      <Card glass className="space-y-3">
        <div className="relative z-10 flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-[#3730A3]/15 text-[#3730A3] dark:text-[#818CF8] flex items-center justify-center">
            <BookOpen className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-base font-bold text-main">7. 12-Phase Curriculum Coverage (87 Days · 251 Problems)</h2>
            <p className="text-xs text-muted">Sequential topic progression inside DSA Arena</p>
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {COURSE_PHASES.map((phase) => (
            <div
              key={phase}
              className="px-3 py-2 rounded-xl bg-white/40 dark:bg-white/[0.04] border border-white/60 dark:border-white/10 text-main font-medium"
            >
              {phase}
            </div>
          ))}
        </div>

        <div className="relative z-10 pt-2 border-t border-subtle flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Scale className="w-3.5 h-3.5 text-[#3730A3] dark:text-[#818CF8]" />
            General platform rules also follow PrepOS Terms &amp; Conditions.
          </span>
          <Link to="/terms-and-conditions" className="text-[#3730A3] dark:text-[#818CF8] font-semibold hover:underline">
            Read Terms &amp; Conditions →
          </Link>
        </div>
      </Card>
    </div>
  );
}

