import { useEffect, useMemo, useState } from 'react';
import { formatTurnMs, isCutField } from '../model/turns.js';
import { blockStepInTurn } from '../model/pult.js';
import { PULT_BLOCKS, stepPhrase } from '../blocks/index.js';
import { buildBlockDiagram } from '../blocks/shared/diagram.js';

const ARROW_CLASS = {
  path: 'stroke-ember',
  ready: 'stroke-faint',
  pending: 'stroke-faint',
  missing: 'stroke-danger-bright',
};

const TIP_CLASS = {
  path: 'fill-ember',
  ready: 'fill-faint',
  pending: 'fill-faint',
  missing: 'fill-danger-bright',
};

const ARROW_WIDTH = {
  path: 3,
  ready: 1,
  pending: 1,
  missing: 1,
};

const DRAW_ORDER = { ready: 0, pending: 0, missing: 1, path: 2 };

function settingsButtonLabel(link) {
  if (link.kind === 'tab' && link.tab === 'dialogue') return '⚙ Dialogue';
  if (link.kind === 'tab' && link.tab === 'catalog') return '⚙ Catalog';
  if (link.kind === 'tab' && link.tab === 'placement') return '⚙ Placement';
  if (link.kind === 'section') return '⚙ AI';
  return `⚙ ${link.label}`;
}

function FieldBlock({ title, value }) {
  if (isCutField(value)) {
    return (
      <div>
        <p className="m-0 text-cap font-semibold text-muted">{title}</p>
        <p className="mt-1 text-ui text-muted">Cut: too large</p>
        {typeof value.preview === 'string' ? (
          <pre className="mt-1 max-h-48 overflow-auto rounded-ctl border border-line bg-cream p-2 font-mono text-cap text-ink">{value.preview}</pre>
        ) : null}
      </div>
    );
  }

  return (
    <div>
      <p className="m-0 text-cap font-semibold text-muted">{title}</p>
      <pre className="mt-1 max-h-48 overflow-auto rounded-ctl border border-line bg-cream p-2 font-mono text-cap text-ink">
        {JSON.stringify(value, null, 2)}
      </pre>
    </div>
  );
}

function nodeFillClass(node) {
  if (!node.inCode) return 'fill-white stroke-danger-bright';
  if (node.onPath) return 'fill-sand stroke-ember';
  return 'fill-white stroke-muted';
}

function nodeTextClass(node) {
  if (!node.inCode) return 'fill-danger-bright';
  return 'fill-ink';
}

function nodeCaptionClass(node) {
  if (!node.inCode) return 'fill-danger-bright';
  if (node.onPath) return 'fill-ink';
  return 'fill-muted';
}

function activate(event, onToggle) {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  onToggle();
}

function arrowPath(arrow) {
  const midX = (arrow.x1 + arrow.x2) / 2;
  return `M ${arrow.x1} ${arrow.y1} C ${midX} ${arrow.y1}, ${midX} ${arrow.y2}, ${arrow.x2} ${arrow.y2}`;
}

function tipPoints(tipX, tipY) {
  return `${tipX - 10},${tipY - 5} ${tipX},${tipY} ${tipX - 10},${tipY + 5}`;
}

