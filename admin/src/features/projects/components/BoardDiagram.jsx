import { useMemo } from 'react';
import { PULT_BLOCKS } from '../blocks/index.js';
import { boardPolylineAttr, buildBoardDiagram } from '../blocks/shared/board.js';

function activate(event, onToggle) {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  onToggle();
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

function BoardNode({ node, selected, onToggle }) {
  const title = node.inCode ? node.title : `${node.title} · нет в системе`;
  const code = node.failed ? `${node.code}!` : node.code;
  const stroke = !node.inCode || node.failed ? 1.5 : selected ? 3 : node.onPath ? 2 : 1;
  const strokeClass = node.failed ? 'fill-white stroke-danger' : nodeFillClass(node);

  return (
    <g
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={title}
      className="cursor-pointer outline-none"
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

function BoardLine({ line }) {
  const points = boardPolylineAttr(line.points);
  if (!points) return null;
  const path = line.kind === 'path';
  return (
    <g>
      {line.temporary ? <title>временный путь</title> : null}
      {line.temporary ? (
        <polyline
          points={points}
          fill="none"
          className="stroke-transparent"
          strokeWidth="12"
        />
      ) : null}
      <polyline
        points={points}
        fill="none"
        className={path ? 'stroke-ember' : 'stroke-faint'}
        strokeWidth={path ? 3 : 1}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </g>
  );
}

function LegendSwatch({ kind }) {
  if (kind === 'missing') {
    return <span className="inline-block size-3 rounded-chip border border-danger-bright bg-white" aria-hidden="true" />;
  }
  return (
    <svg className="h-3 w-8 shrink-0" viewBox="0 0 32 12" aria-hidden="true">
      <path
        d="M1 6 H31"
        fill="none"
        className={kind === 'path' ? 'stroke-ember' : 'stroke-faint'}
        strokeWidth={kind === 'path' ? 3 : 1}
      />
    </svg>
  );
}

export function BoardDiagram({ turn, questions, selectedCode, onSelect }) {
  const diagram = useMemo(
    () => buildBoardDiagram({ blocks: PULT_BLOCKS, turn, questions }),
    [turn, questions],
  );

  return (
    <div className="min-w-0">
      <svg
        className="mx-auto block h-auto w-full max-w-[680px]"
        viewBox={`0 0 ${diagram.width} ${diagram.height}`}
        role="group"
        aria-label="Схема блоков"
      >
        {diagram.main.map((line) => (
          <BoardLine key={line.id} line={line} />
        ))}
        {diagram.path.map((line) => (
          <BoardLine key={line.id} line={line} />
        ))}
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
        <text
          x={diagram.clientLabel.x}
          y={diagram.clientLabel.y}
          textAnchor="middle"
          className="fill-muted text-node"
        >
          {diagram.clientLabel.text}
        </text>
        {diagram.nodes.map((node) => (
          <BoardNode
            key={node.code}
            node={node}
            selected={selectedCode === node.code}
            onToggle={() => onSelect?.(node.code)}
          />
        ))}
      </svg>
      <ul className="mx-auto mt-2 mb-0 flex max-w-[680px] list-none flex-nowrap justify-center gap-x-3 p-0 text-node text-muted">
        <li className="flex items-center gap-1 whitespace-nowrap">
          <LegendSwatch kind="path" />
          этот ход
        </li>
        <li className="flex items-center gap-1 whitespace-nowrap">
          <LegendSwatch kind="main" />
          главные связи
        </li>
        <li className="flex items-center gap-1 whitespace-nowrap">
          <LegendSwatch kind="missing" />
          нет в системе
        </li>
      </ul>
    </div>
  );
}
