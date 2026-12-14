import { useEffect, useId, useRef } from 'react';

export function Dialog({ title, children, onClose }) {
  const titleId = useId();
  const ref = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = ref.current;
    const focusTarget = dialog?.querySelector('input, select, textarea, button, a[href]');
    focusTarget?.focus();

    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const nodes = [...dialog.querySelectorAll('button, input, select, textarea, a[href]')].filter(
        (el) => !el.disabled,
      );
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-charcoal/45 p-5"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        ref={ref}
        className="w-full max-w-[440px] rounded-card border border-line bg-white p-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <h2 id={titleId} className="mb-2 font-display text-xl font-semibold">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}
