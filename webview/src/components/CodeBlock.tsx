import { useState, useEffect, useCallback, useRef } from 'react';
import type { ExtraProps } from 'react-markdown';

// Lazy shiki highlighter — cache at module level
let highlighterPromise: Promise<Awaited<ReturnType<typeof import('shiki')['createHighlighter']>>> | null = null;

function getTheme(): string {
  const kind = document.body.dataset.vscodeThemeKind;
  if (kind === 'vscode-light') return 'github-light';
  return 'github-dark';
}

async function getHighlighter() {
  if (!highlighterPromise) {
    highlighterPromise = import('shiki').then((shiki) =>
      shiki.createHighlighter({
        themes: ['github-dark', 'github-light'],
        langs: [
          'typescript', 'javascript', 'python', 'rust', 'go', 'json',
          'yaml', 'toml', 'bash', 'shell', 'css', 'html', 'markdown',
          'sql', 'java', 'c', 'cpp', 'csharp', 'ruby', 'php', 'swift',
          'kotlin', 'tsx', 'jsx', 'dockerfile', 'xml',
        ],
      }),
    );
  }
  return highlighterPromise;
}

type CodeBlockProps = React.ClassAttributes<HTMLElement> &
  React.HTMLAttributes<HTMLElement> &
  ExtraProps;

export default function CodeBlock({
  children,
  className,
  node,
  ...props
}: CodeBlockProps) {
  const [html, setHtml] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const codeRef = useRef<string>('');

  // react-markdown renders fenced blocks as <pre><code>. For inline code,
  // the parent is NOT a <pre>. We check the parent node in the AST.
  const parentIsPreTag =
    node?.type === 'element' &&
    node?.position &&
    // Walk up: in the hast tree react-markdown gives us, inline code has
    // no wrapping <pre>. The `node` is the <code> element itself.
    // For fenced blocks, react-markdown wraps in <pre><code>, so the code
    // component receives `node` where the grandparent is <pre>.
    // The simplest reliable check: className starts with "language-" which
    // react-markdown only sets for fenced code blocks.
    !!className;

  const isInline = !parentIsPreTag;
  const lang = className?.replace('language-', '') ?? '';
  const code = String(children).replace(/\n$/, '');
  codeRef.current = code;

  const isMermaidBlock = lang === 'mermaid';

  useEffect(() => {
    if (isInline || isMermaidBlock) return;
    // No language specified — skip highlighting, render plain
    if (!lang) return;

    let cancelled = false;
    getHighlighter().then((hl) => {
      if (cancelled) return;
      try {
        const theme = getTheme();
        const loadedLangs = hl.getLoadedLanguages();
        const langToUse = loadedLangs.includes(lang) ? lang : 'text';
        const result = hl.codeToHtml(code, { lang: langToUse, theme });
        setHtml(result);
      } catch {
        // fallback to plain code
      }
    });

    return () => {
      cancelled = true;
    };
  }, [code, lang, isInline, isMermaidBlock]);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(codeRef.current).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }, []);

  // Inline code
  if (isInline) {
    return (
      <code className={className} {...props}>
        {children}
      </code>
    );
  }

  // Mermaid — render via lazy-loaded MermaidBlock
  if (isMermaidBlock) {
    return <MermaidBlockLazy code={code} />;
  }

  // Fenced code block with shiki highlighting
  return (
    <div className="code-block-wrapper">
      {lang && <span className="code-block-lang">{lang}</span>}
      <button className="code-block-copy" onClick={handleCopy}>
        {copied ? 'Copied' : 'Copy'}
      </button>
      {html ? (
        <div dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <pre>
          <code className={className} {...props}>
            {children}
          </code>
        </pre>
      )}
    </div>
  );
}

// Lazy mermaid loader
function MermaidBlockLazy({ code }: { code: string }) {
  const [MermaidBlock, setMermaidBlock] = useState<React.ComponentType<{
    code: string;
  }> | null>(null);

  useEffect(() => {
    import('./MermaidBlock').then((mod) => {
      setMermaidBlock(() => mod.default);
    });
  }, []);

  if (!MermaidBlock) {
    return (
      <div className="code-block-wrapper">
        <pre>
          <code className="language-mermaid">{code}</code>
        </pre>
      </div>
    );
  }

  return <MermaidBlock code={code} />;
}
