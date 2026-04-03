/**
 * HTML export template — builds a self-contained HTML document
 * with embedded CSS, CDN scripts for highlight.js / mermaid / KaTeX,
 * a print control bar (page format, scale, margins), and print styles.
 */
import * as path from 'path';
import type * as vscode from 'vscode';

interface ExportOptions {
  title: string;
  bodyHtml: string;
  documentUri: vscode.Uri;
  frontmatter?: Record<string, unknown>;
  showFrontmatter?: boolean;
}

export function buildExportDocument(options: ExportOptions): string {
  const { title, bodyHtml, documentUri, frontmatter, showFrontmatter } = options;
  const escapedTitle = escapeHtml(title);
  const docDir = path.dirname(documentUri.fsPath);

  // Resolve relative image paths to file:// URIs
  const html = resolveImagePaths(bodyHtml, docDir);

  // Render frontmatter banner if needed
  const frontmatterHtml =
    showFrontmatter && frontmatter && Object.keys(frontmatter).length > 0
      ? renderFrontmatterBanner(frontmatter)
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapedTitle}</title>

  <!-- highlight.js (code syntax highlighting) -->
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/highlight.js@11/styles/github.min.css">
  <script src="https://cdn.jsdelivr.net/npm/highlight.js@11/highlight.min.js"></script>

  <!-- KaTeX (math rendering) -->
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16/dist/katex.min.css">
  <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16/dist/katex.min.js"></script>
  <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16/dist/contrib/auto-render.min.js"></script>

  <style>
${EXPORT_CSS}
  </style>
