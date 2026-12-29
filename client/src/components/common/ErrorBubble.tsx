interface ErrorBubbleProps {
  message?: string;
}

export function ErrorBubble({ message }: ErrorBubbleProps) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="pointer-events-none absolute bottom-full right-0 mb-1 z-40 opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 transition-all duration-150"
    >
      <div className="relative px-2.5 py-1 rounded-xl bg-white/95 backdrop-blur-md border border-red-400 shadow-[0_8px_20px_rgba(220,38,38,0.18)] whitespace-nowrap">
        <p className="text-[11px] font-semibold text-[#DC2626]">{message}</p>
        <span
          aria-hidden="true"
          className="absolute -bottom-1 right-4 w-2 h-2 rotate-45 bg-white/95 border-r border-b border-red-400"
        />
      </div>
    </div>
  );
}
