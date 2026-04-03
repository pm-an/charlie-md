import { useState, useEffect, useRef, useCallback, useLayoutEffect } from 'react';
import type { ExtensionMessage, PreviewSettings } from './types';
import { postMessage } from './vscode';
import MarkdownRenderer from './components/MarkdownRenderer';
import FrontmatterBanner from './components/FrontmatterBanner';
import Toolbar from './components/Toolbar';

interface AppState {
  content: string;
  frontmatter: Record<string, unknown>;
  imageUriMap: Record<string, string>;
  settings: PreviewSettings;
  ready: boolean;
}

const defaultSettings: PreviewSettings = {
  fontSize: 14,
  lineHeight: 1.7,
  maxWidth: 0,
  showFrontmatter: true,
  showTableOfContents: false,
};

// --- Inline editing helpers ---

/** Greedy-match visible text chars onto markdown chars, returning a position map. */
function mapVisibleToMarkdown(markdown: string, visible: string): number[] {
  const map: number[] = [];
  let vi = 0;
  for (let mi = 0; mi < markdown.length && vi < visible.length; mi++) {
    const mc = markdown[mi];
    const vc = visible[vi];
    if (mc === vc || (mc === '\n' && vc === ' ')) {
      map.push(mi);
      vi++;
    }
  }
  return map;
}

/** Apply a visible-text diff to the raw markdown source using position mapping. */
function applyVisibleEdit(
  rawMarkdown: string,
  oldVisible: string,
  newVisible: string,
): string | null {
  // Find first differing char
  let start = 0;
  while (start < oldVisible.length && start < newVisible.length && oldVisible[start] === newVisible[start]) start++;

  // Find last differing char (from the end)
  let oldEnd = oldVisible.length;
  let newEnd = newVisible.length;
  while (oldEnd > start && newEnd > start && oldVisible[oldEnd - 1] === newVisible[newEnd - 1]) {
    oldEnd--;
    newEnd--;
  }

  if (start === oldEnd && start === newEnd) return null; // no change

  const added = newVisible.substring(start, newEnd);
  const posMap = mapVisibleToMarkdown(rawMarkdown, oldVisible);

  // Map visible positions to markdown positions
  let mdStart: number;
  let mdEnd: number;

  if (start < posMap.length) {
    mdStart = posMap[start];
  } else {
    // Appending at the end
    mdStart = posMap.length > 0 ? posMap[posMap.length - 1] + 1 : rawMarkdown.length;
  }

  if (oldEnd > start) {
    mdEnd = oldEnd - 1 < posMap.length ? posMap[oldEnd - 1] + 1 : rawMarkdown.length;
  } else {
    mdEnd = mdStart; // pure insertion
  }

  return rawMarkdown.substring(0, mdStart) + added + rawMarkdown.substring(mdEnd);
}

// --- App ---