</head>
<body>

  <!-- Print control bar — hidden during print -->
  <div id="print-bar" class="print-bar">
    <div class="print-bar-inner">
      <div class="print-bar-group">
        <label for="page-format">Format</label>
        <select id="page-format">
          <option value="A0">A0</option>
          <option value="A1">A1</option>
          <option value="A2">A2</option>
          <option value="A3">A3</option>
          <option value="A4" selected>A4</option>
        </select>
      </div>

      <div class="print-bar-group">
        <label for="page-orientation">Orientation</label>
        <select id="page-orientation">
          <option value="portrait" selected>Portrait</option>
          <option value="landscape">Landscape</option>
        </select>
      </div>

      <div class="print-bar-group">
        <label for="page-margin">Margins</label>
        <select id="page-margin">
          <option value="normal" selected>Normal</option>
          <option value="narrow">Narrow</option>
          <option value="wide">Wide</option>
          <option value="none">None</option>
        </select>
      </div>

      <div class="print-bar-group">
        <label for="text-scale">Scale</label>
        <div class="scale-control">
          <button id="scale-down" class="scale-btn" title="Decrease">-</button>
          <span id="scale-value">100%</span>
          <button id="scale-up" class="scale-btn" title="Increase">+</button>
        </div>
      </div>

      <button id="print-btn" class="print-btn" title="Print (Cmd+P)">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="6 9 6 2 18 2 18 9"></polyline>
          <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
          <rect x="6" y="14" width="12" height="8"></rect>
        </svg>
        Print
      </button>
    </div>
  </div>

  <article id="content">
    ${frontmatterHtml}
    ${html}
  </article>

  <!-- Mermaid (diagram rendering) -->
  <script type="module">
    import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs';
    mermaid.initialize({
      startOnLoad: true,
      securityLevel: 'loose',
      theme: 'base',
      /* Let diagrams render at natural size — not squeezed into container */
      flowchart: { useMaxWidth: false },
      sequence: { useMaxWidth: false },
      gantt: { useMaxWidth: false },
      class: { useMaxWidth: false },
      state: { useMaxWidth: false },
      er: { useMaxWidth: false },
      pie: { useMaxWidth: false },
      journey: { useMaxWidth: false },
      themeVariables: {
        /* Charlie MD palette — warm greys + orange accent */
        primaryColor: '#FFF0E9',
        primaryBorderColor: '#DC6C40',
        primaryTextColor: '#2D2D2D',

        secondaryColor: '#F5F5F5',
        secondaryBorderColor: '#D0D0D0',
        secondaryTextColor: '#2D2D2D',

        tertiaryColor: '#EAF0F6',
        tertiaryBorderColor: '#B8C9D9',
        tertiaryTextColor: '#2D2D2D',

        /* Edges & labels */
        lineColor: '#888888',
        textColor: '#2D2D2D',
        edgeLabelBackground: '#FFFFFF',

        /* Nodes */
        fontSize: '14px',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif',
        nodeRadius: 8,
        nodeBorder: '1.5px',

        /* Subgraphs / clusters */
        clusterBkg: '#FAFAFA',
        clusterBorder: '#E0E0E0',

        /* Sequence diagrams */
        actorBkg: '#FFF0E9',
        actorBorder: '#DC6C40',
        actorTextColor: '#2D2D2D',
        activationBorderColor: '#DC6C40',
        activationBkgColor: '#FFF6F2',
        signalColor: '#555555',
        signalTextColor: '#2D2D2D',
        noteBkgColor: '#FFF8E1',
        noteBorderColor: '#E0C97F',
        noteTextColor: '#5D4E37',

        /* Pie chart */
        pie1: '#DC6C40',
        pie2: '#5B8DBE',
        pie3: '#6BAB73',
        pie4: '#E8A848',
        pie5: '#9B7EB8',
        pie6: '#E88B8B',
        pie7: '#66B5B5',
        pieOuterStrokeColor: '#FFFFFF',
        pieStrokeWidth: '2px',

        /* Gantt chart */
        taskBkgColor: '#DC6C40',
        taskBorderColor: '#B85630',
        taskTextColor: '#FFFFFF',
        taskTextLightColor: '#FFFFFF',
        doneTaskBkgColor: '#6BAB73',
        doneTaskBorderColor: '#4F8A58',
        activeTaskBkgColor: '#5B8DBE',
        activeTaskBorderColor: '#3E6D99',
        critBkgColor: '#E88B8B',
        critBorderColor: '#CC5C5C',
        gridColor: '#E5E5E5',
        todayLineColor: '#DC6C40',

        /* State diagram */
        labelColor: '#2D2D2D',
        altBackground: '#F8F8F8',

        /* Class diagram */
        classText: '#2D2D2D',

        /* Relationship colors for ER diagrams */
        relationColor: '#888888',
      },
    });
  </script>

  <script>
    // highlight.js — highlight all code blocks on load
    hljs.highlightAll();

    // KaTeX — render math delimiters after page loads
    document.addEventListener('DOMContentLoaded', function() {
      if (typeof renderMathInElement === 'function') {
        renderMathInElement(document.body, {
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '$', right: '$', display: false },
          ],
          throwOnError: false,
        });
      }
    });
  </script>

  <script>
    // ---- Print control bar logic ----
    (function() {
      var style = document.getElementById('dynamic-print-style');
      if (!style) {
        style = document.createElement('style');
        style.id = 'dynamic-print-style';
        document.head.appendChild(style);
      }

      var scale = 100;
      var format = 'A4';
      var orientation = 'portrait';
      var margin = 'normal';
      var baseFontSizePt = 11; // matches @media print html font-size

      var marginMap = { normal: '2cm', narrow: '1cm', wide: '3cm', none: '0' };

      function applySettings() {
        // Scale = change font-size on root which reflows all em/rem-based layout
        var scaledPt = (baseFontSizePt * scale / 100);
        document.documentElement.style.setProperty('--print-font-size', scaledPt + 'pt');

        // Also show a visual preview of the scale in the browser
        var article = document.getElementById('content');
        if (article) {
          article.style.fontSize = (14 * scale / 100) + 'px';
        }

        document.getElementById('scale-value').textContent = scale + '%';

        // Rebuild @page + print font-size rule
        var size = format;
        if (orientation === 'landscape') size += ' landscape';
        var m = marginMap[margin] || '2cm';
        style.textContent =
          '@media print { @page { size: ' + size + '; margin: ' + m + '; } ' +
          'html { font-size: ' + scaledPt + 'pt !important; } }';
      }

      document.getElementById('page-format').addEventListener('change', function(e) {
        format = e.target.value;
        applySettings();
      });

      document.getElementById('page-orientation').addEventListener('change', function(e) {
        orientation = e.target.value;
        applySettings();
      });

      document.getElementById('page-margin').addEventListener('change', function(e) {
        margin = e.target.value;
        applySettings();
      });

      document.getElementById('scale-down').addEventListener('click', function() {
        if (scale > 50) { scale -= 10; applySettings(); }
      });

      document.getElementById('scale-up').addEventListener('click', function() {
        if (scale < 200) { scale += 10; applySettings(); }
      });

      document.getElementById('print-btn').addEventListener('click', function() {
        window.print();
      });

      // Keyboard: Cmd+P / Ctrl+P is handled natively by browser
      applySettings();
    })();
  </script>
