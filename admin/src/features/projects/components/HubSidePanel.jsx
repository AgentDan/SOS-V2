import { useEffect, useRef, useState } from 'react';
import { Dialog } from '../../../shared/ui/Dialog.jsx';
import { formatTurnMs, isCutField } from '../model/turns.js';
import { blockStepInTurn, clientSaw } from '../model/hub.js';
import { hubBlockByCode, stepPhrase } from '../blocks/index.js';
import { blockPanelNeighbors, summarizeIoFields } from '../blocks/shared/panel.js';

function settingsLabel(link) {
  if (link.kind === 'tab' && link.tab === 'dialogue') return 'Dialogue';
  if (link.kind === 'tab' && link.tab === 'catalog') return 'Catalog';
  if (link.kind === 'tab' && link.tab === 'placement') return 'Placement';
  if (link.kind === 'section') return 'AI';
  return link.label;
}

function NeighborRow({ row, missing, onHover, onLeave, onSelect }) {
  return (
    <button
      type="button"
      title={row.title}
      className={`flex h-[22px] w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-ctl border-0 px-1 text-left ${row.hot ? 'bg-orange-soft' : 'bg-transparent hover:bg-hover'}`}
      onMouseEnter={() => onHover?.({ from: row.from, to: row.to })}
      onMouseLeave={onLeave}
      onFocus={() => onHover?.({ from: row.from, to: row.to })}
      onBlur={onLeave}
      onClick={() => onSelect?.(row.code)}
    >
      <span className={`shrink-0 font-mono text-cap font-semibold ${missing ? 'text-danger-bright' : 'text-ink'}`}>
        {row.label}
      </span>
      <span className="min-w-0 flex-1 truncate text-cap text-muted">{row.caption}</span>
      {row.pending ? <span className="shrink-0 text-cap text-muted">ещё нет</span> : null}
    </button>
  );
}

function IoBlock({ title, value, limit, onOpen }) {
  const summary = summarizeIoFields(value, limit);
  if (!summary.lines.length && !isCutField(value) && value == null) return null;
  const fullTitle = summary.lines.join('\n');
  return (
    <button
      type="button"
      title={fullTitle}
      className="mt-1 w-full cursor-pointer rounded-ctl border-0 bg-transparent p-0 text-left hover:bg-hover"
      onClick={onOpen}
    >
      <p className="m-0 text-cap font-semibold text-muted">{title}</p>
      {summary.lines.map((line) => (
        <p key={line} className="m-0 truncate font-mono text-cap text-ink">{line}</p>
      ))}
      {summary.extra ? <p className="m-0 text-cap text-muted">{`ещё ${summary.extra}`}</p> : null}
    </button>
  );
}

