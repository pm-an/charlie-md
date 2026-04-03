import * as vscode from 'vscode';
import * as crypto from 'crypto';

export function getNonce(): string {
  return crypto.randomBytes(16).toString('hex');
}

export function getWebviewHtml(
  webview: vscode.Webview,
  extensionUri: vscode.Uri,
): string {
  const nonce = getNonce();

  const scriptUri = webview.asWebviewUri(
    vscode.Uri.joinPath(extensionUri, 'webview', 'dist', 'main.js'),
  );
  const styleUri = webview.asWebviewUri(
    vscode.Uri.joinPath(extensionUri, 'webview', 'dist', 'main.css'),
  );

  const csp = [
    `default-src 'none'`,
    `img-src ${webview.cspSource} https: data:`,
    `script-src 'nonce-${nonce}'`,
    `style-src ${webview.cspSource} 'unsafe-inline'`,
    `font-src ${webview.cspSource}`,
  ].join('; ');

  return `<!DOCTYPE html>
<html lang="en" style="height: 100%; overflow: hidden;">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <link href="${styleUri.toString()}" rel="stylesheet">
  <title>Charlie MD</title>
  <style>html, body, #root { height: 100%; margin: 0; padding: 0; }</style>
</head>
<body>
  <div id="root"></div>
  <script nonce="${nonce}" src="${scriptUri.toString()}"></script>
</body>
</html>`;
}

export function getFrontmatterLineCount(raw: string, content: string): number {
  if (!content) return 0;
  const idx = raw.indexOf(content);
  if (idx <= 0) return 0;
  let count = 0;
  for (let i = 0; i < idx; i++) {
    if (raw[i] === '\n') count++;
  }
  return count;
}

export function extractImagePaths(markdown: string): string[] {
  const imageRegex = /!\[.*?\]\(([^)]+)\)/g;
  const paths: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = imageRegex.exec(markdown)) !== null) {
    const src = match[1].trim();
    // Skip absolute URLs and data URIs
    if (!src.startsWith('http://') && !src.startsWith('https://') && !src.startsWith('data:')) {
      paths.push(src);
    }
  }
  return paths;
}

export function buildImageUriMap(
  webview: vscode.Webview,
  markdownDir: string,
  imagePaths: string[],
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const relPath of imagePaths) {
    const absUri = vscode.Uri.joinPath(vscode.Uri.file(markdownDir), relPath);
    map[relPath] = webview.asWebviewUri(absUri).toString();
  }
  return map;
}