</body>
</html>`;
}

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function resolveImagePaths(html: string, docDir: string): string {
  return html.replace(
    /(<img\s+[^>]*src=")(?!https?:\/\/|data:|file:\/\/)([^"]+)(")/gi,
    (_match, prefix: string, src: string, suffix: string) => {
      const abs = path.resolve(docDir, decodeURIComponent(src));
      return `${prefix}file://${abs}${suffix}`;
    },
  );
}

function renderFrontmatterBanner(fm: Record<string, unknown>): string {
  const rows = Object.entries(fm)
    .map(([k, v]) => {
      const val = typeof v === 'string' ? escapeHtml(v) : escapeHtml(JSON.stringify(v));
      return `<tr><td class="fm-key">${escapeHtml(k)}</td><td>${val}</td></tr>`;
    })
    .join('\n');
  return `<div class="frontmatter-banner"><table>${rows}</table></div>\n`;
}

// ---------------------------------------------------------------------------
// Stylesheet — self-contained CSS matching Charlie MD's design language.
// Includes print control bar styles and print media rules.
// ---------------------------------------------------------------------------

const EXPORT_CSS = `
    /* === Base === */
    *, *::before, *::after { box-sizing: border-box; }

    html {
      font-size: 14px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #1e1e1e;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;
      line-height: 1.7;
    }

    article {
      max-width: 860px;
      margin: 0 auto;
      padding: 2rem 3rem;
    }

    /* === Print Control Bar === */
    .print-bar {
      position: sticky;
      top: 0;
      z-index: 1000;
      background: #f8f8f8;
      border-bottom: 1px solid #e0e0e0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;
      font-size: 13px;
    }

    .print-bar-inner {
      max-width: 860px;
      margin: 0 auto;
      padding: 10px 3rem;
      display: flex;
      align-items: center;
      gap: 20px;
      flex-wrap: wrap;
    }

    .print-bar-group {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .print-bar-group label {
      font-size: 12px;
      font-weight: 500;
      color: #888;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }

    .print-bar-group select {
      appearance: none;
      -webkit-appearance: none;
      background: #fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%23999'/%3E%3C/svg%3E") no-repeat right 8px center;
      border: 1px solid #ddd;
      border-radius: 4px;
      padding: 5px 26px 5px 10px;
      font-size: 13px;
      color: #333;
      cursor: pointer;
      outline: none;
    }

    .print-bar-group select:hover {
      border-color: #bbb;
    }

    .print-bar-group select:focus {
      border-color: #DC6C40;
      box-shadow: 0 0 0 2px rgba(220, 108, 64, 0.15);
    }

    .scale-control {
      display: flex;
      align-items: center;
      gap: 2px;
      background: #fff;
      border: 1px solid #ddd;
      border-radius: 4px;
      overflow: hidden;
    }

    .scale-btn {
      width: 28px;
      height: 28px;
      border: none;
      background: transparent;
      color: #555;
      font-size: 16px;
      font-weight: 500;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      user-select: none;
    }

    .scale-btn:hover {
      background: #f0f0f0;
      color: #DC6C40;
    }

    .scale-btn:active {
      background: #e8e8e8;
    }

    #scale-value {
      min-width: 42px;
      text-align: center;
      font-size: 13px;
      font-variant-numeric: tabular-nums;
      color: #333;
    }

    .print-btn {
      margin-left: auto;
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 16px;
      border: none;
      border-radius: 5px;
      background: #DC6C40;
      color: #fff;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      transition: background 150ms ease;
    }

    .print-btn:hover {
      background: #c55e36;
    }

    .print-btn:active {
      background: #b0522e;
    }

    /* === Headings === */
    h1, h2, h3, h4, h5, h6 {
      font-weight: 600;
      color: #1e1e1e;
      margin-top: 1.5em;
      margin-bottom: 0.5em;
      line-height: 1.3;
    }
    h1 { font-size: 2em; border-bottom: 1px solid #e5e5e5; padding-bottom: 0.3em; }
    h2 { font-size: 1.5em; border-bottom: 1px solid #e5e5e5; padding-bottom: 0.3em; }
    h3 { font-size: 1.25em; }
    h4 { font-size: 1em; }
    h5 { font-size: 0.875em; }
    h6 { font-size: 0.85em; color: #6e6e6e; }

    /* === Paragraph & Inline === */
    p { margin: 1em 0; }
    strong { font-weight: 600; }
    em { font-style: italic; }
    del { text-decoration: line-through; color: #999; }

    /* === Links === */
    a { color: #DC6C40; text-decoration: none; }
    a:hover { text-decoration: underline; }

    /* === Lists === */
    ul, ol { padding-left: 1.625em; margin: 1em 0; }
    li { margin: 0.25em 0; }
    li > p { margin: 0.5em 0; }
    li > ul, li > ol { margin: 0.25em 0; }

    /* Task lists */
    .task-list-item {
      list-style: none;
      margin-left: -1.625em;
      padding-left: 0;
    }
    .task-list-item input[type="checkbox"] {
      margin-right: 0.5em;
      vertical-align: middle;
    }

    /* === Code === */
    code {
      background: #f5f5f5;
      padding: 0.125em 0.375em;
      border-radius: 0.25em;
      font-size: 0.875em;
      font-family: Menlo, Monaco, 'Courier New', monospace;
    }

    pre {
      background: #f5f5f5;
      border-radius: 0.375rem;
      padding: 1rem;
      overflow-x: auto;
      margin: 1.25em 0;
      line-height: 1.6;
    }

    pre code {
      background: none;
      padding: 0;
      border-radius: 0;
      font-size: 0.875em;
    }

    /* === Tables === */
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.875em;
      margin: 1.25em 0;
    }

    th, td {
      padding: 0.5rem 0.75rem;
      text-align: left;
      border-bottom: 1px solid #e5e5e5;
    }

    th {
      font-weight: 600;
      border-bottom-width: 2px;
    }

    /* === Blockquotes === */
    blockquote {
      border-left: 3px solid #e5e5e5;
      margin: 1em 0;
      padding: 0.5em 1em;
      color: #555;
    }
    blockquote > p { margin: 0.5em 0; }

    /* === Horizontal Rules === */
    hr {
      border: none;
      border-top: 1px solid #e5e5e5;
      margin: 2em 0;
    }

    /* === Images === */
    img {
      max-width: 100%;
      height: auto;
      border-radius: 4px;
    }

    /* === Mermaid Diagrams === */
    .mermaid-block {
      display: flex;
      justify-content: center;
      margin: 1.5em 0;
      overflow-x: auto;
    }
    .mermaid-block svg {
      max-width: 100%;
      height: auto;
    }

    /* === Frontmatter Banner === */
    .frontmatter-banner {
      background: #f8f8f8;
      border: 1px solid #e5e5e5;
      border-radius: 0.375rem;
      padding: 0.5rem 0.75rem;
      margin-bottom: 1.5em;
      font-size: 0.8em;
      color: #6e6e6e;
    }
    .frontmatter-banner table {
      margin: 0;
      font-size: 1em;
      border: none;
    }
    .frontmatter-banner td {
      padding: 0.15rem 0.5rem;
      border: none;
    }
    .fm-key {
      font-weight: 600;
      color: #999;
      white-space: nowrap;
      width: 1%;
    }

    /* === Print Styles (Cmd+P) === */
    /* NOTE: @page (size, margin) is set ONLY by JS in #dynamic-print-style.
       No static @page here — it would conflict with the dynamic rule. */
    @media print {
      /* Hide the control bar */
      .print-bar { display: none !important; }

      body { background: white; }

      article {
        max-width: none;
        padding: 0;
        margin: 0;
        font-size: inherit;
      }

      /* Mermaid: full page width, no scroll, auto-scale to fit */
      .mermaid-block {
        overflow: visible;
        background: none;
        border: none;
        border-radius: 0;
        padding: 1em 0;
      }
      .mermaid-block svg {
        max-width: 100%;
        height: auto;
      }

      /* Avoid breaking inside blocks */
      pre, table, img, .mermaid-block, blockquote, .frontmatter-banner {
        break-inside: avoid;
      }

      /* Keep headings with following content */
      h1, h2, h3, h4, h5, h6 {
        break-after: avoid;
      }

      /* Links: show URL after text */
      a[href^="http"]::after {
        content: " (" attr(href) ")";
        font-size: 0.8em;
        color: #999;
        font-weight: normal;
      }

      /* Ensure colors print */
      * {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
    }
`;
