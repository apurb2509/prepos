import { useEffect, useRef, useState } from 'react';
import { X, ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from '../common/Button';

interface AvatarCropModalProps {
  imageSrc: string;
  onCancel: () => void;
  onConfirm: (croppedDataUrl: string) => void;
}

const CROP_VIEW_SIZE = 200;
const OUTPUT_SIZE = 256;

export function AvatarCropModal({ imageSrc, onCancel, onConfirm }: AvatarCropModalProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);

  const [zoom, setZoom] = useState(1.15);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [naturalSize, setNaturalSize] = useState({ w: 1, h: 1 });

  useEffect(() => {
    setZoom(1.15);
    setOffset({ x: 0, y: 0 });
  }, [imageSrc]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartRef.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const maxPan = 90 * zoom;
    const nx = Math.max(-maxPan, Math.min(maxPan, e.clientX - dragStartRef.current.x));
    const ny = Math.max(-maxPan, Math.min(maxPan, e.clientY - dragStartRef.current.y));
    setOffset({ x: nx, y: ny });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStartRef.current = null;
  };

  const applyCrop = () => {
    const img = imgRef.current;
    if (!img) return;

    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.beginPath();
    ctx.arc(OUTPUT_SIZE / 2, OUTPUT_SIZE / 2, OUTPUT_SIZE / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    const baseScale = Math.max(CROP_VIEW_SIZE / naturalSize.w, CROP_VIEW_SIZE / naturalSize.h);
    const drawW = naturalSize.w * baseScale * zoom * (OUTPUT_SIZE / CROP_VIEW_SIZE);
    const drawH = naturalSize.h * baseScale * zoom * (OUTPUT_SIZE / CROP_VIEW_SIZE);
    const drawX = (OUTPUT_SIZE - drawW) / 2 + offset.x * (OUTPUT_SIZE / CROP_VIEW_SIZE);
    const drawY = (OUTPUT_SIZE - drawH) / 2 + offset.y * (OUTPUT_SIZE / CROP_VIEW_SIZE);

    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    onConfirm(canvas.toDataURL('image/jpeg', 0.88));
  };

  const baseScale = Math.max(CROP_VIEW_SIZE / naturalSize.w, CROP_VIEW_SIZE / naturalSize.h);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Crop profile picture"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
    >
      <div
        data-cursor="no-invert"
        className="w-full max-w-xs rounded-3xl bg-white dark:bg-[#151F30] border border-slate-200 dark:border-white/10 shadow-2xl p-5 space-y-4 text-[#12165c] dark:text-main"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">Crop Profile Photo</h3>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded-lg text-slate-400 hover:text-[#12165c]"
            aria-label="Close crop dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          data-pfp-no-invert="true"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="relative mx-auto w-[200px] h-[200px] rounded-full overflow-hidden bg-slate-100 border-2 border-[#12165c] cursor-grab active:cursor-grabbing touch-none select-none"
        >
          <img
            ref={imgRef}
            src={imageSrc}
            alt="Profile crop preview"
            draggable={false}
            onLoad={(e) => {
              const target = e.currentTarget;
              setNaturalSize({
                w: target.naturalWidth || 200,
                h: target.naturalHeight || 200,
              });
            }}
            className="absolute left-1/2 top-1/2 max-w-none pointer-events-none"
            style={{
              width: `${naturalSize.w * baseScale * zoom}px`,
              height: `${naturalSize.h * baseScale * zoom}px`,
              transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
            }}
          />
        </div>

        <div className="flex items-center gap-2.5 px-1">
          <ZoomOut className="w-3.5 h-3.5 text-slate-500" />
          <input
            type="range"
            min="1"
            max="3"
            step="0.05"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            aria-label="Zoom profile picture"
            className="flex-1 accent-[#12165c]"
          />
          <ZoomIn className="w-3.5 h-3.5 text-slate-500" />
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            className="!bg-[#3730A3] hover:!bg-[#312E81] active:!bg-[#1E1B4B] !text-white"
            onClick={applyCrop}
          >
            Apply Crop
          </Button>
        </div>
      </div>
    </div>
  );
}

