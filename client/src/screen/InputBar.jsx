import { useEffect, useRef } from 'react';

const LINE_HEIGHT = 20;
const MAX_LINES = 4;

const MIC_PATH =
  'M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11h-2Z';

const INPUT_BAR_CSS = `
.input-bar-wrap {
  pointer-events: auto;
  padding-bottom: max(0px, calc(env(safe-area-inset-bottom, 0px) - 16px));
}
.input-bar {
  box-sizing: border-box;
  display: flex;
  align-items: flex-end;
  width: 360px;
  max-width: calc(100vw - 24px);
  min-height: 56px;
  padding: 6px 7px 6px 0;
  border: 1px solid rgba(45, 52, 54, 0.14);
  border-radius: 28px;
  background: rgba(251, 250, 245, 0.95);
  box-shadow: 0 8px 24px rgba(45, 52, 54, 0.08);
  transition: border-color 200ms, box-shadow 200ms;
}
.input-bar.is-listening {
  padding: 5px 6px 5px 0;
  border-width: 2px;
  border-color: var(--accent, #c4502a);
  box-shadow: 0 8px 24px rgba(45, 52, 54, 0.08), 0 0 0 6px rgba(196, 80, 42, 0.14);
}
.input-wave {
  display: flex;
  align-items: center;
  align-self: center;
  gap: 3px;
  height: 24px;
  margin: 0 8px 0 16px;
}
.input-wave span {
  display: block;
  width: 3px;
  height: 5px;
  border-radius: 2px;
  background: var(--accent, #c4502a);
  animation: input-wave-bar 1s ease-in-out infinite;
}
.input-wave span:nth-child(1) { animation-delay: 0s; }
.input-wave span:nth-child(2) { animation-delay: 0.09s; }
.input-wave span:nth-child(3) { animation-delay: 0.18s; }
.input-wave span:nth-child(4) { animation-delay: 0.27s; }
.input-wave span:nth-child(5) { animation-delay: 0.36s; }
@keyframes input-wave-bar {
  0%, 100% { height: 5px; }
  50% { height: 22px; }
}
.input-bar-text {
  flex: 1;
  min-width: 0;
  max-height: 96px;
  min-height: 42px;
  margin: 0;
  padding: 11px 8px 11px 20px;
  border: 0;
  resize: none;
  background: transparent;
  color: var(--ink, #2d3436);
  font-family: var(--sans, Inter, system-ui, sans-serif);
  font-size: 14px;
  line-height: 20px;
  outline: none;
}
.input-bar.is-listening .input-bar-text {
  padding-left: 0;
}
.input-bar-text::placeholder {
  color: var(--muted, #8a847a);
}
.input-send {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  margin: 0 8px 0 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--ink, #2d3436);
  color: #f6f4ed;
  cursor: pointer;
}
.input-mic {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--accent, #c4502a);
  color: #fff;
  cursor: pointer;
  transition: transform 150ms;
}
.input-mic:hover:not(:disabled) {
  transform: scale(1.06);
}
.input-mic:active:not(:disabled) {
  transform: scale(0.96);
}
.input-mic.is-listening {
  background: var(--ink, #2d3436);
  color: #fff;
}
.input-mic.is-unavailable,
.input-mic:disabled {
  background: #d9d2c3;
  color: var(--muted, #8a847a);
  cursor: default;
  transform: none;
}
.input-mic:focus-visible {
  outline: 2px solid var(--ink, #2d3436);
  outline-offset: 3px;
}
.input-mic svg,
.input-send svg {
  display: block;
}
@media (max-width: 640px) {
  .input-bar {
    width: calc(100vw - 24px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .input-bar {
    transition: none;
  }
  .input-wave span {
    height: 12px;
    animation: none;
  }
  .input-mic {
    transition: none;
  }
}
`;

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

  const placeholder = listening && value.length === 0
    ? copy.placeholderListening
    : copy.placeholder;

  const micClass = unavailable
    ? 'input-mic is-unavailable'
    : listening
      ? 'input-mic is-listening'
      : 'input-mic';

  return (
    <div className="input-bar-wrap">
      <style>{INPUT_BAR_CSS}</style>
      <span role="status" aria-live="polite" className="sr-only">
        {listening ? copy.placeholderListening : ''}
      </span>
      <div className={`input-bar${listening ? ' is-listening' : ''}`}>
        {listening ? (
          <div className="input-wave" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        ) : null}
        <textarea
          ref={areaRef}
          rows={1}
          value={value}
          placeholder={placeholder}
          className="input-bar-text"
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKeyDown}
        />
        {canSend ? (
          <button
            type="button"
            className="input-send"
            aria-label={copy.send}
            onClick={onSend}
          >
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <path fill="currentColor" d="M3 10.5 17 3l-4.2 14-2.6-5.1L3 10.5Z" />
            </svg>
          </button>
        ) : null}
        <button
          type="button"
          className={micClass}
          aria-label={micTitle}
          title={micTitle}
          aria-pressed={listening}
          disabled={unavailable}
          onClick={onMic}
        >
          {listening ? (
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" />
            </svg>
          ) : unavailable ? (
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path fill="currentColor" d={MIC_PATH} />
              <path
                d="M5 5 19 19"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path fill="currentColor" d={MIC_PATH} />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}
