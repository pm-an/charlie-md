# Charlie MD - Technical Specification

> VS Code / Cursor extension for beautiful markdown preview and PDF export.

**Version:** 0.1.0 (Specification Draft)
**Date:** 2026-02-23
**Status:** Pre-implementation

---

## Table of Contents

1. [Overview](#1-overview)
2. [Architecture](#2-architecture)
3. [Phase 1: Markdown Preview](#3-phase-1-markdown-preview)
4. [Phase 2: PDF Export](#4-phase-2-pdf-export)
5. [Project Structure](#5-project-structure)
6. [Build System](#6-build-system)
7. [Dependencies](#7-dependencies)
8. [Configuration & Settings](#8-configuration--settings)
9. [Implementation Plan](#9-implementation-plan)

---

## 1. Overview

### Goal
A standalone VS Code extension (VSIX) that provides:
- **Phase 1:** A rich markdown preview rendered in a webview tab with mermaid diagrams, syntax highlighting, math, GFM tables, and local images
- **Phase 2:** Export the rendered markdown to a continuous single-page PDF that faithfully reproduces the preview

### Guiding Principles
- Standalone git repo and VSIX - completely independent of icode
- Follows icode's proven patterns (React + Vite webview, esbuild extension host) but shares no code
- Minimal VSIX size - heavy dependencies (mermaid, shiki, KaTeX) are lazy-loaded
- Seamless UX - "what you see is what you export"

---

## 2. Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    VS Code Host                          │
│                                                          │
│  ┌──────────────────────────────────────────────────┐   │
│  │          Extension Host (Node.js)                 │   │
│  │                                                    │   │
│  │  extension.ts                                      │   │
│  │    ├── MarkdownPreviewProvider                     │   │
│  │    │     (CustomReadonlyEditorProvider)            │   │
│  │    │     ├── resolveCustomEditor()                 │   │
│  │    │     ├── openCustomDocument()                  │   │
│  │    │     ├── file change detection                 │   │
│  │    │     └── image URI rewriting                   │   │
│  │    │                                               │   │
│  │    └── PdfExportService          [Phase 2]         │   │
│  │          ├── Chrome detection                      │   │
│  │          ├── puppeteer-core launch                 │   │
│  │          └── page.pdf() with dynamic height        │   │
│  └──────────────────────┬───────────────────────────┘   │
│                         │ postMessage                    │
│  ┌──────────────────────▼───────────────────────────┐   │
│  │          Webview (React SPA)                       │   │
│  │                                                    │   │
│  │  App.tsx                                           │   │
│  │    ├── MarkdownRenderer                            │   │
│  │    │     ├── react-markdown + remark-gfm           │   │
│  │    │     ├── shiki (lazy) → syntax highlighting    │   │
│  │    │     ├── mermaid (lazy) → diagram SVGs         │   │
│  │    │     └── KaTeX (lazy) → math rendering         │   │
│  │    ├── FrontmatterDisplay                          │   │
│  │    ├── TableOfContents                             │   │
│  │    └── Toolbar (export button, theme toggle)       │   │
│  └──────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
```

### Extension Host ↔ Webview Communication

**Protocol: Extension → Webview (ExtensionMessage)**

| Message Type       | Payload                          | Description                              |
|--------------------|----------------------------------|------------------------------------------|
| `init`             | `{ content, uri, frontmatter }`  | Initial markdown content + metadata      |
| `contentUpdate`    | `{ content, frontmatter }`       | File changed, re-render                  |
| `themeChanged`     | `{ kind }`                       | VS Code theme changed                    |
| `exportRequest`    | `{}`                             | Request webview to serialize HTML for PDF |

**Protocol: Webview → Extension (WebviewMessage)**

| Message Type       | Payload                          | Description                              |
|--------------------|----------------------------------|------------------------------------------|
| `ready`            | `{}`                             | Webview loaded, request initial content  |
| `exportHtml`       | `{ html, title }`               | Serialized rendered HTML for PDF export  |
| `openLink`         | `{ href }`                       | External link clicked                    |
| `error`            | `{ message }`                    | Rendering error                          |

---

## 3. Phase 1: Markdown Preview

### 3.1 VS Code Integration: CustomReadonlyEditorProvider

The extension registers a `CustomReadonlyEditorProvider` with `priority: "option"`. This means:
- `.md` files still open in the normal text editor by default
- Users access the preview via **"View: Reopen Editor With..."** → "Charlie MD Preview"
- Users can also set it as default via `workbench.editorAssociations`
- A command `charlie-md.openPreview` opens the preview side-by-side (WebviewPanel fallback)

**package.json contributes:**
```json
{
  "contributes": {
    "customEditors": [
      {
        "viewType": "charlie-md.preview",
        "displayName": "Charlie MD Preview",
        "selector": [
          { "filenamePattern": "*.md" },
          { "filenamePattern": "*.markdown" },
          { "filenamePattern": "*.mdx" }
        ],
        "priority": "option"
      }
    ],
    "commands": [
      {
        "command": "charlie-md.openPreview",
        "title": "Charlie MD: Open Preview to the Side",
        "icon": "$(open-preview)"
      },
      {
        "command": "charlie-md.exportPdf",
        "title": "Charlie MD: Export to PDF",
        "icon": "$(file-pdf)"
      }
    ],
    "menus": {
      "editor/title": [
        {
          "command": "charlie-md.openPreview",
          "when": "resourceLangId == markdown",
          "group": "navigation"
        },
        {
          "command": "charlie-md.exportPdf",
          "when": "activeCustomEditorId == charlie-md.preview",
          "group": "navigation"
        }
      ],
      "explorer/context": [
        {
          "command": "charlie-md.openPreview",
          "when": "resourceLangId == markdown",
          "group": "navigation"
        }
      ]
    },
    "keybindings": [
      {
        "command": "charlie-md.openPreview",
        "key": "ctrl+shift+v",
        "mac": "cmd+shift+v",
        "when": "resourceLangId == markdown"
      }
    ]
  }
}
```

### 3.2 MarkdownPreviewProvider (Extension Host)

```
src/
  preview-provider.ts    ← CustomReadonlyEditorProvider implementation
  preview-panel.ts       ← WebviewPanel wrapper (command-triggered side preview)
```

**Responsibilities:**
1. `openCustomDocument(uri)` → returns a `CustomDocument` wrapping the file URI
2. `resolveCustomEditor(document, webviewPanel)` → generates HTML, loads webview, sends initial content
3. Listens to `workspace.onDidChangeTextDocument` for live updates when user edits the .md file in another tab
4. Listens to `workspace.createFileSystemWatcher('**/*.md')` for external file changes
5. Rewrites relative image paths using `webview.asWebviewUri()` → passes a URI map to the webview
6. Pre-processes content with `gray-matter` to extract frontmatter before sending to webview

**Image URI Rewriting Strategy:**
- Extension parses markdown for image references (`![](path)`)
- Resolves each relative path against the markdown file's directory
- Converts to webview URI via `webview.asWebviewUri()`
- Sends a `{ [relativePath]: webviewUri }` map alongside content
- Webview's `urlTransform` prop on `<ReactMarkdown>` uses this map to rewrite src attributes

**localResourceRoots:**
```typescript
localResourceRoots: [
  vscode.Uri.joinPath(context.extensionUri, 'webview', 'dist'),
  // Include workspace folders so local images can be loaded
  ...(vscode.workspace.workspaceFolders?.map(f => f.uri) ?? []),
  // Include the markdown file's own directory
  vscode.Uri.file(path.dirname(document.uri.fsPath)),
]
```

### 3.3 Webview Rendering Stack

**Core pipeline:**
```
raw markdown string
  → gray-matter (strip frontmatter) → { data, content }
  → <ReactMarkdown>
      remarkPlugins: [remarkGfm, remarkMath, remarkFrontmatter]
      rehypePlugins: [rehypeShiki (lazy), rehypeKatex (lazy)]
      components: { code: CodeBlock, img: ImageRenderer, ... }
      urlTransform: rewriteLocalPaths
    </ReactMarkdown>
  → Mermaid post-processing (detect ```mermaid blocks → render SVG)
```

**Lazy loading strategy:**
- **Always loaded** (~80kB): react-markdown, remark-gfm, gray-matter
- **Lazy on first code block** (~280kB compressed): shiki (syntax highlighting)
- **Lazy on first mermaid block** (~660kB compressed): mermaid.js
- **Lazy on first math block** (~350kB): KaTeX + CSS

Detection: After the initial remark parse, scan the AST for code nodes (`mermaid` lang), math nodes, or code fence nodes to determine which lazy deps to load.

**Mermaid integration:**
- Custom React component for `code` elements where `lang === 'mermaid'`
- Component calls `mermaid.render(id, source)` which returns SVG string
- SVG injected via `dangerouslySetInnerHTML` (safe - mermaid generates deterministic SVG)
- Mermaid bundled as a single chunk in Vite config (`manualChunks`) to avoid dynamic import CSP issues

**Shiki integration:**
- Use `rehype-shiki` or custom `<CodeBlock>` component
- Load shiki with VS Code theme detection: read `document.body.dataset.vscodeThemeKind` to select light/dark theme
- Built-in VS Code themes: `github-dark`, `github-light`, `one-dark-pro`, etc.
- Shiki uses TextMate grammars = identical highlighting to the VS Code editor

### 3.4 Theme Integration

The webview CSS uses VS Code's injected CSS custom properties:

```css
:root {
  --bg: var(--vscode-editor-background);
  --fg: var(--vscode-editor-foreground);
  --font: var(--vscode-editor-font-family);
  --font-size: var(--vscode-editor-font-size);
  --link: var(--vscode-textLink-foreground);
  --border: var(--vscode-panel-border);
  --code-bg: var(--vscode-textCodeBlock-background);
}
```

Theme kind detection via `document.body.dataset.vscodeThemeKind`:
- `vscode-light` → light shiki theme
- `vscode-dark` → dark shiki theme
- `vscode-high-contrast` → high-contrast theme

### 3.5 Content Security Policy

```
default-src 'none';
img-src ${webview.cspSource} https: data:;
script-src 'nonce-${nonce}';
style-src ${webview.cspSource} 'unsafe-inline';
font-src ${webview.cspSource};
```

- Nonce-based script loading (32-char random alphanumeric)
- `img-src` includes `https:` (remote images in markdown) and `data:` (base64 inline images)
- `style-src 'unsafe-inline'` required for shiki/highlight.js inline styles and KaTeX CSS

---

## 4. Phase 2: PDF Export

### 4.1 Approach: puppeteer-core with Tiered Chrome Detection

**Why puppeteer-core:**
- VSIX stays small (~5-10MB for puppeteer-core, no bundled browser)
- Actual Chrome rendering = exact match to webview preview
- Mermaid SVGs render perfectly in Chrome PDF output
- `page.pdf()` supports dynamic height for continuous single-page output
- Battle-tested pattern (yzane/vscode-markdown-pdf uses this approach)

### 4.2 Chrome Resolution Strategy

```
1. Check user setting: charlie-md.pdf.chromePath (if configured)
2. Try system Chrome at known paths:
   - macOS: /Applications/Google Chrome.app/Contents/MacOS/Google Chrome
   - Windows: C:\Program Files\Google\Chrome\Application\chrome.exe
            C:\Program Files (x86)\Google\Chrome\Application\chrome.exe
   - Linux: /usr/bin/google-chrome-stable
           /usr/bin/chromium-browser
           /usr/bin/chromium
3. Check if Chromium was previously downloaded to globalStoragePath
4. If none found → prompt user:
   "Chrome/Chromium not found. Download Chromium for PDF export (~170MB)?"
   → Download via @puppeteer/browsers to context.globalStoragePath
```

### 4.3 Export Pipeline

```
User clicks "Export to PDF" (command or toolbar button)
  │
  ▼
Extension sends { type: 'exportRequest' } to webview
  │
  ▼
Webview ensures all lazy content is rendered:
  ├── mermaid.run() → all diagrams converted to SVG
  ├── shiki highlights complete
  └── KaTeX math rendered
  │
  ▼
Webview serializes: document.documentElement.outerHTML
  → Sends { type: 'exportHtml', html, title } to extension
  │
  ▼
Extension: PdfExportService.export(html, title)
  │
  ├── Resolve Chrome executable (tiered strategy above)
  ├── Launch puppeteer-core with found executable
  ├── Create page, set viewport width (210mm / ~794px for A4-width)
  ├── page.setContent(html, { waitUntil: 'networkidle0' })
  ├── page.emulateMediaType('screen')  ← prevent print-media CSS
  ├── Measure: height = await page.evaluate(() => document.body.scrollHeight)
  ├── page.pdf({
  │     path: undefined,          ← return buffer, not file
  │     width: '210mm',
  │     height: (height + 10) + 'px',   ← dynamic height + buffer
  │     printBackground: true,
  │     margin: { top: '15mm', right: '15mm', bottom: '15mm', left: '15mm' }
  │   })
  ├── Show save dialog → fs.writeFile(chosenPath, pdfBuffer)
  └── Close browser
```

### 4.4 HTML Preparation for PDF

The HTML sent to Puppeteer needs adjustments:
1. **Inline all CSS** - the webview CSS vars (`--vscode-*`) won't exist in Puppeteer. The webview must resolve computed styles and inline them, OR the extension injects a standalone CSS file that defines all variables with sensible defaults.
2. **Convert webview URIs** - `vscode-resource://` URIs must be converted back to `file://` paths for Puppeteer to load images.
3. **Remove webview-specific elements** - toolbar, scroll containers, VS Code chrome.
4. **Add PDF-specific CSS** - print margins, font embedding, `@page` rules.

**Recommended: Dual stylesheet approach.**
- `preview.css` → used in webview, references `var(--vscode-*)`
- `pdf.css` → standalone, defines its own color scheme, included in exported HTML
- Extension swaps stylesheet references before sending to Puppeteer

### 4.5 Dependencies

```
puppeteer-core    ~5-10MB (no browser binary)
@puppeteer/browsers   ~2MB (optional, for on-demand Chromium download)
```

Both marked as `dependencies` in root `package.json` (extension host deps), NOT in webview `package.json`.

---

## 5. Project Structure

```
charlie-md/
├── .git/                          ← Own git repo
├── .gitignore
├── .vscodeignore                  ← Exclude src/, webview/src/, node_modules from VSIX
├── package.json                   ← Extension manifest + scripts
├── tsconfig.json                  ← Extension host TS config
├── icon.png                       ← Extension icon (128x128)
├── LICENSE
├── CHANGELOG.md
│
├── src/                           ← Extension host code (Node.js, esbuild)
│   ├── extension.ts               ← activate() entry point
│   ├── preview-provider.ts        ← CustomReadonlyEditorProvider
│   ├── preview-panel.ts           ← WebviewPanel wrapper for side-by-side command
│   ├── pdf-export.ts              ← [Phase 2] PdfExportService
│   ├── chrome-finder.ts           ← [Phase 2] System Chrome detection
│   ├── utils.ts                   ← getNonce(), getWebviewContent()
│   └── types.ts                   ← ExtensionMessage, WebviewMessage protocol
│
├── webview/                       ← React SPA (Vite build)
│   ├── package.json               ← Webview dependencies (react, react-markdown, etc.)
│   ├── tsconfig.json              ← Webview TS config
│   ├── vite.config.ts             ← Vite config (IIFE output, predictable filenames)
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   └── src/
│       ├── main.tsx               ← React entry point
│       ├── App.tsx                ← Main app component
│       ├── types.ts               ← Webview-side message types
│       ├── vscode.ts              ← acquireVsCodeApi() facade
│       ├── components/
│       │   ├── MarkdownRenderer.tsx    ← Core: react-markdown with plugins
│       │   ├── CodeBlock.tsx           ← Shiki-powered code highlighting
│       │   ├── MermaidBlock.tsx        ← Mermaid diagram renderer
│       │   ├── ImageRenderer.tsx       ← URI-rewriting image component
│       │   ├── FrontmatterBanner.tsx   ← Display parsed frontmatter
│       │   ├── TableOfContents.tsx     ← Auto-generated from headings
│       │   └── Toolbar.tsx             ← Export button, settings
│       └── styles/
│           ├── preview.css            ← Main styles (VS Code theme vars)
│           ├── markdown.css           ← Typography, GFM tables, task lists
│           ├── code.css               ← Code block styles
│           └── pdf.css                ← [Phase 2] Standalone PDF styles
│
├── dist/                          ← Build output (gitignored)
│   └── extension.js               ← esbuild bundle
│
├── webview/dist/                  ← Vite build output (gitignored)
│   ├── main.js                    ← IIFE bundle
│   └── main.css                   ← Single CSS file
│
└── docs/
    └── SPECIFICATION.md           ← This file
```

---

## 6. Build System

### Extension Host (esbuild)

```json
{
  "build:extension": "esbuild ./src/extension.ts --bundle --outfile=dist/extension.js --external:vscode --external:puppeteer-core --format=cjs --platform=node --sourcemap",
  "watch:extension": "npm run build:extension -- --watch"
}
```

- `vscode` external (provided by VS Code runtime)
- `puppeteer-core` external (installed as dependency, not bundled - it has native bindings)
- Output: `dist/extension.js` (CJS, Node.js platform)

### Webview (Vite + React)

```typescript
// webview/vite.config.ts
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: resolve(__dirname, 'src/main.tsx'),
      output: {
        format: 'iife',
        entryFileNames: 'main.js',
        assetFileNames: (info) => {
          if (info.name?.endsWith('.css')) return 'main.css';
          return '[name].[ext]';
        },
      },
    },
    cssCodeSplit: false,
    // Bundle mermaid as single chunk to avoid dynamic import CSP issues
    commonjsOptions: { transformMixedEsModules: true },
  },
});
```

### Combined Scripts

```json
{
  "scripts": {
    "build": "npm run build:extension && npm run build:webview",
    "build:extension": "esbuild ./src/extension.ts --bundle --outfile=dist/extension.js --external:vscode --external:puppeteer-core --format=cjs --platform=node --sourcemap",
    "build:webview": "cd webview && npm run build",
    "watch": "concurrently \"npm run watch:extension\" \"npm run watch:webview\"",
    "watch:extension": "npm run build:extension -- --watch",
    "watch:webview": "cd webview && npm run dev",
    "typecheck": "tsc --noEmit",
    "typecheck:webview": "cd webview && tsc --noEmit",
    "package": "npm run build && vsce package --no-dependencies",
    "postinstall": "cd webview && npm install"
  }
}
```

### .vscodeignore

```
src/**
webview/src/**
webview/node_modules/**
webview/tsconfig.json
webview/vite.config.ts
webview/postcss.config.js
webview/tailwind.config.js
node_modules/**
docs/**
.git/**
.gitignore
tsconfig.json
*.map
```

The VSIX includes only: `dist/extension.js`, `webview/dist/*`, `package.json`, `icon.png`, `LICENSE`, `CHANGELOG.md`.

---

## 7. Dependencies

### Extension Host (root package.json)

```json
{
  "dependencies": {
    "gray-matter": "^4.0.3",
    "puppeteer-core": "^23.0.0"
  },
  "devDependencies": {
    "@types/vscode": "^1.85.0",
    "esbuild": "^0.20.0",
    "typescript": "^5.3.3",
    "concurrently": "^8.2.0",
    "@vscode/vsce": "^2.22.0"
  }
}
```

Note: `gray-matter` is used in the extension host to pre-parse frontmatter before sending content to the webview. `puppeteer-core` is Phase 2 only.

### Webview (webview/package.json)

```json
{
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "react-markdown": "^10.1.0",
    "remark-gfm": "^4.0.1",
    "remark-math": "^6.0.0",
    "remark-frontmatter": "^5.0.0",
    "rehype-katex": "^7.0.0",
    "shiki": "^1.0.0",
    "mermaid": "^11.0.0",
    "katex": "^0.16.0"
  },
  "devDependencies": {
    "@types/react": "^18.2.0",
    "@types/react-dom": "^18.2.0",
    "@vitejs/plugin-react": "^4.2.0",
    "autoprefixer": "^10.4.0",
    "postcss": "^8.4.0",
    "tailwindcss": "^3.4.0",
    "typescript": "^5.3.0",
    "vite": "^5.0.0"
  }
}
```

### Bundle Size Budget

| Component | Compressed Size | Load Strategy |
|-----------|----------------|---------------|
| react + react-dom | ~45kB | Always |
| react-markdown + remark-gfm | ~35kB | Always |
| gray-matter | ~5kB | Always (extension host) |
| shiki | ~280kB | Lazy (first code block) |
| mermaid | ~660kB | Lazy (first mermaid block) |
| KaTeX + CSS | ~350kB | Lazy (first math block) |
| **Core bundle** | **~80kB** | Immediate |
| **Full bundle** | **~1.4MB** | On demand |

---

## 8. Configuration & Settings

```json
{
  "contributes": {
    "configuration": {
      "title": "Charlie MD",
      "properties": {
        "charlie-md.preview.fontSize": {
          "type": "number",
          "default": 14,
          "description": "Font size for the markdown preview"
        },
        "charlie-md.preview.lineHeight": {
          "type": "number",
          "default": 1.6,
          "description": "Line height for the markdown preview"
        },
        "charlie-md.preview.maxWidth": {
          "type": "number",
          "default": 900,
          "description": "Maximum content width in pixels (0 for full width)"
        },
        "charlie-md.preview.showFrontmatter": {
          "type": "boolean",
          "default": true,
          "description": "Display YAML frontmatter as a banner above content"
        },
        "charlie-md.preview.showTableOfContents": {
          "type": "boolean",
          "default": false,
          "description": "Show a table of contents sidebar"
        },
        "charlie-md.pdf.chromePath": {
          "type": "string",
          "default": "",
          "description": "Path to Chrome/Chromium executable for PDF export. Auto-detected if empty."
        },
        "charlie-md.pdf.margin": {
          "type": "string",
          "default": "15mm",
          "description": "PDF margin (applied to all sides)"
        },
        "charlie-md.pdf.width": {
          "type": "string",
          "default": "210mm",
          "description": "PDF page width (default: A4 width)"
        }
      }
    }
  }
}
```

---

## 9. Implementation Plan

### Phase 1: Markdown Preview

#### Step 1.1 - Project Scaffold
- [ ] Initialize git repo in `charlie-md/`
- [ ] Create `package.json` with extension manifest (commands, customEditors, keybindings, configuration)
- [ ] Create `tsconfig.json` for extension host
- [ ] Create `webview/package.json` with React + rendering deps
- [ ] Create `webview/tsconfig.json`
- [ ] Create `webview/vite.config.ts` (IIFE output, predictable filenames)
- [ ] Create `.gitignore`, `.vscodeignore`
- [ ] Install all dependencies

#### Step 1.2 - Extension Host Core
- [ ] `src/extension.ts` - `activate()` function, register CustomReadonlyEditorProvider, register commands
- [ ] `src/types.ts` - ExtensionMessage and WebviewMessage union types
- [ ] `src/utils.ts` - `getNonce()`, `getWebviewContent()` HTML template with CSP
- [ ] `src/preview-provider.ts` - `MarkdownPreviewProvider` implementing `CustomReadonlyEditorProvider`
  - `openCustomDocument()` returns document wrapping URI
  - `resolveCustomEditor()` generates webview HTML, sends initial content
  - File change detection via `onDidChangeTextDocument`
  - Image URI map generation (resolve relative paths → webview URIs)
- [ ] `src/preview-panel.ts` - `openPreview` command handler using `createWebviewPanel` for side-by-side view

#### Step 1.3 - Webview Shell
- [ ] `webview/src/main.tsx` - React entry point, render `<App />`
- [ ] `webview/src/App.tsx` - Root component, message listener, state management
- [ ] `webview/src/vscode.ts` - `acquireVsCodeApi()` facade, `postMessage` helper
- [ ] `webview/src/types.ts` - Webview-side message type definitions
- [ ] Verify build pipeline: `npm run build` produces `dist/extension.js` + `webview/dist/main.js` + `webview/dist/main.css`
- [ ] Verify extension loads in VS Code dev host (`F5`)

#### Step 1.4 - Core Markdown Rendering
- [ ] `webview/src/components/MarkdownRenderer.tsx` - `<ReactMarkdown>` with `remarkGfm`, `urlTransform` for image rewriting
- [ ] `webview/src/styles/preview.css` - Base styles using VS Code CSS custom properties
- [ ] `webview/src/styles/markdown.css` - Typography: headings, paragraphs, lists, blockquotes, horizontal rules, GFM tables, task lists
- [ ] Test with a complex markdown file (headings, lists, tables, images, links, blockquotes)

#### Step 1.5 - Syntax Highlighting (Shiki)
- [ ] `webview/src/components/CodeBlock.tsx` - Custom code component, lazy-loads shiki on first render
- [ ] Theme detection from `document.body.dataset.vscodeThemeKind`
- [ ] `webview/src/styles/code.css` - Code block container styles
- [ ] Test with multiple languages (TypeScript, Python, Rust, JSON, bash)

#### Step 1.6 - Mermaid Diagrams
- [ ] `webview/src/components/MermaidBlock.tsx` - Detect `lang === 'mermaid'` code blocks, lazy-load mermaid, render SVG
- [ ] Vite config: bundle mermaid as single chunk (`manualChunks`) for CSP compliance
- [ ] Test with flowchart, sequence diagram, class diagram, gantt chart

#### Step 1.7 - Math (KaTeX)
- [ ] Add `remark-math` + `rehype-katex` to plugin pipeline
- [ ] Lazy-load KaTeX CSS
- [ ] Test with inline `$...$` and display `$$...$$` math

#### Step 1.8 - Frontmatter & Table of Contents
- [ ] `webview/src/components/FrontmatterBanner.tsx` - Render parsed frontmatter metadata
- [ ] `webview/src/components/TableOfContents.tsx` - Auto-generate from heading nodes, scroll-to-heading on click
- [ ] `webview/src/components/Toolbar.tsx` - Settings gear, TOC toggle

#### Step 1.9 - Polish & Edge Cases
- [ ] Debounced re-rendering on file changes (300ms)
- [ ] Scroll position preservation on re-render
- [ ] Empty file handling
- [ ] Very large file handling (>1MB) - chunked rendering or warning
- [ ] Error boundary for rendering failures
- [ ] `retainContextWhenHidden: true` for tab persistence
- [ ] Handle theme changes (VS Code `onDidChangeActiveColorTheme`)

---

### Phase 2: PDF Export

#### Step 2.1 - Chrome Detection
- [ ] `src/chrome-finder.ts` - Platform-specific Chrome/Chromium path detection
  - Known paths for macOS, Windows, Linux
  - Check `charlie-md.pdf.chromePath` setting first
  - Check globalStoragePath for previously downloaded Chromium
- [ ] Unit test chrome-finder on current platform

#### Step 2.2 - PDF Export Service
- [ ] `src/pdf-export.ts` - `PdfExportService` class
  - Accept rendered HTML from webview
  - Launch puppeteer-core with detected Chrome
  - CSS variable resolution: inject `pdf.css` with standalone color definitions
  - Convert `vscode-resource://` URIs back to `file://` paths
  - Measure `scrollHeight`, generate single-page PDF
  - Return PDF buffer
- [ ] Register `charlie-md.exportPdf` command in extension.ts
- [ ] Save dialog integration (`vscode.window.showSaveDialog`)

#### Step 2.3 - Webview Export Integration
- [ ] Handle `exportRequest` message in webview
- [ ] Ensure all lazy content is rendered (mermaid.run(), shiki complete, KaTeX rendered)
- [ ] Serialize full DOM: `document.documentElement.outerHTML`
- [ ] Strip toolbar/chrome elements before serialization
- [ ] Send `exportHtml` message back to extension

#### Step 2.4 - PDF Stylesheet
- [ ] `webview/src/styles/pdf.css` - Standalone stylesheet (no CSS var dependencies)
  - Light theme colors hardcoded
  - Print-optimized typography
  - Code block background colors
  - Table borders and striping
  - Mermaid diagram sizing

#### Step 2.5 - Chromium Download Fallback
- [ ] Add `@puppeteer/browsers` as optional dependency
- [ ] Download flow: progress notification in VS Code status bar
- [ ] Store to `context.globalStoragePath`
- [ ] Verify download persists across VS Code restarts

#### Step 2.6 - Polish
- [ ] Progress indicator during PDF generation
- [ ] Error handling: Chrome not found, page.pdf() failure, disk write failure
- [ ] PDF filename defaults to `{markdown-filename}.pdf`
- [ ] Settings: custom margins, page width
- [ ] Test with complex document containing all features (mermaid, code, math, images, tables)

---

## Appendix: Key Technical Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| VS Code API | CustomReadonlyEditorProvider | Proper file model integration, "Reopen With" UX, read-only semantics |
| Preview priority | `"option"` | Don't hijack default .md editor, opt-in preview |
| Markdown renderer | react-markdown | React-native, XSS-safe, rich plugin ecosystem, familiar from icode |
| Syntax highlighting | Shiki | Uses VS Code's own TextMate grammars, theme-matched highlighting |
| Diagram rendering | Mermaid.js (client-side) | Direct SVG output in webview, lazy-loaded |
| Math rendering | KaTeX | Fast, synchronous, smaller than MathJax |
| PDF generation | puppeteer-core | Exact Chrome rendering match, SVG support, continuous page, small package |
| Chrome strategy | Tiered: setting → system → downloaded | Maximizes compatibility, minimizes friction |
| Build: extension | esbuild | Fast, proven in icode |
| Build: webview | Vite + React | Fast, proven in icode, IIFE output for webview |
| Styling | Tailwind CSS + VS Code CSS vars | Utility-first, auto theme integration |
| Frontmatter | gray-matter | Battle-tested, pre-processes before render pipeline |
