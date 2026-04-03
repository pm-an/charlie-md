# Charlie MD

A seamless markdown preview and browser export extension for VS Code and Cursor.

## Install

Download the latest `.vsix` from [Releases](https://github.com/pm-an/charlie-md/releases), then install it:

```bash
code --install-extension charlie-md-*.vsix
```

Or in VS Code: `Cmd+Shift+P` > **Extensions: Install from VSIX...** and select the downloaded file.

## Features

### Markdown Preview

Open any `.md` file with the Charlie MD renderer for a clean, distraction-free reading experience.

- **GFM support** — tables, task lists, strikethrough, autolinks
- **Syntax highlighting** — powered by Shiki with VS Code-native TextMate grammars, 26+ languages
- **Mermaid diagrams** — flowcharts, sequence diagrams, class diagrams, gantt charts rendered inline
- **YAML frontmatter** — title, author, date, and tags displayed as a clean banner
- **Local images** — relative image paths resolved and displayed correctly
- **Live preview** — updates in real-time as you edit (300ms debounce)
- **Theme-aware** — automatically adapts to your VS Code light/dark/high-contrast theme
- **Scroll preservation** — maintains scroll position during live updates

### Browser Export

Open your rendered markdown as a standalone HTML file in your default browser — perfect for sharing or printing to PDF.

## Usage

### Opening the Preview

- **Reopen With**: Right-click a `.md` file tab > "Reopen Editor With..." > "Charlie MD Preview"
- **Side-by-side**: Use the command palette (`Cmd+Shift+P`) > "Charlie MD: Open Preview to the Side"
- **Keyboard shortcut**: `Cmd+Shift+V` (macOS) / `Ctrl+Shift+V` (Windows/Linux) on any markdown file
- **Editor title button**: Click the preview icon in the top-right of the editor tab bar

### Exporting

Hover over the top-right corner of the preview to reveal the export menu, or use `Cmd+Shift+E` / `Ctrl+Shift+E`.

## Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `charlie-md.preview.fontSize` | `14` | Font size in the preview |
| `charlie-md.preview.lineHeight` | `1.7` | Line height in the preview |
| `charlie-md.preview.maxWidth` | `0` | Max content width in pixels (0 for full width) |
| `charlie-md.preview.showFrontmatter` | `true` | Display YAML frontmatter banner |
| `charlie-md.preview.showTableOfContents` | `false` | Show table of contents sidebar |

## Requirements

- VS Code 1.85+ or Cursor

## Development

```bash
# Install dependencies
npm install

# Build everything
npm run build

# Watch mode
npm run watch

# Type check
npm run typecheck
npm run typecheck:webview

# Package VSIX
npm run package
```

## License

[Unlicense](LICENSE) — public domain. Do whatever you want with it.
