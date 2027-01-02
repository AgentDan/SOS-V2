import { useMemo } from 'react';
import { HUB_BLOCKS } from '../blocks/index.js';
import {
  arrowHead,
  BOARD_ARROW,
  buildBoardDiagram,
  lineDrawOrder,
  roundedPolylinePath,
  shortenPolylineEnd,
} from '../blocks/shared/board.js';

function activate(event, onToggle) {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  onToggle();
}

function nodeFillClass(node) {
  if (!node.inCode) return 'fill-white stroke-danger-bright';
  if (node.onPath) return 'fill-orange-soft stroke-ember';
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

function BoardNode({ node, selected, dim, onToggle }) {
  const title = node.inCode ? node.title : `${node.title} · нет в системе`;
  const code = node.failed ? `${node.code}!` : node.code;
  const stroke = selected ? 3 : (!node.inCode || node.failed || node.onPath) ? 1.5 : 1;
  const strokeClass = selected
    ? `${node.onPath ? 'fill-orange-soft' : 'fill-white'} stroke-ink`
    : node.failed
      ? 'fill-white stroke-danger'
      : nodeFillClass(node);

  return (
    <g
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={title}
      className="hub-fade cursor-pointer outline-none"
      opacity={dim ? 0.25 : 1}
      onClick={onToggle}
      onKeyDown={(event) => activate(event, onToggle)}
    >
      <title>{title}</title>
      <rect
        x={node.x}
        y={node.y}
        width={node.w}
        height={node.h}
        rx="8"
        className={strokeClass}
        strokeWidth={stroke}
      />
      <text
        x={node.x + node.w / 2}
        y={node.y + 20}
        textAnchor="middle"
        className={`${node.failed ? 'fill-danger' : nodeTextClass(node)} font-mono text-code font-semibold`}
      >
        {code}
      </text>
      <text
        x={node.x + node.w / 2}
        y={node.y + 36}
        textAnchor="middle"
        className={`${node.failed ? 'fill-danger' : nodeCaptionClass(node)} text-node`}
      >
        {node.caption}
      </text>
    </g>
  );
}

const LINE_CLASS = {
  path: 'stroke-ember',
  ready: 'stroke-faint',
  pending: 'stroke-faint',
};

const TIP_CLASS = {
  path: 'fill-ember',
  ready: 'fill-faint',
  pending: 'fill-faint',
};

const LINE_WIDTH = {
  path: 3,
  ready: 1,
  pending: 1,
};

function BoardLine({ line, dim }) {
  const drawn = line.arrow ? shortenPolylineEnd(line.points, BOARD_ARROW) : line.points;
  const d = roundedPolylinePath(drawn);
  if (!d) return null;
  const dashed = line.kind === 'pending';
  const head = line.arrow ? arrowHead(line.points) : null;
  return (
    <g className="hub-fade" opacity={dim ? 0.3 : 1}>
      {line.temporary ? <title>временный путь</title> : null}
      <path
        d={d}
        fill="none"
        className={LINE_CLASS[line.kind] || LINE_CLASS.pending}
        strokeWidth={LINE_WIDTH[line.kind] || 1}
        strokeDasharray={dashed ? '5 4' : undefined}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {head ? (
        <polygon
          points={head.points.map((item) => `${item.x},${item.y}`).join(' ')}
          className={TIP_CLASS[line.kind] || TIP_CLASS.pending}
        />
      ) : null}
    </g>
  );
}

function LegendSwatch({ kind }) {
  const dashed = kind === 'pending';
  return (
    <svg className="h-3 w-8 shrink-0" viewBox="0 0 32 12" aria-hidden="true">
      <path
        d={kind === 'path' ? 'M1 6 H23' : 'M1 6 H31'}
        fill="none"
        className={LINE_CLASS[kind] || LINE_CLASS.ready}
        strokeWidth={kind === 'path' ? 3 : 1}
        strokeDasharray={dashed ? '4 3' : undefined}
      />
      {kind === 'path' ? <polygon points="23,2 31,6 23,10" className="fill-ember" /> : null}
    </svg>
  );
}

export function BoardDiagram({
  turn,
  questions,
  selectedCode,
  hoverPair,
  onSelect,
}) {
  const diagram = useMemo(
    () => buildBoardDiagram({ blocks: HUB_BLOCKS, turn, questions, focusCode: selectedCode }),
    [turn, questions, selectedCode],
  );
  const lines = [...diagram.lines].sort((left, right) => (
    lineDrawOrder(left.kind) - lineDrawOrder(right.kind)
  ));
  const hoverKey = hoverPair ? `${hoverPair.from}>${hoverPair.to}` : '';

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex min-h-0 min-w-0 flex-1 items-center justify-center">
        <svg
          className="block h-full max-h-full w-full max-w-[960px]"
          viewBox={`${diagram.viewX} ${diagram.viewY} ${diagram.width} ${diagram.height}`}
          preserveAspectRatio="xMidYMid meet"
          role="group"
          aria-label="Схема блоков"
        >
          {lines.map((line) => {
            const key = `${line.from}>${line.to}`;
            const dim = Boolean(hoverKey) && hoverKey !== key;
            return <BoardLine key={line.id} line={line} dim={dim} />;
          })}
          {diagram.labels.map((label) => (
            <text
              key={label.text}
              x={label.x}
              y={label.y}
              className="fill-muted text-node"
              dominantBaseline="middle"
            >
              {label.text}
            </text>
          ))}
          <g className="hub-fade" opacity={diagram.client.dim ? 0.25 : 1}>
            <ellipse
              cx={diagram.client.cx}
              cy={diagram.client.cy}
              rx={diagram.client.w / 2}
              ry={diagram.client.h / 2}
              className="fill-white stroke-muted"
              strokeWidth="1"
            />
            <text
              x={diagram.client.cx}
              y={diagram.client.cy}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-muted text-node"
            >
              экран клиента
            </text>
          </g>
          {diagram.nodes.map((node) => (
            <BoardNode
              key={node.code}
              node={node}
              selected={selectedCode === node.code}
              dim={node.dim}
              onToggle={() => onSelect?.(node.code)}
            />
          ))}
        </svg>
      </div>
      <ul className="mx-auto mt-0 mb-0 flex h-[18px] max-w-[960px] list-none flex-nowrap items-center justify-center gap-x-3 p-0 text-node text-muted">
        <li className="flex items-center gap-1 whitespace-nowrap">
          <LegendSwatch kind="path" />
          этот ход
        </li>
        <li className="flex items-center gap-1 whitespace-nowrap">
          <LegendSwatch kind="ready" />
          работает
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
    </div>
  );
}
