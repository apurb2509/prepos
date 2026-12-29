interface ErrorBubbleProps {
  message?: string;
  forceShow?: boolean;
}

export function ErrorBubble({ message, forceShow = false }: ErrorBubbleProps) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className={`pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-40 transition-all duration-200 ${
        forceShow
          ? 'opacity-100 scale-100'
          : 'opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 group-focus-within:opacity-100 group-focus-within:scale-100'
      }`}
    >
      <div className="relative px-2.5 py-1 rounded-xl bg-white/95 backdrop-blur-md border border-red-300 shadow-[0_8px_20px_rgba(220,38,38,0.18)] whitespace-nowrap">
        <p className="text-[11px] font-semibold text-[#DC2626]">{message}</p>
        <span
          aria-hidden="true"
          className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 bg-white/95 border-r border-b border-red-300"
        />
      </div>
    </div>
  );
}

