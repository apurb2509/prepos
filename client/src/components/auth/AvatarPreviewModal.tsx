import { RefreshCw, Trash2, X } from 'lucide-react';
import { Button } from '../common/Button';

interface AvatarPreviewModalProps {
  imageSrc: string;
  onClose: () => void;
  onReplace: () => void;
  onRemove: () => void;
}

export function AvatarPreviewModal({
  imageSrc,
  onClose,
  onReplace,
  onRemove,
}: AvatarPreviewModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Profile picture preview"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
    >
      <div
        data-cursor="no-invert"
        className="w-full max-w-xs rounded-3xl bg-white dark:bg-[#151F30] border border-slate-200 dark:border-white/10 shadow-2xl p-5 space-y-4 text-[#12165c] dark:text-main"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">Profile Picture</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-[#12165c]"
            aria-label="Close profile picture preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mx-auto w-44 h-44 rounded-full overflow-hidden border-2 border-[#12165c]/30 shadow-md bg-slate-100">
          <img src={imageSrc} alt="Uploaded profile" className="w-full h-full object-cover" />
        </div>

        <div className="flex items-center justify-center gap-2.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onReplace}
            className="flex-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Replace
          </Button>
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={onRemove}
            className="flex-1"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Remove
          </Button>
        </div>
      </div>
    </div>
  );
}

