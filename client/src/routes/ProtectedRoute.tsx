import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { usePreloaderStore } from '../store/preloaderStore';
import { Skeleton } from '../components/common/Skeleton';

export function ProtectedRoute() {
  const { user, initialized } = useAuthStore();
  const preloaderPhase = usePreloaderStore((s) => s.phase);

  if (!initialized) {
    if (preloaderPhase !== 'done') {
      return null;
    }
    return (
      <div className="min-h-screen bg-app p-8 space-y-4">
        <Skeleton className="h-10 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
