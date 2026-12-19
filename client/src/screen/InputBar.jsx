import { useEffect, useRef } from 'react';

const LINE_HEIGHT = 20;
const MAX_LINES = 4;

export function InputBar({
  copy,
  value,
  micState,
  onChange,
  onSend,
  onMic,
}) {
  const areaRef = useRef(null);
  const canSend = value.trim().length > 0;
  const unavailable = micState === 'unavailable';
  const listening = micState === 'listening';

  useEffect(() => {
    const node = areaRef.current;
    if (!node) return;
    node.style.height = 'auto';
    const max = LINE_HEIGHT * MAX_LINES + 16;
    node.style.height = `${Math.min(node.scrollHeight, max)}px`;
    node.style.overflowY = node.scrollHeight > max ? 'auto' : 'hidden';
  }, [value]);

  function onKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (canSend) onSend();
    }
  }

  const micTitle = unavailable
    ? copy.micUnavailable
    : listening
      ? copy.micListening
      : copy.micIdle;

  const micClass = unavailable
    ? 'bg-[#c5d3dc] text-[#5a6a74]'
    : listening
      ? 'bg-[#c4453c] text-white ring-4 ring-[#c4453c]/35'
      : 'bg-[#24313a] text-white';

  return (
    <div className="pointer-events-auto flex items-end gap-2">
      <div className="flex w-[300px] max-w-[calc(100vw-88px)] items-end gap-1 rounded-xl border border-[#d3dee6] bg-white p-1.5 shadow-sm">
        <textarea
          ref={areaRef}
          rows={1}
          value={value}
          placeholder={copy.placeholder}
          className="max-h-[96px] min-h-[32px] flex-1 resize-none bg-transparent px-2 py-1.5 text-sm leading-5 text-[#24313a] outline-none"
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKeyDown}
        />
        <button
          type="button"
          className="mb-0.5 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[10px] bg-[#4d6b7c] text-[#f7fbfc] disabled:cursor-default disabled:opacity-40"
          aria-label={copy.send}
          disabled={!canSend}
          onClick={onSend}
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
            <path fill="currentColor" d="M3 10.5 17 3l-4.2 14-2.6-5.1L3 10.5Z" />
          </svg>
        </button>
      </div>
      <button
        type="button"
        className={`flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full ${micClass} ${unavailable ? 'cursor-default' : 'cursor-pointer'}`}
        aria-label={micTitle}
        title={micTitle}
        aria-pressed={listening}
        disabled={unavailable}
        onClick={onMic}
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
          <path
            fill="currentColor"
            d="M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11h-2Z"
          />
        </svg>
      </button>
    </div>
  );
}
