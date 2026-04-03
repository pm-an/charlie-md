# Charlie MD - Phase 1 Implementation Plan

> Markdown Preview with seamless, minimal UI

---

## Design System

### Color Palette — Monochrome + Single Accent

The UI is **black, white, and grey only**, with a single orange accent (`#DC6C40`) used sparingly for interactive elements.

```
Background (dark):   #1e1e1e  (VS Code dark default)
Background (light):  #ffffff
Foreground (dark):   #d4d4d4
Foreground (light):  #1e1e1e
Muted (dark):        #6b7280  (grey-500)
Muted (light):       #9ca3af  (grey-400)
Border (dark):       #2d2d2d
Border (light):      #e5e5e5
Code bg (dark):      #161616
Code bg (light):     #f5f5f5
Accent:              #DC6C40  (orange — links, active states, toolbar icons on hover)
Accent light:        #E8896A  (hover state)
Accent muted:        rgba(220, 108, 64, 0.15)  (subtle backgrounds)
```

**Accent usage (minimal):**
- Links and link hover underlines
- Active/selected toolbar icon
- Scrollbar thumb on hover
- TOC active heading indicator (thin left border)
- Export button primary state
- Progress indicators

**Everything else** uses the monochrome palette. No colored badges, no colored borders, no syntax highlighting in the chrome (only in code blocks via shiki which uses editor theme colors).

### Typography
- Body: VS Code's own font (`var(--vscode-font-family)`) or system sans-serif
- Code: VS Code's editor font (`var(--vscode-editor-font-family)`) or system monospace
- Headings: Same family as body, weight 600, slightly larger
- Line height: 1.7 for body text (generous, readable)
- Max content width: 860px centered (readable line length, not cramped)

### Seamless Integration
- **No visible toolbar by default** — toolbar appears on hover at the top (fade in, position absolute)
- **No borders or frames** — content flows edge to edge within the padding
- **Smooth scroll** with minimal scrollbar (thin, grey, orange on hover)
- **No loading spinners** — content appears instantly; lazy deps load in the background
- **Transitions**: 150ms ease for hover states, 200ms for content appearance

---

## Implementation Steps

Each step is a self-contained unit of work. Steps are ordered by dependency — each builds on the previous. An implementing agent should complete them sequentially.

---

### Step 1: Project Scaffold

**Goal:** Empty extension that activates in VS Code and logs to console.

**Create these files:**

#### `package.json`
```json
{
  "name": "charlie-md",
  "displayName": "Charlie MD",
  "description": "Beautiful markdown preview and PDF export",
  "version": "0.1.0",
  "publisher": "piotrmichalik",
  "engines": { "vscode": "^1.85.0" },
  "categories": ["Other"],
  "keywords": ["markdown", "preview", "mermaid", "pdf"],
  "license": "UNLICENSED",
  "private": true,
  "main": "./dist/extension.js",
  "activationEvents": ["onLanguage:markdown"],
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
      }
    ],
    "menus": {
      "editor/title": [
        {
          "command": "charlie-md.openPreview",
          "when": "resourceLangId == markdown",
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
    ],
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
          "default": 1.7,
          "description": "Line height for the markdown preview"
        },
        "charlie-md.preview.maxWidth": {
          "type": "number",
          "default": 860,
          "description": "Maximum content width in pixels (0 for full width)"
        }
      }
    }
  },
  "scripts": {
    "build": "npm run build:extension && npm run build:webview",
    "build:extension": "esbuild ./src/extension.ts --bundle --outfile=dist/extension.js --external:vscode --format=cjs --platform=node --sourcemap",
    "build:webview": "cd webview && npm run build",
    "watch": "concurrently \"npm run watch:extension\" \"npm run watch:webview\"",
    "watch:extension": "npm run build:extension -- --watch",
    "watch:webview": "cd webview && npm run dev",
    "typecheck": "tsc --noEmit",
    "typecheck:webview": "cd webview && tsc --noEmit",
    "package": "npm run build && vsce package --no-dependencies",
    "postinstall": "cd webview && npm install"
  },
  "devDependencies": {
    "@types/vscode": "^1.85.0",
    "@vscode/vsce": "^2.22.0",
    "concurrently": "^8.2.0",
    "esbuild": "^0.20.0",
    "typescript": "^5.3.3"
  },
  "dependencies": {
    "gray-matter": "^4.0.3"
  }
}
```

