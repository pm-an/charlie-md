import * as vscode from 'vscode';
import { MarkdownPreviewProvider } from './preview-provider';
import { openPreviewToSide, getActivePanelDocUri } from './preview-panel';
import { HtmlExportService } from './html-export';

export function activate(context: vscode.ExtensionContext): void {
  const provider = new MarkdownPreviewProvider(context);
  const htmlService = new HtmlExportService();

  provider.setHtmlService(htmlService);

  context.subscriptions.push(
    vscode.window.registerCustomEditorProvider(
      MarkdownPreviewProvider.viewType,
      provider,
      { webviewOptions: { retainContextWhenHidden: true } },
    ),
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('charlie-md.openPreview', () => {
      openPreviewToSide(context, htmlService);
    }),
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('charlie-md.openInBrowser', () => {
      // Try side-panel first (has known document URI), then custom editor
      const panelUri = getActivePanelDocUri();
      if (panelUri) {
        htmlService.openInBrowser(panelUri);
      } else {
        provider.openInBrowser();
      }
    }),
  );

  console.log('Charlie MD activated');
}

export function deactivate(): void {}
