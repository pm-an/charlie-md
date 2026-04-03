import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import matter from 'gray-matter';
import { renderMarkdown } from './markdown-renderer';
import { buildExportDocument } from './export-template';
import { getPreviewSettings } from './types';

export class HtmlExportService {
  /**
   * Read the markdown file, render to HTML server-side,
   * write to a temp file, and open in the default browser.
   */
  async openInBrowser(documentUri: vscode.Uri): Promise<void> {
    try {
      // Read source — prefer unsaved editor buffer, fall back to disk
      let raw: string;
      const openDoc = vscode.workspace.textDocuments.find(
        (d) => d.uri.toString() === documentUri.toString(),
      );
      if (openDoc) {
        raw = openDoc.getText();
      } else {
        const bytes = await vscode.workspace.fs.readFile(documentUri);
        raw = Buffer.from(bytes).toString('utf-8');
      }

      const parsed = matter(raw);
      const settings = getPreviewSettings();

      const title =
        (parsed.data.title as string) ||
        path.basename(documentUri.fsPath, path.extname(documentUri.fsPath));

      // Server-side markdown → HTML
      const bodyHtml = renderMarkdown(parsed.content);

      // Build self-contained HTML document
      const fullHtml = buildExportDocument({
        title,
        bodyHtml,
        documentUri,
        frontmatter: parsed.data,
        showFrontmatter: settings.showFrontmatter,
      });

      // Write to temp file and open in browser
      const safeName = title.replace(/[^a-zA-Z0-9\-_]/g, '_').slice(0, 50) || 'document';
      const tmpDir = path.join(os.tmpdir(), 'charlie-md');
      if (!fs.existsSync(tmpDir)) {
        fs.mkdirSync(tmpDir, { recursive: true });
      }
      const tmpFile = path.join(tmpDir, `${safeName}.html`);
      fs.writeFileSync(tmpFile, fullHtml, 'utf-8');
      await vscode.env.openExternal(vscode.Uri.file(tmpFile));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to open in browser';
      vscode.window.showErrorMessage(`Charlie MD: ${msg}`);
    }
  }
}
