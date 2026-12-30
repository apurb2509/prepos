import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { api, ensureCsrfToken } from '../../services/api';
import { useNotificationStore } from '../../store/notificationStore';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Skeleton } from '../../components/common/Skeleton';
import { EmptyState } from '../../components/common/EmptyState';

interface NotificationItem {
  id: number;
  title: string;
  body: string;
  link_url: string | null;
  type: string;
  is_read: boolean;
  created_at: string;
}

export function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const setUnreadCount = useNotificationStore((s) => s.setUnreadCount);
  const decrementUnread = useNotificationStore((s) => s.decrementUnread);
  const clearUnread = useNotificationStore((s) => s.clearUnread);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{
        success: boolean;
        data: { notifications: NotificationItem[]; unread_count: number };
      }>('/notifications');
      setItems(res.data.data.notifications);
      setUnreadCount(res.data.data.unread_count);
    } finally {
      setLoading(false);
    }
  }, [setUnreadCount]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id: number) => {
    const target = items.find((n) => n.id === id);
    if (!target || target.is_read) return;
    await ensureCsrfToken();
    await api.patch(`/notifications/${id}/read`);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    decrementUnread();
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await ensureCsrfToken();
      await api.post('/notifications/read-all');
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      clearUnread();
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-main flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#3730A3] dark:text-[#818CF8]" />
            <span>Notifications</span>
            {unreadCount > 0 && <Badge variant="primary">{unreadCount} unread</Badge>}
          </h1>
          <p className="text-sm text-muted">
            DSA Bootcamp updates, POS Coin activity penalties, and 1-day CP contest reminders appear here.
          </p>
        </div>

        {unreadCount > 0 && (
          <Button size="sm" onClick={() => void handleMarkAllRead()} loading={markingAll}>
            <CheckCheck className="w-3.5 h-3.5" />
            Mark All Read
          </Button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Bell className="w-6 h-6" />}
            title="You're all caught up"
            description="Notifications for DSA Bootcamp progress, POS Coin penalties, and upcoming CP contests will show up here."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card
              key={item.id}
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4 transition-opacity ${
                item.is_read ? 'opacity-75' : 'border-[#3730A3]/40'
              }`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {!item.is_read && (
                    <span className="w-2 h-2 rounded-full bg-[#3730A3] shrink-0" aria-label="Unread" />
                  )}
                  <h2 className="text-sm font-semibold text-main">{item.title}</h2>
                  {item.type === 'contest_reminder' && (
                    <Badge variant="primary">CP Contest Reminder</Badge>
                  )}
                  {item.type === 'dsa_registered' && (
                    <Badge variant="success">DSA Bootcamp</Badge>
                  )}
                  {item.type === 'dsa_deregistered' && (
                    <Badge variant="warning">Course Reset</Badge>
                  )}
                  {item.type === 'coin_penalty' && (
                    <Badge variant="error">POS Coin Penalty</Badge>
                  )}
                </div>
                <p className="text-xs text-muted">{item.body}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!item.is_read && (
                  <button
                    type="button"
                    onClick={() => void handleMarkRead(item.id)}
                    className="px-2.5 py-1.5 rounded-lg border border-subtle text-xs font-medium text-muted hover:text-main"
                  >
                    Mark read
                  </button>
                )}

                {item.link_url &&
                  (item.link_url.startsWith('/') ? (
                    <Link to={item.link_url}>
                      <Button size="sm">Open</Button>
                    </Link>
                  ) : (
                    <a href={item.link_url} target="_blank" rel="noopener noreferrer">
                      <Button size="sm">
                        <span>Open Contest</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Button>
                    </a>
                  ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