#### `tsconfig.json`
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "CommonJS",
    "lib": ["ES2022"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "moduleResolution": "node",
    "skipLibCheck": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "webview"]
}
```

#### `src/extension.ts`
Minimal activate function that registers the custom editor provider and the `openPreview` command. Logs "Charlie MD activated" to console.

#### `src/types.ts`
Define `ExtensionMessage` and `WebviewMessage` union types:
- ExtensionMessage: `init | contentUpdate | themeChanged`
- WebviewMessage: `ready | openLink | error`

#### `src/utils.ts`
- `getNonce()`: returns 32-char random alphanumeric string
- `getWebviewHtml(webview, extensionUri, nonce)`: returns the HTML shell string with CSP, loading `webview/dist/main.js` and `webview/dist/main.css`

#### `.gitignore`
```
node_modules/
dist/
webview/dist/
webview/node_modules/
*.vsix
.DS_Store
```

#### `.vscodeignore`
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

**Validation:** Run `npm run build:extension` — should produce `dist/extension.js` without errors. Run `npx tsc --noEmit` — should pass type checking.

---

### Step 2: Webview Shell (React + Vite)

**Goal:** Webview renders "Hello from Charlie MD" in a React app, visible when opening a .md file with "Reopen With > Charlie MD Preview".

**Create these files:**

#### `webview/package.json`
```json
{
  "name": "charlie-md-webview",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite build --watch",
    "build": "vite build"
  },
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  },
  "devDependencies": {
    "@types/react": "^18.2.0",
    "@types/react-dom": "^18.2.0",
    "@types/vscode-webview": "^1.57.4",
    "@vitejs/plugin-react": "^4.2.0",
    "autoprefixer": "^10.4.0",
    "postcss": "^8.4.0",
    "tailwindcss": "^3.4.0",
    "typescript": "^5.3.0",
    "vite": "^5.0.0"
  }
}
```

#### `webview/vite.config.ts`
IIFE output format, predictable `main.js` / `main.css` filenames, no hashes. `cssCodeSplit: false`.

#### `webview/tsconfig.json`
React JSX, ES2022 target, strict mode.

#### `webview/postcss.config.js`
Tailwind + autoprefixer.

#### `webview/tailwind.config.js`
Minimal config: content points to `./src/**/*.{ts,tsx}`, extends colors with VS Code CSS vars for background/foreground/border and the `#DC6C40` accent. Include `@tailwindcss/typography` plugin.

#### `webview/src/main.tsx`
React 18 `createRoot` entry point rendering `<App />`.

#### `webview/src/App.tsx`
Root component. Sets up `window.addEventListener('message')` to receive `ExtensionMessage`. On `init` message, stores content in state. Renders a `<div>` with the raw markdown text for now (plain text, no rendering yet).

#### `webview/src/vscode.ts`
`acquireVsCodeApi()` singleton facade with `postMessage()` helper.

#### `webview/src/types.ts`
Mirror of `src/types.ts` message types for the webview side.

**Extension side updates:**

#### `src/preview-provider.ts`
Implement `MarkdownPreviewProvider` as a `CustomReadonlyEditorProvider`:
- `openCustomDocument(uri)` — read file content, parse with gray-matter, return document
- `resolveCustomEditor(document, webviewPanel)` — set HTML, post `init` message with content
- Listen for `ready` message from webview, re-send content

#### `src/preview-panel.ts`
Implement `openPreview` command handler:
- Get active text editor
- If it's a markdown file, create a `WebviewPanel` in `ViewColumn.Beside`
- Read file content, send to webview
- This is the side-by-side command approach (complements the CustomEditor "Reopen With" approach)

**Validation:** `npm run build` succeeds. Press F5 to launch extension dev host. Open a .md file → right-click tab → "Reopen Editor With..." → "Charlie MD Preview" → see raw text in webview. Also test: open .md file → run command "Charlie MD: Open Preview to the Side" → see raw text in side panel.

---

### Step 3: Core Markdown Rendering

**Goal:** Markdown renders beautifully with GFM support, proper typography, and theme integration.

**Install webview deps:**
```
cd webview && npm install react-markdown remark-gfm @tailwindcss/typography
```

**Create/update:**

