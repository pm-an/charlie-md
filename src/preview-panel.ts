import * as vscode from 'vscode';
import * as path from 'path';
import matter from 'gray-matter';
import { getWebviewHtml, extractImagePaths, buildImageUriMap, getFrontmatterLineCount } from './utils';
import { ExtensionMessage, WebviewMessage, getPreviewSettings } from './types';
import type { HtmlExportService } from './html-export';

const activePanels = new Map<string, vscode.WebviewPanel>();
const panelDocUris = new Map<string, vscode.Uri>();
let currentHtmlService: HtmlExportService | undefined;

/** Get the document URI for the currently active side-panel, if any. */
export function getActivePanelDocUri(): vscode.Uri | undefined {
  for (const [key, panel] of activePanels) {
    if (panel.active) {
      return panelDocUris.get(key);
    }
  }
  return undefined;
}

export function openPreviewToSide(
  context: vscode.ExtensionContext,
  htmlService: HtmlExportService,
): void {
  currentHtmlService = htmlService;

  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.document.languageId !== 'markdown') {
    vscode.window.showWarningMessage('Charlie MD: No markdown file is active.');
    return;
  }

  const docUri = editor.document.uri;
  const key = docUri.toString();

  // If panel already exists for this file, reveal it
  const existing = activePanels.get(key);
  if (existing) {
    existing.reveal(vscode.ViewColumn.Beside);
    return;
  }

  const panel = vscode.window.createWebviewPanel(
    'charlie-md.sidePreview',
    `Preview: ${path.basename(docUri.fsPath)}`,
    vscode.ViewColumn.Beside,
    {
      enableScripts: true,
      retainContextWhenHidden: true,
      localResourceRoots: [
        vscode.Uri.joinPath(context.extensionUri, 'webview', 'dist'),
        ...(vscode.workspace.workspaceFolders?.map((f) => f.uri) ?? []),
        vscode.Uri.file(path.dirname(docUri.fsPath)),
      ],
    },
  );

  activePanels.set(key, panel);
  panelDocUris.set(key, docUri);

  panel.webview.html = getWebviewHtml(panel.webview, context.extensionUri);

  const postMessage = (msg: ExtensionMessage) => panel.webview.postMessage(msg);

  // Cache image URI map — only rebuild when image references change
  let cachedImagePaths: string[] = [];
  let cachedImageUriMap: Record<string, string> = {};
  const markdownDir = path.dirname(docUri.fsPath);

  const sendContent = async (type: 'init' | 'contentUpdate') => {
    const doc = vscode.workspace.textDocuments.find(
      (d) => d.uri.toString() === key,
    );
    let raw: string;
    if (doc) {
      raw = doc.getText();
    } else {
      const bytes = await vscode.workspace.fs.readFile(docUri);
      raw = Buffer.from(bytes).toString('utf-8');
    }
    const parsed = matter(raw);

    // Only rebuild image URI map when image paths change
    const imagePaths = extractImagePaths(parsed.content);
    const pathsKey = imagePaths.join('\0');
    if (pathsKey !== cachedImagePaths.join('\0')) {
      cachedImagePaths = imagePaths;
      cachedImageUriMap = buildImageUriMap(panel.webview, markdownDir, imagePaths);
    }

    const fmLineCount = getFrontmatterLineCount(raw, parsed.content);

    if (type === 'init') {
      postMessage({
        type: 'init',
        content: parsed.content,
        uri: key,
        frontmatter: parsed.data,
        imageUriMap: cachedImageUriMap,
        settings: getPreviewSettings(),
        frontmatterLineCount: fmLineCount,
      });
    } else {
      postMessage({
        type: 'contentUpdate',
        content: parsed.content,
        frontmatter: parsed.data,
        imageUriMap: cachedImageUriMap,
        frontmatterLineCount: fmLineCount,
      });
    }
  };

  // Handle messages
  const subs: vscode.Disposable[] = [];

  subs.push(
    panel.webview.onDidReceiveMessage(async (msg: WebviewMessage) => {
      switch (msg.type) {
        case 'ready':
          sendContent('init');
          break;
        case 'openLink':
          if (msg.href.startsWith('http://') || msg.href.startsWith('https://')) {
            vscode.env.openExternal(vscode.Uri.parse(msg.href));
          }
          break;
        case 'openInBrowser':
          if (currentHtmlService) {
            await currentHtmlService.openInBrowser(docUri);
          }
          break;
        case 'editContent': {
          const doc = vscode.workspace.textDocuments.find(
            (d) => d.uri.toString() === key,
          );
          if (!doc) break;
          const raw = doc.getText();
          const parsed = matter(raw);
          const fmOffset = getFrontmatterLineCount(raw, parsed.content);
          const fileStart = msg.startLine + fmOffset;
          const fileEnd = msg.endLine + fmOffset;
          const edit = new vscode.WorkspaceEdit();
          const startPos = new vscode.Position(fileStart - 1, 0);
          const endLine = doc.lineAt(fileEnd - 1);
          const endPos = new vscode.Position(fileEnd - 1, endLine.text.length);
          edit.replace(docUri, new vscode.Range(startPos, endPos), msg.newText);
          await vscode.workspace.applyEdit(edit);
          break;
        }
        case 'error':
          vscode.window.showErrorMessage(`Charlie MD: ${msg.message}`);
          break;
      }
    }),
  );

  // Live updates — editor changes (unsaved edits)
  let debounceTimer: ReturnType<typeof setTimeout> | undefined;
  subs.push(
    vscode.workspace.onDidChangeTextDocument((e) => {
      if (e.document.uri.toString() === key) {
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => sendContent('contentUpdate'), 150);
      }
    }),
  );

  // Live updates — external file changes (save from another tool, git checkout)
  const watcher = vscode.workspace.createFileSystemWatcher(
    new vscode.RelativePattern(
      vscode.Uri.file(path.dirname(docUri.fsPath)),
      path.basename(docUri.fsPath),
    ),
  );
  subs.push(
    watcher.onDidChange(() => sendContent('contentUpdate')),
  );
  subs.push(watcher);

  // Settings changes
  subs.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('charlie-md.preview')) {
        postMessage({ type: 'settingsUpdate', settings: getPreviewSettings() });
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
      postMessage({ type: 'themeChanged', kind });
    }),
  );

  panel.onDidDispose(() => {
    if (debounceTimer) clearTimeout(debounceTimer);
    for (const d of subs) d.dispose();
    activePanels.delete(key);
    panelDocUris.delete(key);
  });
}
