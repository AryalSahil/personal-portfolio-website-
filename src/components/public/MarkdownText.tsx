import { Fragment, useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import { sanitizeHref } from '../../shared/validation.ts';
import { SafeImage } from '../ui/SafeImage.tsx';

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="my-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 bg-slate-900/90 text-xs">
        <span className="font-mono text-slate-400">{language || 'code'}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-[13px] leading-relaxed font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

const INLINE_TOKEN_RE =
  /(!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g;

function renderInline(text: string): ReactNode[] {
  const tokens = text.split(INLINE_TOKEN_RE);
  return tokens.map((token, idx) => {
    if (!token) return null;

    // Inline image ![alt](url)
    const imgMatch = token.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      const safeSrc = sanitizeHref(imgMatch[2].trim());
      if (!safeSrc) return null;
      return (
        <span key={idx} className="block my-4">
          <SafeImage
            src={safeSrc}
            alt={imgMatch[1] || 'Article image'}
            containerClassName="w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900"
            className="w-full h-auto object-cover"
          />
        </span>
      );
    }

    // Inline link [label](url)
    const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const safeHref = sanitizeHref(linkMatch[2].trim());
      if (!safeHref) return <Fragment key={idx}>{linkMatch[1]}</Fragment>;
      const isInternal = safeHref.startsWith('/');
      return (
        <a
          key={idx}
          href={safeHref}
          target={isInternal ? undefined : '_blank'}
          rel={isInternal ? undefined : 'noopener noreferrer'}
          className="font-medium text-blue-600 dark:text-blue-400 underline underline-offset-2 decoration-blue-600/40 hover:decoration-blue-600 transition-colors"
        >
          {linkMatch[1]}
        </a>
      );
    }

    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-slate-100">
          {token.slice(2, -2)}
        </strong>
      );
    }

    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      return (
        <em key={idx} className="italic text-slate-800 dark:text-slate-200">
          {token.slice(1, -1)}
        </em>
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

export interface MarkdownHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

function headingSlug(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[*`[\]()]/g, '')
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 64) || 'section'
  );
}

export function extractMarkdownHeadings(content: string): MarkdownHeading[] {
  const headings: MarkdownHeading[] = [];
  const seen = new Map<string, number>();
  let inCode = false;

  for (const rawLine of content.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith('```')) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;

    let level: 2 | 3 | null = null;
    let text = '';
    if (trimmed.startsWith('### ')) {
      level = 3;
      text = trimmed.slice(4).trim();
    } else if (trimmed.startsWith('## ')) {
      level = 2;
      text = trimmed.slice(3).trim();
    } else if (trimmed.startsWith('# ')) {
      level = 2;
      text = trimmed.slice(2).trim();
    }
    if (level && text) {
      const base = headingSlug(text);
      const count = (seen.get(base) || 0) + 1;
      seen.set(base, count);
      headings.push({
        id: count === 1 ? base : `${base}-${count}`,
        text: text.replace(/[*`]/g, ''),
        level,
      });
    }
  }
  return headings;
}

/**
 * Safe rich Markdown renderer using React elements (never dangerouslySetInnerHTML).
 * Supports headings with anchor IDs, fenced code blocks with copy, blockquotes, links, images, lists,
 * bold, italic, inline code, and horizontal rules.
 */
export function MarkdownText({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];
  let ordered = false;
  let quoteLines: string[] = [];
  let inCodeBlock = false;
  let codeLang = '';
  let codeBuffer: string[] = [];
  const headingSeen = new Map<string, number>();

  const nextHeadingId = (rawText: string) => {
    const base = headingSlug(rawText);
    const count = (headingSeen.get(base) || 0) + 1;
    headingSeen.set(base, count);
    return count === 1 ? base : `${base}-${count}`;
  };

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

  const flushQuote = (keyBase: number) => {
    if (quoteLines.length === 0) return;
    blocks.push(
      <blockquote
        key={`bq-${keyBase}`}
        className="border-l-2 border-blue-600 dark:border-blue-400 pl-4 py-1 my-2 italic text-slate-600 dark:text-slate-400 bg-slate-100/60 dark:bg-slate-900/50 rounded-r-lg pr-4"
      >
        <div className="space-y-1.5">
          {quoteLines.map((q, i) => (
            <p key={i} className="text-[15px] leading-relaxed">
              {renderInline(q)}
            </p>
          ))}
        </div>
      </blockquote>,
    );
    quoteLines = [];
  };

  lines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim();

    // Fenced code block toggle
    if (trimmed.startsWith('```')) {
      if (inCodeBlock) {
        blocks.push(<CodeBlock key={`code-${index}`} language={codeLang} code={codeBuffer.join('\n')} />);
        inCodeBlock = false;
        codeLang = '';
        codeBuffer = [];
      } else {
        flushList(index);
        flushQuote(index);
        inCodeBlock = true;
        codeLang = trimmed.slice(3).trim().slice(0, 32);
        codeBuffer = [];
      }
      return;
    }

    if (inCodeBlock) {
      codeBuffer.push(rawLine);
      return;
    }

    if (!trimmed) {
      flushList(index);
      flushQuote(index);
      return;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      flushList(index);
      flushQuote(index);
      blocks.push(<hr key={`hr-${index}`} className="my-6 border-slate-200 dark:border-slate-800" />);
      return;
    }

    // Standalone image line ![alt](url)
    const standaloneImg = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (standaloneImg) {
      flushList(index);
      flushQuote(index);
      const safeSrc = sanitizeHref(standaloneImg[2].trim());
      if (safeSrc) {
        blocks.push(
          <figure key={`img-${index}`} className="my-6 space-y-2">
            <SafeImage
              src={safeSrc}
              alt={standaloneImg[1] || 'Illustration'}
              containerClassName="w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900"
              className="w-full h-auto object-cover"
            />
            {standaloneImg[1] && (
              <figcaption className="text-xs text-center text-slate-500 dark:text-slate-400">
                {standaloneImg[1]}
              </figcaption>
            )}
          </figure>,
        );
      }
      return;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      flushList(index);
      quoteLines.push(trimmed.slice(2));
      return;
    }
    if (quoteLines.length > 0) {
      flushQuote(index);
    }

    if (trimmed.startsWith('### ')) {
      flushList(index);
      const hText = trimmed.slice(4);
      blocks.push(
        <h3 key={`h3-${index}`} id={nextHeadingId(hText)} className="text-lg font-semibold text-slate-900 dark:text-slate-100 pt-4 scroll-mt-24">
          {renderInline(hText)}
        </h3>,
      );
      return;
    }

    if (trimmed.startsWith('## ')) {
      flushList(index);
      const hText = trimmed.slice(3);
      blocks.push(
        <h2 key={`h2-${index}`} id={nextHeadingId(hText)} className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 pt-6 scroll-mt-24">
          {renderInline(hText)}
        </h2>,
      );
      return;
    }

    if (trimmed.startsWith('# ')) {
      flushList(index);
      const hText = trimmed.slice(2);
      blocks.push(
        <h2 key={`h1-${index}`} id={nextHeadingId(hText)} className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 pt-6 scroll-mt-24">
          {renderInline(hText)}
        </h2>,
      );
      return;
    }

    const olMatch = trimmed.match(/^\d+\.\s+(.*)$/);
    if (olMatch) {
      if (!ordered && listItems.length > 0) flushList(index);
      ordered = true;
      listItems.push(olMatch[1]);
      return;
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      if (ordered && listItems.length > 0) flushList(index);
      ordered = false;
      listItems.push(trimmed.slice(2));
      return;
    }

    flushList(index);
    blocks.push(
      <p key={`p-${index}`} className="text-[15.5px] leading-relaxed text-slate-700 dark:text-slate-300">
        {renderInline(trimmed)}
      </p>,
    );
  });

  if (inCodeBlock && codeBuffer.length > 0) {
    blocks.push(<CodeBlock key="code-final" language={codeLang} code={codeBuffer.join('\n')} />);
  }
  flushList(lines.length);
  flushQuote(lines.length);

  return <div className="space-y-4">{blocks}</div>;
}
