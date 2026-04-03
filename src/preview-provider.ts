import * as vscode from 'vscode';
import * as path from 'path';
import matter from 'gray-matter';
import { getWebviewHtml, extractImagePaths, buildImageUriMap, getFrontmatterLineCount } from './utils';
import { ExtensionMessage, WebviewMessage, getPreviewSettings } from './types';
import type { HtmlExportService } from './html-export';

class MarkdownDocument implements vscode.CustomDocument {
  constructor(public readonly uri: vscode.Uri) {}
  dispose(): void {}
}

export class MarkdownPreviewProvider
  implements vscode.CustomReadonlyEditorProvider<MarkdownDocument>
{
  public static readonly viewType = 'charlie-md.preview';

  private htmlService: HtmlExportService | undefined;
  private activeEditorPanels = new Map<
    string,
    { panel: vscode.WebviewPanel; documentUri: vscode.Uri }
  >();
  // Cache image URI maps per document to avoid rebuilding on every keystroke
  private imageCache = new Map<string, { paths: string[]; uriMap: Record<string, string> }>();

  constructor(private readonly context: vscode.ExtensionContext) {}

  setHtmlService(service: HtmlExportService): void {
    this.htmlService = service;
  }

  /** Export the active custom editor document to browser (called from command). */
  openInBrowser(): void {
    for (const [, entry] of this.activeEditorPanels) {
      if (entry.panel.active) {
        this.htmlService?.openInBrowser(entry.documentUri);
        return;
      }
    }
    vscode.window.showWarningMessage(
      'Charlie MD: No active preview to export.',
    );
  }

  openCustomDocument(
    uri: vscode.Uri,
    _openContext: vscode.CustomDocumentOpenContext,
    _token: vscode.CancellationToken,
  ): MarkdownDocument {
    return new MarkdownDocument(uri);
  }

  resolveCustomEditor(
    document: MarkdownDocument,
    webviewPanel: vscode.WebviewPanel,
    _token: vscode.CancellationToken,
  ): void {
    const subs: vscode.Disposable[] = [];
    const key = document.uri.toString();

    this.activeEditorPanels.set(key, {
      panel: webviewPanel,
      documentUri: document.uri,
    });

    webviewPanel.webview.options = {
      enableScripts: true,
      localResourceRoots: [
        vscode.Uri.joinPath(this.context.extensionUri, 'webview', 'dist'),
        ...(vscode.workspace.workspaceFolders?.map((f) => f.uri) ?? []),
        vscode.Uri.file(path.dirname(document.uri.fsPath)),
      ],
    };

    webviewPanel.webview.html = getWebviewHtml(
      webviewPanel.webview,
      this.context.extensionUri,
    );

    // Handle messages from webview
    subs.push(
      webviewPanel.webview.onDidReceiveMessage((msg: WebviewMessage) => {
        this.handleMessage(msg, document);
      }),
    );

    // Live updates from editor
    let debounceTimer: ReturnType<typeof setTimeout> | undefined;
    subs.push(
      vscode.workspace.onDidChangeTextDocument((e) => {
        if (e.document.uri.toString() === document.uri.toString()) {
          if (debounceTimer) clearTimeout(debounceTimer);
          debounceTimer = setTimeout(() => {
            this.sendContent(document, webviewPanel, 'contentUpdate');
          }, 150);
        }
      }),
    );

    // External file changes
    const watcher = vscode.workspace.createFileSystemWatcher(
      new vscode.RelativePattern(
        vscode.Uri.file(path.dirname(document.uri.fsPath)),
        path.basename(document.uri.fsPath),
      ),
    );
    subs.push(
      watcher.onDidChange(() => {
        this.sendContent(document, webviewPanel, 'contentUpdate');
      }),
    );
    subs.push(watcher);

    // Settings changes
    subs.push(
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('charlie-md.preview')) {
          this.postMessage(webviewPanel, {
            type: 'settingsUpdate',
            settings: getPreviewSettings(),
          });
        }
      }),
    );

    // Theme changes
    subs.push(
      vscode.window.onDidChangeActiveColorTheme((theme) => {
        const kind =
          theme.kind === vscode.ColorThemeKind.Light
            ? 'light'
            : theme.kind === vscode.ColorThemeKind.HighContrast
              ? 'high-contrast'
              : 'dark';
        this.postMessage(webviewPanel, { type: 'themeChanged', kind });
      }),
    );

    // Cleanup
    webviewPanel.onDidDispose(() => {
      if (debounceTimer) clearTimeout(debounceTimer);
      for (const d of subs) d.dispose();
      this.activeEditorPanels.delete(key);
      this.imageCache.delete(key);
    });
  }

  private async handleMessage(
    msg: WebviewMessage,
    document: MarkdownDocument,
  ): Promise<void> {
    switch (msg.type) {
      case 'ready': {
        const entry = this.activeEditorPanels.get(document.uri.toString());
        if (entry) await this.sendContent(document, entry.panel, 'init');
        break;
      }
      case 'openLink':
        if (msg.href.startsWith('http://') || msg.href.startsWith('https://')) {
          vscode.env.openExternal(vscode.Uri.parse(msg.href));
        } else if (msg.href.endsWith('.md') || msg.href.endsWith('.markdown')) {
          const dir = path.dirname(document.uri.fsPath);
          const target = vscode.Uri.file(path.resolve(dir, msg.href));
          vscode.commands.executeCommand('vscode.open', target);
        }
        break;
      case 'openInBrowser':
        if (this.htmlService) {
          await this.htmlService.openInBrowser(document.uri);
        }
        break;
      case 'editContent': {
        const openDoc = vscode.workspace.textDocuments.find(
          (d) => d.uri.toString() === document.uri.toString(),
        ) || await vscode.workspace.openTextDocument(document.uri);
        const raw = openDoc.getText();
        const parsed = matter(raw);
        const fmOffset = getFrontmatterLineCount(raw, parsed.content);
        const fileStart = msg.startLine + fmOffset;
        const fileEnd = msg.endLine + fmOffset;
        const edit = new vscode.WorkspaceEdit();
        const startPos = new vscode.Position(fileStart - 1, 0);
        const endLine = openDoc.lineAt(fileEnd - 1);
        const endPos = new vscode.Position(fileEnd - 1, endLine.text.length);
        edit.replace(document.uri, new vscode.Range(startPos, endPos), msg.newText);
        await vscode.workspace.applyEdit(edit);
        break;
      }
      case 'error':
        vscode.window.showErrorMessage(`Charlie MD: ${msg.message}`);
        break;
    }
  }

  private async sendContent(
    document: MarkdownDocument,
    panel: vscode.WebviewPanel,
    type: 'init' | 'contentUpdate',
  ): Promise<void> {
    let raw: string;
    // Try to get content from open editor first (for unsaved changes)
    const openDoc = vscode.workspace.textDocuments.find(
      (d) => d.uri.toString() === document.uri.toString(),
    );
    if (openDoc) {
      raw = openDoc.getText();
    } else {
      const bytes = await vscode.workspace.fs.readFile(document.uri);
      raw = Buffer.from(bytes).toString('utf-8');
    }

    const parsed = matter(raw);
    const markdownDir = path.dirname(document.uri.fsPath);
    const imagePaths = extractImagePaths(parsed.content);
    const key = document.uri.toString();

    // Only rebuild image URI map when image paths change
    const cached = this.imageCache.get(key);
    let imageUriMap: Record<string, string>;
    if (cached && cached.paths.join('\0') === imagePaths.join('\0')) {
      imageUriMap = cached.uriMap;
    } else {
      imageUriMap = buildImageUriMap(panel.webview, markdownDir, imagePaths);
      this.imageCache.set(key, { paths: imagePaths, uriMap: imageUriMap });
    }

    const fmLineCount = getFrontmatterLineCount(raw, parsed.content);

    if (type === 'init') {
      this.postMessage(panel, {
        type: 'init',
        content: parsed.content,
        uri: document.uri.toString(),
        frontmatter: parsed.data,
        imageUriMap,
        settings: getPreviewSettings(),
        frontmatterLineCount: fmLineCount,
      });
    } else {
      this.postMessage(panel, {
        type: 'contentUpdate',
        content: parsed.content,
        frontmatter: parsed.data,
        imageUriMap,
        frontmatterLineCount: fmLineCount,
      });
    }
  }

  private postMessage(
    panel: vscode.WebviewPanel,
    message: ExtensionMessage,
  ): void {
    panel.webview.postMessage(message);
  }
}
