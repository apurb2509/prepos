import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface SmoothSelectOption {
  value: string;
  label: string;
  dotClass?: string;
  tagClass?: string;
}

interface SmoothSelectProps {
  id?: string;
  label?: string;
  ariaLabel?: string;
  value: string;
  onChange: (nextValue: string) => void;
  options: SmoothSelectOption[];
  disabled?: boolean;
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
  tabIndex?: number;
  placement?: 'bottom' | 'top';
}

const OPTION_HEIGHT = 36;

export function SmoothSelect({
  id,
  label,
  ariaLabel,
  value,
  onChange,
  options,
  disabled = false,
  className = '',
  buttonClassName = '',
  menuClassName = '',
  tabIndex,
  placement = 'bottom',
}: SmoothSelectProps) {
  const autoId = useId();
  const controlId = id ?? autoId;
  const rootRef = useRef<HTMLDivElement | null>(null);

  const [open, setOpen] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : options[0];
  const pillIdx = hoveredIdx !== null ? hoveredIdx : selectedIndex;

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
        setHoveredIdx(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setHoveredIdx(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      {label && (
        <label htmlFor={controlId} className="block text-xs font-medium text-muted mb-1">
          {label}
        </label>
      )}
      <button
        id={controlId}
        type="button"
        disabled={disabled}
        tabIndex={tabIndex}
        aria-label={ariaLabel || label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (disabled) return;
          setHoveredIdx(null);
          setOpen((prev) => !prev);
        }}
        className={`w-full inline-flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm rounded-xl bg-app border border-subtle text-main text-left transition-colors focus:outline-none focus:border-primary ${
          disabled ? 'opacity-65 cursor-not-allowed' : 'hover:border-primary/40 cursor-pointer'
        } ${buttonClassName}`}
      >
        <span className="inline-flex items-center gap-2 min-w-0 truncate">
          {selectedOption?.dotClass && (
            <span
              aria-hidden="true"
              className={`w-2 h-2 rounded-full shrink-0 ${selectedOption.dotClass}`}
            />
          )}
          <span className="truncate">{selectedOption?.label ?? value}</span>
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-muted transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel || label || 'Options'}
          onMouseLeave={() => setHoveredIdx(null)}
          className={`absolute left-0 right-0 min-w-[175px] rounded-2xl bg-card border border-subtle shadow-2xl p-1.5 z-50 max-h-64 overflow-y-auto ${
            placement === 'top' ? 'bottom-full mb-1.5 origin-bottom' : 'mt-1.5 origin-top'
          } ${menuClassName}`}
        >
          <div className="relative flex flex-col">
            <div
              aria-hidden="true"
              className="absolute left-0 right-0 rounded-xl bg-primary/15 border border-primary/25 pointer-events-none transition-all duration-200 ease-out"
              style={{
                height: `${OPTION_HEIGHT}px`,
                transform: `translateY(${Math.max(0, pillIdx) * OPTION_HEIGHT}px)`,
                opacity: pillIdx >= 0 ? 1 : 0,
              }}
            />

            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = pillIdx === idx;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onFocus={() => setHoveredIdx(idx)}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                    setHoveredIdx(null);
                  }}
                  style={{ height: `${OPTION_HEIGHT}px` }}
                  className={`relative z-10 w-full flex items-center px-2.5 rounded-xl text-sm font-medium text-left transition-colors ${
                    isSelected || isHighlighted
                      ? 'text-primary font-semibold'
                      : 'text-main/85 hover:text-primary'
                  }`}
                >
                  {opt.tagClass ? (
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold truncate ${opt.tagClass}`}
                    >
                      {opt.dotClass && (
                        <span
                          aria-hidden="true"
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${opt.dotClass}`}
                        />
                      )}
                      <span className="truncate">{opt.label}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2 min-w-0 truncate px-0.5">
                      {opt.dotClass && (
                        <span
                          aria-hidden="true"
                          className={`w-2 h-2 rounded-full shrink-0 ${opt.dotClass}`}
                        />
                      )}
                      <span className="truncate">{opt.label}</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

