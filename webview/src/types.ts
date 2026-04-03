// --- Extension → Webview Messages ---

export interface PreviewSettings {
  fontSize: number;
  lineHeight: number;
  maxWidth: number;
  showFrontmatter: boolean;
  showTableOfContents: boolean;
}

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
