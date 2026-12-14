const tones = {
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-amber-soft text-amber-ink',
  danger: 'bg-danger-soft text-danger',
  neutral: 'bg-sand text-ink',
};

export function Pill({ tone = 'neutral', className = '', children }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-cap font-semibold ${tones[tone] || tones.neutral} ${className}`}>
      {children}
    </span>
  );
}