export function HubSidePanel({
  blockCode,
  turn,
  questions,
  selectedQuestion,
  emptyOptions,
  onClose,
  onOpenTab,
  onSelectBlock,
  onHoverPair,
}) {
  const rootRef = useRef(null);
  const [ioLimit, setIoLimit] = useState(2);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [jsonValue, setJsonValue] = useState(null);
  const [jsonTitle, setJsonTitle] = useState('');
  const block = blockCode ? hubBlockByCode(blockCode) : null;
  const neighbors = block ? blockPanelNeighbors(block.code, turn) : null;
  const step = block ? blockStepInTurn(turn, block.code) : null;
  const phrase = step ? stepPhrase(step, { questions, turn }) : null;
  const saw = turn ? clientSaw(turn, questions) : null;

  useEffect(() => {
    setSettingsOpen(false);
    setJsonValue(null);
  }, [blockCode, turn?.id]);

  useEffect(() => {
    const node = rootRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => {
      setIoLimit(node.clientHeight < 420 ? 1 : 2);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [blockCode]);

  function openSettings(link) {
    setSettingsOpen(false);
    if (link.kind === 'tab') onOpenTab?.(link.tab);
    if (link.kind === 'section' && link.hash) location.hash = link.hash;
  }

  function missingCode(code) {
    if (code === 'клиент') return false;
    const item = hubBlockByCode(code);
    return !item || item.inCode === false;
  }

  if (!block) {
    if (turn && saw) {
      return (
        <div ref={rootRef} className="flex min-h-0 min-w-0 flex-col overflow-hidden">
          <h2 className="m-0 font-display text-ui font-semibold text-ink">Клиент увидел</h2>
          {saw.reply ? (
            <>
              <p className="mt-2 mb-0 text-cap font-semibold text-muted">Ответ</p>
              <p className="mt-0.5 mb-0 line-clamp-6 text-ui text-ink" title={saw.reply}>{saw.reply}</p>
            </>
          ) : null}
          {saw.question ? (
            <>
              <p className="mt-2 mb-0 text-cap font-semibold text-muted">Следующий вопрос</p>
              <p className="mt-0.5 mb-0 truncate text-ui text-ink" title={saw.question}>{saw.question}</p>
            </>
          ) : null}
          {saw.done && !saw.question ? (
            <p className="mt-2 mb-0 text-ui text-ink">Диалог закончен</p>
          ) : null}
        </div>
      );
    }
    const options = Array.isArray(emptyOptions) ? emptyOptions : [];
    return (
      <div ref={rootRef} className="flex min-h-0 min-w-0 flex-col overflow-hidden">
        <h2 className="m-0 font-display text-ui font-semibold text-ink">Ответа ещё нет</h2>
        {selectedQuestion && options.length ? (
          <>
            <p className="mt-2 mb-0 text-cap font-semibold text-muted">Варианты</p>
            <ul className="mt-1 mb-0 flex list-none flex-col p-0">
              {options.slice(0, 8).map((option) => (
                <li key={option.id} className="truncate text-ui text-ink" title={option.label}>{option.label}</li>
              ))}
            </ul>
            {options.length > 8 ? (
              <p className="mt-1 mb-0 text-cap text-muted">{`ещё ${options.length - 8}`}</p>
            ) : null}
          </>
        ) : null}
      </div>
    );
  }

  let turnLine = 'Ответа ещё нет';
  let turnFailed = false;
  if (block.inCode === false) {
    turnLine = 'Нет в системе';
    turnFailed = true;
  } else if (turn && !step) {
    turnLine = 'В этом ходе не участвовал';
  } else if (turn && step && phrase) {
    turnLine = phrase.text;
    turnFailed = phrase.failed;
  }
  const stepMs = turn && step && Number.isFinite(step.ms) ? formatTurnMs(step.ms) : '';
  const links = Array.isArray(block.settingsLinks) ? block.settingsLinks : [];

  return (
    <div ref={rootRef} className="flex min-h-0 min-w-0 flex-col overflow-hidden">
      <div className="flex min-w-0 items-start justify-between gap-1">
        <h2 className="m-0 min-w-0 truncate font-display text-ui font-semibold text-ink" title={block.description}>
          {`${block.code} · ${block.shortTitle || block.title}`}
        </h2>
        <div className="relative flex shrink-0 items-center">
          {links.length ? (
            <button
              type="button"
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-ctl border-0 bg-transparent text-ink hover:bg-hover"
              title="Настройки"
              aria-label="Настройки"
              aria-expanded={settingsOpen}
              onClick={() => {
                if (links.length === 1) openSettings(links[0]);
                else setSettingsOpen((value) => !value);
              }}
            >
              ⚙
            </button>
          ) : null}
          <button
            type="button"
            className="inline-flex size-7 cursor-pointer items-center justify-center rounded-ctl border-0 bg-transparent text-ink hover:bg-hover"
            title="Закрыть"
            aria-label="Закрыть"
            onClick={onClose}
          >
            ×
          </button>
          {settingsOpen && links.length > 1 ? (
            <div className="absolute top-full right-0 z-10 mt-1 min-w-[140px] rounded-card border border-line bg-white p-1 shadow-sm">
              {links.map((link) => (
                <button
                  key={`${link.kind}-${link.tab || link.hash}`}
                  type="button"
                  className="block w-full cursor-pointer rounded-ctl border-0 bg-transparent px-2 py-1 text-left text-cap text-ink hover:bg-hover"
                  onClick={() => openSettings(link)}
                >
                  {settingsLabel(link)}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <p className={`mt-1 mb-0 flex min-w-0 items-baseline justify-between gap-2 text-ui ${turnFailed ? 'text-danger' : 'text-ink'}`}>
        <span className="min-w-0 truncate" title={turnLine}>{turnLine}</span>
        {stepMs ? <span className="shrink-0 text-cap text-muted">{stepMs}</span> : null}
      </p>

      <p className="mt-2 mb-0 text-cap font-semibold text-muted">Откуда</p>
      {neighbors.incoming.map((row) => (
        <NeighborRow
          key={`in-${row.code}`}
          row={row}
          missing={missingCode(row.code)}
          onHover={onHoverPair}
          onLeave={() => onHoverPair?.(null)}
          onSelect={onSelectBlock}
        />
      ))}

      <p className="mt-2 mb-0 text-cap font-semibold text-muted">Куда</p>
      {neighbors.outgoing.map((row) => (
        <NeighborRow
          key={`out-${row.code}`}
          row={row}
          missing={missingCode(row.code)}
          onHover={onHoverPair}
          onLeave={() => onHoverPair?.(null)}
          onSelect={onSelectBlock}
        />
      ))}

      {step ? (
        <div className="mt-2 min-h-0">
          <IoBlock
            title="Пришло"
            value={step.input}
            limit={ioLimit}
            onOpen={() => {
              setJsonTitle('Пришло');
              setJsonValue(step.input);
            }}
          />
          <IoBlock
            title="Ушло"
            value={step.output}
            limit={ioLimit}
            onOpen={() => {
              setJsonTitle('Ушло');
              setJsonValue(step.output);
            }}
          />
        </div>
      ) : null}

      {jsonValue !== null ? (
        <Dialog title={jsonTitle} onClose={() => setJsonValue(null)}>
          <pre className="mt-2 max-h-96 overflow-auto rounded-ctl border border-line bg-cream p-2 font-mono text-cap text-ink">
            {JSON.stringify(jsonValue, null, 2)}
          </pre>
        </Dialog>
      ) : null}
    </div>
  );
}
