import { useCallback, useEffect, useState } from 'react';
import { Award, History } from 'lucide-react';
import { api } from '../../services/api';
import { useCoinStore, type PosCoinsPayload } from '../../store/coinStore';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Skeleton } from '../../components/common/Skeleton';
import { EmptyState } from '../../components/common/EmptyState';
import { PosCoinIcon } from '../../components/common/PosCoinIcon';
import { Pagination } from '../../components/common/Pagination';

interface CoinRule {
  key: string;
  label: string;
  amount: number;
}

interface CoinTxn {
  id: number;
  amount: number;
  category: string;
  reason: string;
  created_at: string;
}

interface WalletPagination {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

interface WalletResponse extends PosCoinsPayload {
  balance: number;
  rules: CoinRule[];
  transactions: CoinTxn[];
  pagination: WalletPagination;
}

const TXNS_PER_PAGE = 10;

export function CoinsPage() {
  const syncFromPayload = useCoinStore((s) => s.syncFromPayload);
  const storeBalance = useCoinStore((s) => s.balance);
  const [wallet, setWallet] = useState<WalletResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const loadWallet = useCallback(
    async (targetPage: number) => {
      setLoading(true);
      try {
        const res = await api.get<{ success: boolean; data: WalletResponse }>('/coins', {
          params: { page: targetPage, limit: TXNS_PER_PAGE },
        });
        setWallet(res.data.data);
        setPage(res.data.data.pagination?.page ?? targetPage);
        syncFromPayload(res.data.data);
      } finally {
        setLoading(false);
      }
    },
    [syncFromPayload]
  );

  useEffect(() => {
    void loadWallet(1);
  }, [loadWallet]);

  const displayedBalance = wallet?.balance ?? storeBalance;
  const pagination = wallet?.pagination ?? {
    page,
    limit: TXNS_PER_PAGE,
    total: wallet?.transactions.length ?? 0,
    total_pages: 1,
  };

  return (
    <div className="space-y-6">
      {/* Golden Hero Balance Card */}
      <div
        className="relative overflow-hidden rounded-3xl p-6 sm:p-8 text-white shadow-xl border border-amber-300/40"
        style={{
          background:
            'linear-gradient(135deg, #78350F 0%, #B45309 35%, #D97706 70%, #F59E0B 100%)',
        }}
      >
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-black/20 border border-amber-200/40 flex items-center justify-center backdrop-blur-sm shadow-lg">
              <PosCoinIcon className="w-12 h-12" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-100/90">
                POS Coins Wallet
              </p>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight tabular-nums mt-0.5">
                {displayedBalance.toLocaleString()}{' '}
                <span className="text-lg font-bold text-amber-100">POS</span>
              </h1>
              <p className="text-xs text-amber-100/85 mt-1">
                Earned automatically from daily logins, solving DSA questions, and completing daily tasks.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Earning Rules */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold text-main flex items-center gap-2">
          <Award className="w-4 h-4 text-amber-500" />
          <span>How to Earn POS Coins</span>
        </h2>

        {loading && !wallet ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(wallet?.rules ?? []).map((rule) => (
              <Card key={rule.key} className="flex items-center justify-between gap-3 py-3.5">
                <span className="text-sm font-medium text-main">{rule.label}</span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-bold shrink-0 ${
                    rule.amount < 0
                      ? 'bg-rose-500/15 border-rose-500/35 text-rose-600 dark:text-rose-300'
                      : 'bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-300'
                  }`}
                >
                  <PosCoinIcon className={`w-3.5 h-3.5 ${rule.amount < 0 ? 'opacity-75 grayscale-[30%]' : ''}`} />
                  {rule.amount < 0 ? rule.amount : `+${rule.amount}`}
                </span>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Recent Transactions (Paginated, most recent first) */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold text-main flex items-center gap-2">
          <History className="w-4 h-4 text-amber-500" />
          <span>Recent Activity</span>
        </h2>

        {loading && !wallet ? (
          <Skeleton className="h-40" />
        ) : (wallet?.transactions ?? []).length === 0 ? (
          <Card>
            <EmptyState
              icon={<PosCoinIcon className="w-8 h-8" />}
              title="No POS Coins earned yet"
              description="Complete today's login, solve a DSA question, or check off a daily task to start collecting POS Coins."
            />
          </Card>
        ) : (
          <>
            <Card className="divide-y divide-subtle p-0 overflow-hidden">
              {wallet!.transactions.map((txn) => (
                <div
                  key={txn.id}
                  className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-app/50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-main truncate">{txn.reason}</p>
                    <p className="text-[11px] text-muted mt-0.5">
                      {new Date(txn.created_at.replace(' ', 'T')).toLocaleString()}
                    </p>
                  </div>
                  <Badge
                    variant={txn.amount < 0 ? 'error' : 'warning'}
                    className="shrink-0 font-bold tabular-nums"
                  >
                    {txn.amount < 0 ? `${txn.amount} POS` : `+${txn.amount} POS`}
                  </Badge>
                </div>
              ))}
            </Card>

            <Pagination
              page={pagination.page}
              totalPages={pagination.total_pages}
              totalItems={pagination.total}
              itemLabel="entries"
              onPageChange={(nextPage) => void loadWallet(nextPage)}
            />
          </>
        )}
      </div>
    </div>
  );
}
