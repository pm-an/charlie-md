# Phase 2: PDF Export — Implementation Plan

## Overview

Export the rendered markdown preview to a continuous single-page PDF using `puppeteer-core`. Whatever the user sees in the preview tab is exactly what ends up in the PDF — mermaid diagrams, syntax-highlighted code, images, tables, math, frontmatter.

## Architecture

```
User clicks "Export to PDF" (toolbar button or Cmd+Shift+E)
  │
  ▼
Webview serializes the fully-rendered DOM
  ├── All mermaid diagrams already rendered as inline SVG
  ├── All shiki highlights already in the DOM
  └── Strips toolbar, scrollbar styles, webview-only elements
  │
  ▼
Webview sends { type: 'exportHtml', html, title } to extension
  │
  ▼
Extension: PdfExportService.export(html, title, documentUri)
  ├── Find Chrome (user setting → system paths → globalStorage download)
  ├── Process HTML:
  │   ├── Replace vscode-webview resource URIs → file:// URIs
  │   ├── Inject standalone pdf.css (replaces CSS-var-dependent styles)
  │   └── Set viewport meta, remove script tags
  ├── Launch puppeteer-core with found Chrome
  ├── page.setContent(processedHtml)
  ├── page.emulateMediaType('screen')
  ├── Measure scrollHeight for dynamic page height
  ├── page.pdf({ width, height: scrollHeight, printBackground: true })
  ├── Show save dialog (default: same dir, same name .pdf)
  └── Write buffer to disk
```

## Steps

### Step 1: Message Protocol (types)

**Files:** `src/types.ts`, `webview/src/types.ts`

Add to `ExtensionMessage` union:
- `ExportRequestMessage { type: 'exportRequest' }` — extension asks webview to serialize

Add to `WebviewMessage` union:
- `ExportHtmlMessage { type: 'exportHtml'; html: string; title: string }` — webview responds with DOM

### Step 2: Chrome Finder (`src/chrome-finder.ts`)

New file. Tiered detection:
1. `charlie-md.pdf.chromePath` user setting (if non-empty)
2. Platform-specific known paths (macOS, Windows, Linux)
3. `context.globalStoragePath` for previously downloaded Chromium
4. Returns `null` if none found → caller prompts user

### Step 3: PDF Export Service (`src/pdf-export.ts`)

New file. `PdfExportService` class:
- `constructor(context: vscode.ExtensionContext)` — stores context for globalStoragePath
- `export(html, title, documentUri)`:
  - Find Chrome via chrome-finder
  - If not found: prompt to configure or download (future)
  - Process HTML (URI rewriting, CSS injection, script removal)
  - Launch puppeteer with `{ executablePath, headless: true, args: ['--no-sandbox'] }`
  - Create page, set viewport width 794px (A4-width)
  - `page.setContent(html, { waitUntil: 'networkidle0' })`
  - `page.emulateMediaType('screen')`
  - Measure `document.body.scrollHeight`
  - `page.pdf({ width: '210mm', height: scrollHeight + margin, printBackground: true })`
  - Show save dialog, write PDF
  - Cleanup: close browser

### Step 4: PDF Stylesheet (`webview/src/styles/pdf.css`)

Standalone CSS that replaces all `var(--vscode-*)` references with concrete values.
- Light theme: white background, dark text
- Hardcoded colors for code blocks, borders, blockquotes, tables
- Print-optimized: no scrollbars, no hover effects, no transitions
- Preserves the `#DC6C40` accent for links and headings

### Step 5: Extension Wiring (`src/extension.ts`, `src/preview-provider.ts`, `src/preview-panel.ts`)

- Register `charlie-md.exportPdf` command in extension.ts
- Both preview-provider and preview-panel: handle `exportHtml` message → call PdfExportService
- Command handler: find active preview panel, send `exportRequest` to it

### Step 6: Webview Export Logic (`webview/src/App.tsx`)

- Handle `exportRequest` message: serialize DOM and send back
- Serialization: clone document, strip toolbar/scrollbar, capture `outerHTML`
- Send `{ type: 'exportHtml', html, title }` back to extension

### Step 7: Toolbar Activation (`webview/src/components/Toolbar.tsx`)

- Enable the PDF export button (remove `disabled` prop)
- Wire `onClick` to trigger export serialization

### Step 8: Package Manifest (`package.json`)

- Add `puppeteer-core` to dependencies
- Add `--external:puppeteer-core` to esbuild command
- Add `charlie-md.exportPdf` command with keybinding `Cmd+Shift+E`
- Add PDF settings: `charlie-md.pdf.chromePath`, `charlie-md.pdf.margin`, `charlie-md.pdf.width`

### Step 9: Build & Test

- Type check both projects
- Build extension + webview
- Package VSIX