#### `webview/src/components/MarkdownRenderer.tsx`
- `<ReactMarkdown remarkPlugins={[remarkGfm]} urlTransform={...}>`
- Receives `content` and `imageUriMap` as props
- `urlTransform` prop rewrites relative image paths using the URI map from extension
- Wraps content in `<article className="prose prose-neutral dark:prose-invert">` (tailwind typography)

#### `webview/src/styles/preview.css`
Base styles using VS Code CSS custom properties:
```css
body {
  background: var(--vscode-editor-background);
  color: var(--vscode-editor-foreground);
  font-family: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, sans-serif);
  margin: 0;
  padding: 0;
}

/* Seamless scrollbar */
::-webkit-scrollbar { width: 6px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: #4a4a4a; border-radius: 3px; }
::-webkit-scrollbar-thumb:hover { background: #DC6C40; }
```

#### `webview/src/styles/markdown.css`
Override/extend tailwind prose for our seamless design:
- Headings: weight 600, no color, subtle bottom border on h1/h2 only (using grey border, not accent)
- Links: `#DC6C40` color, underline on hover only
- Blockquotes: left border in grey (`#4a4a4a` dark / `#d4d4d4` light), no background
- Tables: minimal — thin grey borders, no striping, no background
- Task lists: custom checkbox styling (grey unchecked, accent when checked)
- Horizontal rules: thin grey line, generous vertical margin
- Images: `max-width: 100%`, subtle border-radius (4px), no border
- Inline code: subtle grey background, no border

#### `webview/tailwind.config.js` — update
Add typography plugin overrides to match our monochrome design. Override all `--tw-prose-*` variables to use VS Code theme vars with grey fallbacks.

**Extension side updates:**

#### `src/preview-provider.ts` — update
- Parse markdown for image references (regex: `!\[.*?\]\((.*?)\)`)
- Resolve relative paths against the markdown file's directory
- Convert each to webview URI via `webview.asWebviewUri()`
- Send `imageUriMap` alongside content in the `init` message
- Set `localResourceRoots` to include workspace folders + markdown file directory

**Validation:** Open a markdown file with headings, lists, tables, blockquotes, images, links, task lists, horizontal rules. All render correctly. Theme switches (light/dark) work. Local images display.

---

### Step 4: Live Preview Updates

**Goal:** Preview updates in real-time as user edits the markdown file in another tab.

**Extension side updates:**

#### `src/preview-provider.ts` — update
- Register `workspace.onDidChangeTextDocument` listener filtered to the document URI
- Debounce updates (300ms) — use a simple `setTimeout` / `clearTimeout` pattern
- On change: re-read content, re-parse frontmatter, re-generate image URI map, send `contentUpdate` message
- Register `workspace.createFileSystemWatcher` for external changes (file changed outside VS Code)

#### `src/preview-panel.ts` — update
- Same debounced update logic for the side-by-side panel
- Track the source document URI
- Dispose watcher when panel closes

**Webview side updates:**

#### `webview/src/App.tsx` — update
- Handle `contentUpdate` message: update content state, trigger re-render
- **Scroll position preservation**: before re-render, save `scrollTop`; after render, restore it (use `useRef` + `useLayoutEffect`)

**Validation:** Open .md file and preview side by side. Type in the editor → preview updates after 300ms debounce. Scroll position preserved. Edit file externally (e.g., `echo "new line" >> file.md`) → preview updates.

---

### Step 5: Syntax Highlighting (Shiki)

**Goal:** Fenced code blocks render with VS Code-quality syntax highlighting.

**Install:**
```
cd webview && npm install shiki
```

**Create:**

#### `webview/src/components/CodeBlock.tsx`
Custom `code` component for react-markdown's `components` prop:
- Detect fenced code blocks (has `className` like `language-typescript`)
- On first code block mount: lazy-load shiki via `import('shiki')`
- Detect theme from `document.body.dataset.vscodeThemeKind` → select `github-dark` / `github-light`
- Use `shiki.codeToHtml(code, { lang, theme })` → render via `dangerouslySetInnerHTML`
- While shiki loads: render plain `<pre><code>` with grey background (no flash, no spinner)
- Cache the shiki highlighter instance (create once, reuse)

#### `webview/src/styles/code.css`
- Code block container: subtle grey background, border-radius 6px, padding 16px
- Language label: small grey text in top-right corner (only on hover, fade in)
- Copy button: small icon in top-right corner (only on hover, uses grey, accent on hover)
- Horizontal scroll for long lines, thin scrollbar
- Line numbers: optional, off by default, grey color