function DiagramNode({ node, pressed, onToggle }) {
  const clickable = node.clickable;
  const title = [node.code, node.tooltip].filter(Boolean).join(' · ');
  const lines = Array.isArray(node.captionLines) ? node.captionLines : [];
  const blockH = 16 + lines.length * 14;
  const startY = node.y + (node.h - blockH) / 2 + 13;

  return (
    <g
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      aria-pressed={clickable ? pressed : undefined}
      aria-label={clickable ? title : undefined}
      className={clickable ? 'cursor-pointer outline-none' : undefined}
      onClick={clickable ? onToggle : undefined}
      onKeyDown={clickable ? (event) => activate(event, onToggle) : undefined}
    >
      <title>{title}</title>
      <rect
        x={node.x}
        y={node.y}
        width={node.w}
        height={node.h}
        rx="8"
        className={nodeFillClass(node)}
        strokeWidth={!node.inCode ? 1.5 : node.onPath ? 2 : 1}
      />
      <text
        x={node.x + node.w / 2}
        y={startY}
        textAnchor="middle"
        className={`${nodeTextClass(node)} font-mono text-code font-semibold`}
      >
        {node.code}
      </text>
      {lines.map((line, index) => (
        <text
          key={`${node.id}-line-${index}`}
          x={node.x + node.w / 2}
          y={startY + 16 + index * 14}
          textAnchor="middle"
          className={`${nodeCaptionClass(node)} text-node`}
        >
          {line}
        </text>
      ))}
    </g>
  );
}

function DiagramArrow({ arrow, pressed, onToggle, showTip }) {
  const dashed = arrow.kind === 'pending' || arrow.kind === 'missing';
  const path = arrowPath(arrow);
  const faded = arrow.kind === 'missing';

  return (
    <g
      role={arrow.clickable ? 'button' : undefined}
      tabIndex={arrow.clickable ? 0 : undefined}
      aria-pressed={arrow.clickable ? pressed : undefined}
      aria-label={arrow.clickable ? (arrow.io === 'in' ? 'Что пришло' : 'Что ушло') : undefined}
      className={`${arrow.clickable ? 'cursor-pointer outline-none' : ''} ${faded ? 'opacity-60' : ''}`}
      onClick={arrow.clickable ? onToggle : undefined}
      onKeyDown={arrow.clickable ? (event) => activate(event, onToggle) : undefined}
    >
      {arrow.clickable ? (
        <path d={path} fill="none" className="stroke-transparent" strokeWidth="12" />
      ) : null}
      <path
        d={path}
        fill="none"
        className={ARROW_CLASS[arrow.kind] || ARROW_CLASS.pending}
        strokeWidth={ARROW_WIDTH[arrow.kind] || 1}
        strokeDasharray={dashed ? '5 4' : undefined}
      />
      {showTip ? (
        <polygon
          points={tipPoints(arrow.tipX, arrow.tipY)}
          className={TIP_CLASS[arrow.kind] || TIP_CLASS.pending}
        />
      ) : null}
    </g>
  );
}

function LegendSwatch({ kind }) {
  const dashed = kind === 'pending' || kind === 'missing';
  return (
    <svg className="h-3 w-8 shrink-0" viewBox="0 0 32 12" aria-hidden="true">
      <path
        d="M1 6 H24"
        fill="none"
        className={`${ARROW_CLASS[kind]} ${kind === 'missing' ? 'opacity-60' : ''}`}
        strokeWidth={kind === 'path' ? 3 : 1}
        strokeDasharray={dashed ? '4 3' : undefined}
      />
      <polygon points="24,2 32,6 24,10" className={TIP_CLASS[kind]} />
    </svg>
  );
}

