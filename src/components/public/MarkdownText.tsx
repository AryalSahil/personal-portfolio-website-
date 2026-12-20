import { Fragment, type ReactNode } from 'react';

function renderInline(text: string): ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-slate-100">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="font-mono text-[0.875em] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={idx}>{token}</Fragment>;
  });
}

/**
 * Safe structured prose/markdown renderer using React elements (never dangerouslySetInnerHTML).
 */
export function MarkdownText({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];
  let ordered = false;

  const flushList = (keyBase: number) => {
    if (listItems.length === 0) return;
    if (ordered) {
      blocks.push(
        <ol key={`ol-${keyBase}`} className="list-decimal pl-6 space-y-2 text-slate-700 dark:text-slate-300 leading-relaxed">
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ol>,
      );
    } else {
      blocks.push(
        <ul key={`ul-${keyBase}`} className="list-disc pl-6 space-y-2 text-slate-700 dark:text-slate-300 leading-relaxed">
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ul>,
      );
    }
    listItems = [];
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(index);
      return;
    }

    if (line.startsWith('### ')) {
      flushList(index);
      blocks.push(
        <h3 key={`h3-${index}`} className="text-lg font-semibold text-slate-900 dark:text-slate-100 pt-4">
          {line.slice(4)}
        </h3>,
      );
      return;
    }

    if (line.startsWith('## ')) {
      flushList(index);
      blocks.push(
        <h2 key={`h2-${index}`} className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 pt-6">
          {line.slice(3)}
        </h2>,
      );
      return;
    }

    const olMatch = line.match(/^\d+\.\s+(.*)$/);
    if (olMatch) {
      if (!ordered && listItems.length > 0) flushList(index);
      ordered = true;
      listItems.push(olMatch[1]);
      return;
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      if (ordered && listItems.length > 0) flushList(index);
      ordered = false;
      listItems.push(line.slice(2));
      return;
    }

    flushList(index);
    blocks.push(
      <p key={`p-${index}`} className="text-[15.5px] leading-relaxed text-slate-700 dark:text-slate-300">
        {renderInline(line)}
      </p>,
    );
  });

  flushList(lines.length);

  return <div className="space-y-4">{blocks}</div>;
}
