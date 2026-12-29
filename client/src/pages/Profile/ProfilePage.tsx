import { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import {
  Activity,
  Award,
  Calendar,
  Check,
  Clock,
  Copy,
  Download,
  FileText,
  Flame,
  QrCode,
  User as UserIcon,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { api, ensureCsrfToken } from '../../services/api';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Skeleton } from '../../components/common/Skeleton';
import { EmptyState } from '../../components/common/EmptyState';
import { PosCoinIcon } from '../../components/common/PosCoinIcon';
import { UserAvatarIcon } from '../../components/common/UserAvatarIcon';
import { LeetCodeDifficultyRing } from '../../components/dashboard/LeetCodeDifficultyRing';
import { useToastStore } from '../../store/toastStore';

type ActivityRange = 'day' | 'week' | 'month' | 'year';
type QrFormat = 'png' | 'svg' | 'jpeg' | 'webp';

interface PublicProfileData {
  user_id: number;
  is_owner: boolean;
  username: string;
  full_name: string;
  gender: 'male' | 'female' | 'other' | null;
  avatar_url: string | null;
  target_role: string;
  bio: string | null;
  pos_coins: number;
  streak: number;
  longest_streak: number;
  joined_at_iso: string;
  joined_date_formatted: string;
  member_since: {
    years: number;
    months: number;
    days: number;
    label: string;
  };
  last_visited_iso: string | null;
  last_visited_label: string;
  profile_qr_token: string;
  profile_qr_svg: string | null;
  activity_range: ActivityRange;
  activity_graph: Array<{
    label: string;
    date: string;
    completed: number;
    total: number;
  }>;
  dsa_summary: {
    total_solved: number;
    total_questions: number;
    attempting: number;
    difficulty_distribution: Array<{
      name: string;
      solved: number;
      total: number;
    }>;
  };
}

const RANGES: Array<{ key: ActivityRange; label: string }> = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];

const QR_FORMATS: QrFormat[] = ['png', 'svg', 'jpeg', 'webp'];