**Update `webview/src/components/MarkdownRenderer.tsx`:**
- Pass `components={{ code: CodeBlock }}` to ReactMarkdown

**Validation:** Open markdown with TypeScript, Python, JSON, bash, Rust code blocks. All highlight correctly. Theme matches VS Code editor. Switch themes → highlighting updates. Copy button works.

---

### Step 6: Mermaid Diagrams

**Goal:** Mermaid code blocks render as SVG diagrams.

**Install:**
```
cd webview && npm install mermaid
```

**Create:**

#### `webview/src/components/MermaidBlock.tsx`
- Replaces code blocks where `lang === 'mermaid'`
- On mount: check if mermaid is loaded; if not, lazy-load via `import('mermaid')`
- Initialize mermaid with `{ startOnLoad: false, theme: 'dark' | 'default' }` based on VS Code theme
- Call `mermaid.render(uniqueId, source)` → returns `{ svg }` string
- Render SVG via `dangerouslySetInnerHTML`
- While loading: show the raw mermaid source in a grey code block (no spinner)
- Error handling: if mermaid parse fails, show source with a subtle red-ish error indicator below

**Update `webview/vite.config.ts`:**
- Add `build.rollupOptions.output.manualChunks` to bundle mermaid as a single chunk (prevents dynamic import CSP issues)

**Update `webview/src/components/CodeBlock.tsx`:**
- Check if language is `mermaid` → delegate to `MermaidBlock` instead of shiki

**Styling:**
- Mermaid SVGs: centered, max-width 100%, auto margins
- Dark theme: mermaid `theme: 'dark'` with transparent background
- Light theme: mermaid `theme: 'default'` with transparent background
- No border or frame around diagrams — seamless

**Validation:** Open markdown with various mermaid diagrams (flowchart, sequence, class, gantt, pie). All render as SVGs. Theme switching updates diagram colors. Invalid mermaid syntax shows graceful error.

---

### Step 7: Math Rendering (KaTeX)

**Goal:** LaTeX math expressions render inline and in display blocks.

**Install:**
```
cd webview && npm install remark-math rehype-katex katex
```

**Update `webview/src/components/MarkdownRenderer.tsx`:**
- Add `remarkMath` to `remarkPlugins` array
- Add `rehypeKatex` to `rehypePlugins` array (lazy-loaded)
- Lazy loading strategy: scan content for `$` or `$$` before adding katex plugin