export default function App() {
  const [state, setState] = useState<AppState>({
    content: '',
    frontmatter: {},
    imageUriMap: {},
    settings: defaultSettings,
    ready: false,
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollPosRef = useRef(0);
  const needsScrollRestore = useRef(false);
  const contentRef = useRef('');

  // Inline editing — all refs to avoid re-renders
  const isEditing = useRef(false);
  const editState = useRef<{
    element: HTMLElement;
    startLine: number;
    endLine: number;
    originalText: string;
    originalMarkdown: string;
  } | null>(null);

  // Keep contentRef in sync
  useEffect(() => {
    contentRef.current = state.content;
  }, [state.content]);

  useLayoutEffect(() => {
    if (needsScrollRestore.current && scrollRef.current) {
      scrollRef.current.scrollTop = scrollPosRef.current;
      needsScrollRestore.current = false;
    }
  }, [state.content]);

  const handleOpenInBrowser = useCallback(() => {
    postMessage({ type: 'openInBrowser' });
  }, []);

  // Stop editing and optionally save
  const stopEditing = useCallback((save: boolean) => {
    const es = editState.current;
    if (!es) return;

    if (save) {
      const newText = es.element.innerText;
      if (newText !== es.originalText) {
        const newMarkdown = applyVisibleEdit(es.originalMarkdown, es.originalText, newText);
        if (newMarkdown !== null) {
          postMessage({
            type: 'editContent',
            startLine: es.startLine,
            endLine: es.endLine,
            newText: newMarkdown,
          });
        }
      }
    } else {
      // Cancel — restore original text
      es.element.innerText = es.originalText;
    }

    es.element.contentEditable = 'false';
    es.element.classList.remove('inline-editing');
    editState.current = null;
    isEditing.current = false;
  }, []);

  // Message listener
  useEffect(() => {
    const handleMessage = (event: MessageEvent<ExtensionMessage>) => {
      const msg = event.data;
      switch (msg.type) {
        case 'init':
          setState({
            content: msg.content,
            frontmatter: msg.frontmatter,
            imageUriMap: msg.imageUriMap,
            settings: msg.settings,
            ready: true,
          });
          break;
        case 'contentUpdate':
          // Suppress re-render while user is editing — their DOM edits would be lost
          if (isEditing.current) break;
          if (scrollRef.current) {
            scrollPosRef.current = scrollRef.current.scrollTop;
            needsScrollRestore.current = true;
          }
          setState((prev) => ({
            ...prev,
            content: msg.content,
            frontmatter: msg.frontmatter,
            imageUriMap: msg.imageUriMap,
          }));
          break;
        case 'settingsUpdate':
          setState((prev) => ({ ...prev, settings: msg.settings }));
          break;
        case 'themeChanged':
          break;
      }
    };

    window.addEventListener('message', handleMessage);
    postMessage({ type: 'ready' });

    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleLinkClick = useCallback((href: string) => {
    postMessage({ type: 'openLink', href });
  }, []);

  const handleBlockClick = useCallback((e: React.MouseEvent) => {
    if (isEditing.current) return;
    const target = e.target as HTMLElement;
    // Don't activate on interactive elements
    if (target.closest('a, button, input, textarea, .code-block-copy, .mermaid-ctrl-btn, .mermaid-ctrl-label')) return;

    const editable = target.closest('[data-source-start]') as HTMLElement | null;
    if (!editable) return;
    // Skip code blocks — contenteditable is bad for code
    if (editable.tagName === 'PRE' || editable.closest('pre')) return;

    const startLine = parseInt(editable.dataset.sourceStart!, 10);
    const endLine = parseInt(editable.dataset.sourceEnd!, 10);
    if (isNaN(startLine) || isNaN(endLine)) return;

    const originalText = editable.innerText;
    const content = contentRef.current;
    const originalMarkdown = content.split('\n').slice(startLine - 1, endLine).join('\n');

    // Activate contenteditable
    editable.contentEditable = 'true';
    editable.classList.add('inline-editing');
    editable.focus();

    isEditing.current = true;
    editState.current = { element: editable, startLine, endLine, originalText, originalMarkdown };

    const onBlur = () => {
      cleanup();
      stopEditing(true); // save on blur
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        cleanup();
        stopEditing(false); // cancel on Escape
      }
    };

    const cleanup = () => {
      editable.removeEventListener('blur', onBlur);
      editable.removeEventListener('keydown', onKeyDown);
    };

    editable.addEventListener('blur', onBlur);
    editable.addEventListener('keydown', onKeyDown);
  }, [stopEditing]);

  if (!state.ready) {
    return null;
  }

  if (!state.content.trim()) {
    return (
      <div className="flex items-center justify-center h-full">
        <p
          className="italic"
          style={{ color: 'var(--vscode-descriptionForeground)' }}
        >
          Empty document
        </p>
      </div>
    );
  }

  const { settings } = state;
  const maxWidth = settings.maxWidth > 0 ? `${settings.maxWidth}px` : '100%';

  return (
    <div ref={scrollRef} className="h-full overflow-y-auto relative">
      <Toolbar onOpenInBrowser={handleOpenInBrowser} />
      <div
        className="mx-auto px-4 py-6"
        style={{
          maxWidth,
          fontSize: `${settings.fontSize}px`,
          lineHeight: settings.lineHeight,
        }}
        onClick={handleBlockClick}
      >
        {settings.showFrontmatter &&
          Object.keys(state.frontmatter).length > 0 && (
            <FrontmatterBanner frontmatter={state.frontmatter} />
          )}
        <MarkdownRenderer
          content={state.content}
          imageUriMap={state.imageUriMap}
          onLinkClick={handleLinkClick}
        />
      </div>
    </div>
  );
}
