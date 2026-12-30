import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  Code2,
  Coins,
  Database,
  FileText,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';

const SECTIONS = [
  {
    icon: UserCheck,
    title: '1. Account Eligibility & Authentication',
    items: [
      'You must provide accurate registration details including verified email, valid name, and unique username.',
      'Username changes in Settings are permitted only once per account. Email addresses remain permanently bound and non-editable for account integrity.',
      'Enabling "Remember me" in the navbar profile menu issues a device login token so subsequent sessions can sign in cleanly without re-entering your password; disabling it revokes the token.',
      'Password updates require verifying a 6-digit OTP dispatched to your registered email address and are recorded in your Settings password-change history.',
    ],
  },
  {
    icon: Code2,
    title: '2. Bootcamp Enrollment, Offline Compiler & Submissions',
    items: [
      'PrepOS provides localized practice execution for Python 3, Java, and C++17 alongside direct redirect links to external competitive programming and DSA platforms.',
      'By enrolling in the DSA Bootcamp Course, you acknowledge the unpausable 87-day timeline and that deregistering resets all course problem statuses, notes, and attempt logs back to Day 1.',
      'Do not submit malicious infinite fork loops, filesystem escapes, or system-probing payloads into the local compiler sandbox; execution limits and timeouts apply to every run.',
    ],
  },
  {
    icon: Coins,
    title: '3. POS Coins Economy & Fair Play',
    items: [
      'POS Coins are non-monetary platform engagement credits earned through verified daily logins, solving unique DSA questions, and completing daily checklist tasks.',
      'Daily task rewards and revocations are reconciled strictly against your current IST calendar day until 23:59:59 IST.',
      'Skipping exercises or finishing a closed day below 100% triggers minimal proportional POS Coin deductions, clamped safely at a minimum balance of 0.',
    ],
  },
  {
    icon: Database,
    title: '4. Profiles, QR Cards, Content & Data Export',
    items: [
      'Public profile URLs (/profile/[username]) display non-sensitive learning metrics such as POS Coins, streak summary, DSA difficulty counts, and your unique Profile QR code.',
      'Notes, uploaded Excel planners (.xlsx), and code drafts saved in local storage or your PrepOS database remain yours and can be exported anytime via Settings → Export Workspace Data.',
      'Uploaded profile photos must be appropriate image files and are subject to confirmation before updating or removal.',
    ],
  },
  {
    icon: Bell,
    title: '5. Notifications & Platform Communications',
    items: [
      'PrepOS sends automated transactional emails for verification OTPs, welcome greetings, password updates, username updates, and DSA Bootcamp enrollment/deregistration.',
      'In-app notifications deliver CP contest reminders (LeetCode, CodeChef, Codeforces, AtCoder), DSA Bootcamp milestones, and POS Coin penalty logs under the navbar Notification center.',
    ],
  },
  {
    icon: Lock,
    title: '6. Service Updates & Policy Changes',
    items: [
      'PrepOS features, schedules, and external contest integrations may evolve as modules expand across preparation phases.',
      'Continued use of your PrepOS workspace constitutes acceptance of these Terms & Conditions and the specific DSA Bootcamp Course Rules.',
    ],
  },
];

export function TermsAndConditionsPage() {
  return (
    <div className="space-y-6">
      <Card glass className="p-6">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">
                <FileText className="w-3.5 h-3.5 mr-1" />
                PrepOS Policy
              </Badge>
              <Badge variant="default">Updated December 2026</Badge>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-main tracking-tight">
              Terms &amp; Conditions
            </h1>
            <p className="text-sm text-muted max-w-3xl">
              Guidelines governing account security, PrepOS preparation modules, DSA Bootcamp participation, POS Coin
              rules, and data stewardship across your workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/dsabootcampcourse/rules"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-subtle bg-white/40 dark:bg-white/[0.06] text-xs font-semibold text-main hover:border-[#3730A3]/50 transition-colors"
            >
              View Bootcamp Rules
            </Link>
            <Link
              to="/home"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3730A3] hover:bg-[#312E81] text-white text-xs font-semibold shadow-sm transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Home
            </Link>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {SECTIONS.map((sec) => {
          const Icon = sec.icon;
          return (
            <Card key={sec.title} glass className="space-y-3">
              <div className="relative z-10 flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#3730A3]/15 text-[#3730A3] dark:text-[#818CF8] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
                <h2 className="text-base font-bold text-main">{sec.title}</h2>
              </div>

              <ul className="relative z-10 space-y-2 text-xs text-main/90 leading-relaxed list-disc pl-5">
                {sec.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>

      <Card glass className="py-4">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#3730A3] dark:text-[#818CF8]" />
            PrepOS Workspace — Prepare, Practice, Perform.
          </span>
          <Link to="/settings" className="text-[#3730A3] dark:text-[#818CF8] font-semibold hover:underline">
            Manage Account &amp; Data Export in Settings →
          </Link>
        </div>
      </Card>
    </div>
  );
}