export function ProfilePage() {
  const { username = '' } = useParams<{ username: string }>();
  const pushToast = useToastStore((s) => s.push);

  const [profile, setProfile] = useState<PublicProfileData | null>(null);
  const [range, setRange] = useState<ActivityRange>('week');
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [qrSvg, setQrSvg] = useState<string | null>(null);
  const [qrPngUrl, setQrPngUrl] = useState<string | null>(null);
  const [qrFormat, setQrFormat] = useState<QrFormat>('png');
  const [copiedLink, setCopiedLink] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/profile/${username}`
      : `https://prepos.app/profile/${username}`;

  const loadProfile = useCallback(
    async (selectedRange: ActivityRange) => {
      if (!username) return;
      setLoading(true);
      setNotFound(false);
      try {
        const res = await api.get<{ success: boolean; data: PublicProfileData }>(
          `/profiles/${encodeURIComponent(username)}`,
          { params: { range: selectedRange } }
        );
        setProfile(res.data.data);
      } catch {
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    },
    [username]
  );

  useEffect(() => {
    void loadProfile(range);
  }, [loadProfile, range]);

  // Generate spec-compliant QR code & persist once in database against user ID
  useEffect(() => {
    if (!profile) return;
    let active = true;

    const qrPayload = `${shareUrl}?uid=${encodeURIComponent(profile.profile_qr_token)}`;

    const prepareQr = async () => {
      try {
        const pngUrl = await QRCode.toDataURL(qrPayload, {
          width: 320,
          margin: 2,
          color: { dark: '#12165c', light: '#FFFFFF' },
        });
        if (active) setQrPngUrl(pngUrl);

        if (profile.profile_qr_svg) {
          if (active) setQrSvg(profile.profile_qr_svg);
        } else {
          const generatedSvg = await QRCode.toString(qrPayload, {
            type: 'svg',
            width: 320,
            margin: 2,
            color: { dark: '#12165c', light: '#FFFFFF' },
          });
          if (active) setQrSvg(generatedSvg);

          if (profile.is_owner) {
            try {
              await ensureCsrfToken();
              await api.post('/profile/qr', { qr_svg: generatedSvg });
            } catch {
              // ignore if already persisted concurrently
            }
          }
        }
      } catch {
        // ignore QR fallback error in headless test envs
      }
    };

    void prepareQr();
    return () => {
      active = false;
    };
  }, [profile, shareUrl]);

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      pushToast({ variant: 'info', title: 'Profile URL', description: shareUrl });
    }
  };

  const handleDownloadQr = async () => {
    if (!profile) return;
    const filename = `prepos_profile_${profile.username}_qr.${qrFormat}`;

    if (qrFormat === 'svg' && qrSvg) {
      const blob = new Blob([qrSvg], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    const qrPayload = `${shareUrl}?uid=${encodeURIComponent(profile.profile_qr_token)}`;
    const mime =
      qrFormat === 'jpeg' ? 'image/jpeg' : qrFormat === 'webp' ? 'image/webp' : 'image/png';
    const dataUrl = await QRCode.toDataURL(qrPayload, {
      type: mime as 'image/png' | 'image/jpeg' | 'image/webp',
      width: 512,
      margin: 2,
      color: { dark: '#12165c', light: '#FFFFFF' },
    });

    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.click();
  };

  const handleDownloadPdf = async () => {
    if (!profile) return;
    setExportingPdf(true);
    try {
      const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a5' });
      const w = doc.internal.pageSize.getWidth();
      const h = doc.internal.pageSize.getHeight();

      // Header band
      doc.setFillColor(55, 48, 163);
      doc.rect(0, 0, w, 72, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(20);
      doc.text('PrepOS Profile Card', 28, 36);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(`@${profile.username}  ·  ${profile.target_role}`, 28, 54);

      // Body details
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      doc.text(profile.full_name, 28, 112);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.setTextColor(71, 85, 105);
      doc.text(profile.member_since.label, 28, 136);
      doc.text(`Joined: ${profile.joined_date_formatted}`, 28, 154);
      doc.text(`Last visited: ${profile.last_visited_label}`, 28, 172);
      doc.text(
        `DSA Solved: ${profile.dsa_summary.total_solved}/${profile.dsa_summary.total_questions}   |   Streak: ${profile.streak}d (Best ${profile.longest_streak}d)   |   POS Coins: ${profile.pos_coins}`,
        28,
        200
      );

      // Shareable URL
      doc.setTextColor(55, 48, 163);
      doc.setFontSize(10);
      doc.text(shareUrl, 28, h - 28);

      // Embedded unique QR code on right side
      if (qrPngUrl) {
        doc.addImage(qrPngUrl, 'PNG', w - 160, 96, 128, 128);
        doc.setTextColor(100, 116, 139);
        doc.setFontSize(8.5);
        doc.text('Scan to open PrepOS profile', w - 156, 238);
      }

      doc.save(`prepos_profile_${profile.username}.pdf`);
    } finally {
      setExportingPdf(false);
    }
  };

  if (loading && !profile) {
    return (
      <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-5">
        <Skeleton className="h-64" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (notFound || !profile) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <Card>
          <EmptyState
            icon={<UserIcon className="w-6 h-6" />}
            title="Profile not found"
            description={`No active PrepOS user matched "@${username}".`}
            action={
              <Link to="/home">
                <Button size="sm">Back to Home</Button>
              </Link>
            }
          />
        </Card>
      </div>
    );
  }

  return (
    <div data-testid="public-profile-page" className="max-w-6xl mx-auto px-3 sm:px-6 py-5 space-y-5">
      {/* Top Codeforces-Inspired Profile Card */}
      <Card className="p-5 sm:p-6 border-subtle">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left: Identity, Dates, Stats, Share URL & QR Actions */}
          <div className="lg:col-span-7 space-y-4">
            <div className="space-y-1">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#3730A3]/12 text-[#3730A3] dark:text-[#A5B4FC] text-xs font-bold">
                {profile.target_role}
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-main tracking-tight">
                {profile.full_name}
              </h1>
              <p className="text-sm font-mono font-semibold text-[#3730A3] dark:text-[#818CF8]">
                @{profile.username}
              </p>
            </div>

            {/* Key Metrics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="px-3 py-2 rounded-xl bg-app/80 border border-subtle">
                <p className="text-[11px] text-muted flex items-center gap-1">
                  <PosCoinIcon className="w-3.5 h-3.5" /> POS Coins
                </p>
                <p className="text-base font-bold text-main tabular-nums mt-0.5">{profile.pos_coins}</p>
              </div>
              <div className="px-3 py-2 rounded-xl bg-app/80 border border-subtle">
                <p className="text-[11px] text-muted flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-[#3730A3] dark:text-[#818CF8]" /> Streak
                </p>
                <p className="text-base font-bold text-main tabular-nums mt-0.5">{profile.streak}d</p>
              </div>
              <div className="px-3 py-2 rounded-xl bg-app/80 border border-subtle">
                <p className="text-[11px] text-muted flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 text-[#3730A3] dark:text-[#818CF8]" /> Best Streak
                </p>
                <p className="text-base font-bold text-main tabular-nums mt-0.5">{profile.longest_streak}d</p>
              </div>
              <div className="px-3 py-2 rounded-xl bg-app/80 border border-subtle">
                <p className="text-[11px] text-muted flex items-center gap-1">
                  <Activity className="w-3.5 h-3.5 text-[#3730A3] dark:text-[#818CF8]" /> DSA Solved
                </p>
                <p className="text-base font-bold text-main tabular-nums mt-0.5">
                  {profile.dsa_summary.total_solved}/{profile.dsa_summary.total_questions}
                </p>
              </div>
            </div>

            {/* Joining Duration & Last Visited */}
            <div className="space-y-1.5 text-sm">
              <p className="flex items-center gap-2 text-main font-medium" data-testid="profile-member-since">
                <Calendar className="w-4 h-4 text-[#3730A3] dark:text-[#818CF8] shrink-0" />
                <span>{profile.member_since.label}</span>
                <span className="text-xs text-muted">({profile.joined_date_formatted})</span>
              </p>
              <p className="flex items-center gap-2 text-muted text-xs sm:text-sm" data-testid="profile-last-visited">
                <Clock className="w-4 h-4 text-[#3730A3] dark:text-[#818CF8] shrink-0" />
                <span>Last visited: {profile.last_visited_label}</span>
              </p>
            </div>

            {/* Shareable Link + Export Actions */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-app border border-subtle text-xs text-muted max-w-full">
                <span className="truncate font-mono">{shareUrl}</span>
                <button
                  type="button"
                  onClick={() => void handleCopyShareLink()}
                  aria-label="Copy profile link"
                  className="text-[#3730A3] dark:text-[#818CF8] hover:opacity-80 shrink-0"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              <Button size="sm" onClick={() => void handleDownloadPdf()} loading={exportingPdf}>
                <FileText className="w-3.5 h-3.5" />
                <span>Download PDF</span>
              </Button>
            </div>
          </div>

          {/* Right: Expanded Profile Picture + Unique One-Time QR Code */}
          <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-row items-center justify-end gap-4">
            {/* Expanded Profile Picture Frame */}
            <div className="p-2 rounded-2xl bg-app border border-subtle shadow-sm">
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.full_name}
                  className="w-40 h-44 sm:w-44 sm:h-48 rounded-xl object-cover"
                />
              ) : (
                <div className="w-40 h-44 sm:w-44 sm:h-48 rounded-xl flex items-center justify-center bg-card">
                  <UserAvatarIcon
                    avatarUrl={null}
                    gender={profile.gender}
                    alt={profile.full_name}
                    sizeClass="w-32 h-32"
                  />
                </div>
              )}
            </div>

            {/* Persistent One-Time Unique QR Card */}
            <div className="flex flex-col items-center gap-2 p-3 rounded-2xl bg-app border border-subtle">
              <div className="flex items-center gap-1 text-[11px] font-semibold text-main">
                <QrCode className="w-3.5 h-3.5 text-[#3730A3] dark:text-[#818CF8]" />
                <span>Profile QR</span>
              </div>

              <div
                data-testid="profile-unique-qr"
                className="w-28 h-28 rounded-xl bg-white p-1.5 border border-subtle flex items-center justify-center overflow-hidden"
              >
                {qrPngUrl ? (
                  <img src={qrPngUrl} alt={`QR code for @${profile.username}`} className="w-full h-full object-contain" />
                ) : (
                  <span className="text-[10px] text-slate-500">Generating...</span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <select
                  aria-label="QR download format"
                  value={qrFormat}
                  onChange={(e) => setQrFormat(e.target.value as QrFormat)}
                  className="h-7 px-2 rounded-lg bg-card border border-subtle text-[11px] font-semibold text-main uppercase focus:outline-none"
                >
                  {QR_FORMATS.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {fmt.toUpperCase()}
                    </option>
                  ))}
                </select>
                <Button size="sm" onClick={() => void handleDownloadQr()} className="!h-7 !px-2.5 !text-[11px]">
                  <Download className="w-3 h-3" />
                  <span>QR</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Bottom: Task Activity Graph (Day / Week / Month / Year) + DSA Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-main">Task Activity Graph</h2>
              <p className="text-xs text-muted">Number of tasks completed across selected timeframe</p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-app border border-subtle">
              {RANGES.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => setRange(r.key)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    range === r.key
                      ? 'bg-[#3730A3] text-white shadow-sm'
                      : 'text-muted hover:text-main'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={profile.activity_graph}>
                <defs>
                  <linearGradient id="profileActivityFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3730A3" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#3730A3" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(139,155,184,0.16)" />
                <XAxis dataKey="label" stroke="#8B9BB8" fontSize={11} />
                <YAxis allowDecimals={false} stroke="#8B9BB8" fontSize={11} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="completed"
                  name="Tasks Done"
                  stroke="#3730A3"
                  strokeWidth={2.5}
                  fill="url(#profileActivityFill)"
                  dot={{ r: 3.5, fill: '#3730A3', strokeWidth: 2, stroke: '#FFFFFF' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5 p-5 flex flex-col justify-between">
          <h2 className="text-base font-semibold text-main mb-3">DSA Difficulty Breakdown</h2>
          <LeetCodeDifficultyRing
            distribution={profile.dsa_summary.difficulty_distribution}
            totalSolved={profile.dsa_summary.total_solved}
            totalQuestions={profile.dsa_summary.total_questions}
            attempting={profile.dsa_summary.attempting}
          />
        </Card>
      </div>
    </div>
  );
}