export function BlockDiagram({ block, turn, questions, onOpenTab }) {
  const diagram = useMemo(
    () => buildBlockDiagram({ block, blocks: PULT_BLOCKS, turn, questions }),
    [block, turn, questions],
  );
  const step = blockStepInTurn(turn, block.code);
  const phrase = step ? stepPhrase(step, { questions, turn }) : null;
  const [ioSide, setIoSide] = useState(null);

  useEffect(() => {
    setIoSide(null);
  }, [block.code, turn?.id]);

  function openSettings(link) {
    if (link.kind === 'tab') onOpenTab?.(link.tab);
    if (link.kind === 'section' && link.hash) location.hash = link.hash;
  }

  function toggleIo(side) {
    setIoSide((current) => (current === side ? null : side));
  }

  let turnLine = 'нет хода';
  let turnFailed = false;
  if (turn && !step) turnLine = 'в этом ходе не участвовал';
  if (turn && step && phrase) {
    turnLine = `В этом ходе: ${phrase.text}`;
    turnFailed = phrase.failed;
  }
  const stepMs = turn && step ? formatTurnMs(step.ms) : '';

  const arrows = [...diagram.arrows].sort((left, right) => (
    (DRAW_ORDER[left.kind] ?? 0) - (DRAW_ORDER[right.kind] ?? 0)
  ));

  return (
    <div className="min-w-0">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
        <h2 className="m-0 min-w-0 font-display text-base font-semibold" title={block.description}>
          {`${block.code} · ${block.title}`}
        </h2>
        {block.settingsLinks.length ? (
          <p className="m-0 flex flex-wrap justify-end gap-1">
            {block.settingsLinks.map((link) => (
              <button
                key={`${link.kind}-${link.tab || link.hash}`}
                type="button"
                className="cursor-pointer rounded-ctl border border-line bg-white px-1.5 py-0.5 text-cap text-ink hover:bg-hover"
                onClick={() => openSettings(link)}
              >
                {settingsButtonLabel(link)}
              </button>
            ))}
          </p>
        ) : null}
      </div>

      <p className={`mt-2 mb-0 flex flex-wrap items-baseline justify-between gap-2 text-ui ${turnFailed ? 'text-danger' : 'text-ink'}`}>
        <span>{turnLine}</span>
        {stepMs ? <span className="text-cap text-muted">{stepMs}</span> : null}
      </p>

      <div className="mt-3 min-w-0 overflow-x-hidden">
        <svg
          className="mx-auto block h-auto w-full max-w-[680px]"
          viewBox={`0 0 ${diagram.width} ${diagram.height}`}
          role="group"
          aria-label={`Связи блока ${block.code}`}
        >
          {arrows.map((arrow) => (
            <DiagramArrow
              key={arrow.id}
              arrow={arrow}
              pressed={ioSide === arrow.io}
              showTip={arrow.side === 'out'}
              onToggle={() => toggleIo(arrow.io)}
            />
          ))}
          {diagram.left.length ? (
            <polygon
              points={tipPoints(diagram.incomingTip.x, diagram.incomingTip.y)}
              className={TIP_CLASS[diagram.incomingTip.kind] || TIP_CLASS.ready}
            />
          ) : null}
          {diagram.left.map((node) => (
            <DiagramNode
              key={node.id}
              node={node}
              pressed={ioSide === node.io}
              onToggle={() => toggleIo(node.io)}
            />
          ))}
          {diagram.right.map((node) => (
            <DiagramNode
              key={node.id}
              node={node}
              pressed={ioSide === node.io}
              onToggle={() => toggleIo(node.io)}
            />
          ))}
          <DiagramNode node={diagram.center} />
        </svg>
      </div>

      <ul className="mx-auto mt-2 mb-0 flex max-w-[680px] list-none flex-nowrap justify-center gap-x-3 p-0 text-node text-muted">
        <li className="flex items-center gap-1 whitespace-nowrap">
          <LegendSwatch kind="path" />
          этот ход
        </li>
        <li className="flex items-center gap-1 whitespace-nowrap">
          <LegendSwatch kind="ready" />
          может быть
        </li>
        <li className="flex items-center gap-1 whitespace-nowrap">
          <LegendSwatch kind="pending" />
          ещё не сделано
        </li>
        <li className="flex items-center gap-1 whitespace-nowrap">
          <span className="inline-block size-3 rounded-chip border border-danger-bright bg-white" aria-hidden="true" />
          нет в системе
        </li>
      </ul>

      {ioSide && step ? (
        <div className="mt-3">
          {step.file ? <p className="m-0 font-mono text-cap text-muted">{step.file}</p> : null}
          <div className="mt-2">
            <FieldBlock
              title={ioSide === 'in' ? 'Что пришло' : 'Что ушло'}
              value={ioSide === 'in' ? step.input : step.output}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
