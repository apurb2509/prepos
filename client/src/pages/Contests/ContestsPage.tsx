import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, Clock, ExternalLink, RefreshCw, Trophy } from 'lucide-react';
import { api, ensureCsrfToken } from '../../services/api';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Skeleton } from '../../components/common/Skeleton';
import { EmptyState } from '../../components/common/EmptyState';
import { useToastStore } from '../../store/toastStore';

export type ContestPlatform = 'all' | 'leetcode' | 'codechef' | 'codeforces' | 'atcoder';

interface ExternalContestItem {
  id: number;
  platform: 'leetcode' | 'codechef' | 'codeforces' | 'atcoder';
  platform_label: string;
  external_id: string;
  title: string;
  contest_url: string;
  starts_at_iso: string;
  duration_minutes: number;
  status: 'upcoming' | 'running' | 'ended';
  reminder_active: boolean;
}

interface ContestFeedPayload {
  contests: ExternalContestItem[];
  last_synced_at_iso: string | null;
  platform_links: Record<string, string>;
}

const PLATFORMS: { key: ContestPlatform; label: string; defaultUrl?: string }[] = [
  { key: 'all', label: 'All Platforms' },
  { key: 'leetcode', label: 'LeetCode', defaultUrl: 'https://leetcode.com/contest/' },
  { key: 'codechef', label: 'CodeChef', defaultUrl: 'https://www.codechef.com/contests' },
  { key: 'codeforces', label: 'Codeforces', defaultUrl: 'https://codeforces.com/contests' },
  { key: 'atcoder', label: 'AtCoder', defaultUrl: 'https://atcoder.jp/contests/' },
];

const PLATFORM_BADGE_STYLES: Record<ExternalContestItem['platform'], string> = {
  leetcode: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30',
  codechef: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-500/30',
  codeforces: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30',
  atcoder: 'bg-slate-500/15 text-slate-700 dark:text-slate-200 border border-slate-400/35',
};

function formatCountdown(iso: string, status: ExternalContestItem['status']): string {
  if (status === 'running') return 'Live now';
  const diffMs = new Date(iso).getTime() - Date.now();
  if (diffMs <= 0) return 'Starting soon';
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `Starts in ${days}d ${hours}h`;
  if (hours > 0) return `Starts in ${hours}h ${minutes}m`;
  return `Starts in ${minutes}m`;
}

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

export function ContestsPage() {
  const pushToast = useToastStore((s) => s.push);
  const [data, setData] = useState<ContestFeedPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [platform, setPlatform] = useState<ContestPlatform>('all');
  const [error, setError] = useState<string | null>(null);

  const loadContests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ success: boolean; data: ContestFeedPayload }>('/contests');
      setData(res.data.data);
    } catch {
      setError('Could not fetch live contest schedule right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadContests();
  }, [loadContests]);

  const handleManualSync = async () => {
    setSyncing(true);
    try {
      await ensureCsrfToken();
      const res = await api.post<{ success: boolean; data: ContestFeedPayload }>('/contests/sync');
      setData(res.data.data);
      pushToast({
        variant: 'success',
        title: 'Contests synced',
        description: 'Updated LeetCode, CodeChef, Codeforces, and AtCoder schedules.',
      });
    } catch {
      pushToast({
        variant: 'error',
        title: 'Sync failed',
        description: 'Could not reach one or more contest feeds.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const filteredContests = useMemo(() => {
    const list = data?.contests ?? [];
    if (platform === 'all') return list;
    return list.filter((c) => c.platform === platform);
  }, [data, platform]);

  const lastSyncedLabel = data?.last_synced_at_iso
    ? new Date(data.last_synced_at_iso).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Not synced yet';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-main flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#3730A3] dark:text-[#818CF8]" />
            <span>CP Contests</span>
          </h1>
          <p className="text-sm text-muted">
            Auto-updated weekly contest redirect links from LeetCode, CodeChef, Codeforces &amp; AtCoder.
            In-app reminders fire automatically 1 day before every contest.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs text-muted">Updated: {lastSyncedLabel}</span>
          <Button size="sm" onClick={() => void handleManualSync()} loading={syncing}>
            <RefreshCw className="w-3.5 h-3.5" />
            Sync Now
          </Button>
        </div>
      </div>

      {/* Platform Quick Redirect Bar & Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter contests by platform">
          {PLATFORMS.map((p) => {
            const active = platform === p.key;
            return (
              <button
                key={p.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPlatform(p.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#3730A3] hover:bg-[#312E81] text-white shadow-sm'
                    : 'bg-card border border-subtle text-muted hover:text-main'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {PLATFORMS.filter((p) => p.defaultUrl).map((p) => (
            <a
              key={p.key}
              href={data?.platform_links?.[p.key] || p.defaultUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-subtle bg-card text-[11px] font-medium text-muted hover:text-main transition-colors"
            >
              <span>{p.label}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : error ? (
        <Card>
          <EmptyState
            icon={<Trophy className="w-6 h-6" />}
            title="Unable to load contests"
            description={error}
          />
        </Card>
      ) : filteredContests.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Trophy className="w-6 h-6" />}
            title="No upcoming contests found"
            description="Click Sync Now to refresh weekly schedules from LeetCode, CodeChef, Codeforces, and AtCoder."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filteredContests.map((contest) => {
            const startDate = new Date(contest.starts_at_iso);
            const formattedStart = startDate.toLocaleString(undefined, {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <Card
                key={`${contest.platform}-${contest.external_id}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                        PLATFORM_BADGE_STYLES[contest.platform]
                      }`}
                    >
                      {contest.platform_label}
                    </span>

                    {contest.status === 'running' ? (
                      <Badge variant="success">Live Now</Badge>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#3730A3] dark:text-[#818CF8]">
                        <Clock className="w-3.5 h-3.5" />
                        {formatCountdown(contest.starts_at_iso, contest.status)}
                      </span>
                    )}

                    {contest.reminder_active && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#3730A3]/10 text-[#3730A3] dark:text-[#818CF8] text-[11px] font-medium">
                        <Bell className="w-3 h-3" />
                        1-day reminder active
                      </span>
                    )}
                  </div>

                  <h2 className="text-sm sm:text-base font-semibold text-main truncate">
                    {contest.title}
                  </h2>

                  <p className="text-xs text-muted">
                    {formattedStart} · Duration: {formatDuration(contest.duration_minutes)}
                  </p>
                </div>

                <a
                  href={contest.contest_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0"
                >
                  <Button size="sm">
                    <span>Open Contest</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Button>
                </a>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