**KaTeX CSS:**
- Import `katex/dist/katex.min.css` — but lazy-load it (only inject `<link>` when math is detected)
- Alternative: include KaTeX CSS in the Vite build (it's ~25kB compressed, acceptable)

**Styling:**
- Display math: centered, generous vertical margin
- Inline math: natural flow with surrounding text
- Math color: inherits from body foreground (monochrome)

**Validation:** Test inline math `$E = mc^2$`, display math `$$\int_0^\infty$$`, matrices, fractions, Greek letters.

---

### Step 8: Frontmatter & Table of Contents

**Goal:** Optional frontmatter banner and auto-generated TOC.

**Create:**

#### `webview/src/components/FrontmatterBanner.tsx`
- Renders parsed YAML frontmatter as a subtle banner above content
- Monochrome design: thin top border in grey, light grey background, small text
- Shows key fields: title, date, author, tags
- Tags rendered as small grey pills (not colored)
- Hidden by default; shown via `charlie-md.preview.showFrontmatter` setting (sent in init message)

#### `webview/src/components/TableOfContents.tsx`
- Auto-generated from heading nodes in the markdown AST
- Fixed position on the right side (if viewport > 1200px), otherwise hidden
- Minimal: grey text, no background, no border
- Active heading indicator: thin left border in `#DC6C40` accent
- Smooth scroll-to-heading on click
- Headings indented by level (h2 base, h3 indented, h4 more)
- Hidden by default; toggled via setting or toolbar button

#### `webview/src/components/Toolbar.tsx`
- **Invisible by default** — appears on hover at top of preview (absolute positioned, fade in 150ms)
- Transparent background with subtle blur backdrop
- Contains: TOC toggle icon, settings gear (future), export PDF button (Phase 2, greyed out for now)
- Icons in grey, accent on hover
- Thin, minimal — 36px height max

**Extension side:**
- Send settings values (`showFrontmatter`, `showTableOfContents`, `maxWidth`, `fontSize`, `lineHeight`) in `init` message
- Listen for `workspace.onDidChangeConfiguration` → send updated settings to webview

**Validation:** Open a markdown file with YAML frontmatter. Banner appears (if setting enabled). TOC appears for files with headings. Click TOC heading → scrolls to that section. Toolbar appears on hover.

---

### Step 9: Polish & Edge Cases

**Goal:** Production-quality preview with all edge cases handled.

**Tasks:**

1. **Error boundary**: Wrap `MarkdownRenderer` in a React error boundary. On crash, show a clean error message (grey text, no red) with the raw markdown as fallback.

2. **Empty file**: Show a subtle centered message: "Empty document" in grey italic.

3. **Large file warning**: If content > 500KB, show a notice: "Large file — rendering may be slow". Still render (don't block).

4. **Scroll position**: On `contentUpdate`, preserve scroll position (save before render, restore after). Use `requestAnimationFrame` for timing.

5. **Theme change handling**: Listen for `window.matchMedia('(prefers-color-scheme: dark)')` and `MutationObserver` on `document.body` for `data-vscode-theme-kind` changes. Re-initialize shiki/mermaid with new theme.

6. **Link handling**: External links → send `openLink` message to extension → `vscode.env.openExternal(uri)`. Anchor links → smooth scroll within preview. Relative `.md` links → send to extension → open that file's preview.

7. **retainContextWhenHidden**: Already set in provider — verify state persists when tab is hidden and re-shown.

8. **Extension icon**: Create or source a simple monochrome markdown icon with the orange accent. 128x128 PNG.

9. **Keyboard shortcuts**: Ensure `Cmd+Shift+V` / `Ctrl+Shift+V` works and doesn't conflict with VS Code's built-in preview (our command runs when focused on a markdown file).

10. **Dispose cleanup**: All listeners, watchers, and subscriptions properly disposed when preview closes.

**Validation:** Full test with a complex markdown file containing:
- YAML frontmatter
- All heading levels (h1-h6)
- Paragraphs, bold, italic, strikethrough
- Ordered and unordered lists (nested)
- Task lists
- GFM tables
- Blockquotes (nested)
- Fenced code blocks in 5+ languages
- Mermaid diagrams (3+ types)
- Math (inline + display)
- Local images (relative paths)
- Remote images (https)
- Links (external, anchor, relative .md)
- Horizontal rules
- HTML (should pass through safely)

---

## File Creation Order (for implementing agents)

```
Step 1 — Scaffold:
  package.json
  tsconfig.json
  .gitignore
  .vscodeignore
  src/extension.ts
  src/types.ts
  src/utils.ts

Step 2 — Webview Shell:
  webview/package.json
  webview/tsconfig.json
  webview/vite.config.ts
  webview/postcss.config.js
  webview/tailwind.config.js
  webview/src/main.tsx
  webview/src/App.tsx
  webview/src/vscode.ts
  webview/src/types.ts
  src/preview-provider.ts
  src/preview-panel.ts

Step 3 — Markdown Rendering:
  webview/src/components/MarkdownRenderer.tsx
  webview/src/styles/preview.css
  webview/src/styles/markdown.css
  (update) webview/tailwind.config.js
  (update) src/preview-provider.ts

Step 4 — Live Updates:
  (update) src/preview-provider.ts
  (update) src/preview-panel.ts
  (update) webview/src/App.tsx

Step 5 — Syntax Highlighting:
  webview/src/components/CodeBlock.tsx
  webview/src/styles/code.css
  (update) webview/src/components/MarkdownRenderer.tsx

Step 6 — Mermaid:
  webview/src/components/MermaidBlock.tsx
  (update) webview/vite.config.ts
  (update) webview/src/components/CodeBlock.tsx

Step 7 — Math:
  (update) webview/src/components/MarkdownRenderer.tsx

Step 8 — Frontmatter & TOC:
  webview/src/components/FrontmatterBanner.tsx
  webview/src/components/TableOfContents.tsx
  webview/src/components/Toolbar.tsx

Step 9 — Polish:
  (updates across multiple files)
```

---

## Testing Markdown Document

Create `docs/test.md` with comprehensive content exercising every feature. This serves as both a development test fixture and a demo document.
