/**
 * Server-side markdown → HTML rendering using markdown-it.
 *
 * Produces clean HTML from source (like MPE), rather than
 * serializing the live webview DOM.
 */
import MarkdownIt from 'markdown-it';
import taskLists from 'markdown-it-task-lists';

const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: false,
});

md.use(taskLists, { enabled: false, label: true });

// Override fence renderer: mermaid → <pre class="mermaid">, others → standard <pre><code>
const defaultFence = md.renderer.rules.fence!.bind(md.renderer.rules);
md.renderer.rules.fence = (tokens, idx, options, env, self) => {
  const token = tokens[idx];
  const lang = token.info.trim().split(/\s+/)[0];

  if (lang === 'mermaid') {
    const escaped = md.utils.escapeHtml(token.content);
    return `<div class="mermaid-block"><pre class="mermaid">${escaped}</pre></div>\n`;
  }

  return defaultFence(tokens, idx, options, env, self);
};

export function renderMarkdown(source: string): string {
  return md.render(source);
}
