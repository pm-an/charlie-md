import * as vscode from 'vscode';

// --- Extension → Webview Messages ---

export interface InitMessage {
  type: 'init';
  content: string;
  uri: string;
  frontmatter: Record<string, unknown>;
  imageUriMap: Record<string, string>;
  settings: PreviewSettings;
  frontmatterLineCount: number;
}

export interface ContentUpdateMessage {
  type: 'contentUpdate';
  content: string;
  frontmatter: Record<string, unknown>;
  imageUriMap: Record<string, string>;
  frontmatterLineCount: number;
}

export interface ThemeChangedMessage {
  type: 'themeChanged';
  kind: 'light' | 'dark' | 'high-contrast';
}

export interface SettingsUpdateMessage {
  type: 'settingsUpdate';
  settings: PreviewSettings;
}

export type ExtensionMessage =
  | InitMessage
  | ContentUpdateMessage
  | ThemeChangedMessage
  | SettingsUpdateMessage;

// --- Webview → Extension Messages ---

export interface ReadyMessage {
  type: 'ready';
}

export interface OpenLinkMessage {
  type: 'openLink';
  href: string;
}

export interface ErrorMessage {
  type: 'error';
  message: string;
}

export interface OpenInBrowserMessage {
  type: 'openInBrowser';
}

export interface EditContentMessage {
  type: 'editContent';
  startLine: number;
  endLine: number;
  newText: string;
}

export type WebviewMessage =
  | ReadyMessage
  | OpenLinkMessage
  | ErrorMessage
  | OpenInBrowserMessage
  | EditContentMessage;

// --- Settings ---

export interface PreviewSettings {
  fontSize: number;
  lineHeight: number;
  maxWidth: number;
  showFrontmatter: boolean;
  showTableOfContents: boolean;
}

export function getPreviewSettings(): PreviewSettings {
  const config = vscode.workspace.getConfiguration('charlie-md.preview');
  return {
    fontSize: config.get<number>('fontSize', 14),
    lineHeight: config.get<number>('lineHeight', 1.7),
    maxWidth: config.get<number>('maxWidth', 0),
    showFrontmatter: config.get<boolean>('showFrontmatter', true),
    showTableOfContents: config.get<boolean>('showTableOfContents', false),
  };
}
