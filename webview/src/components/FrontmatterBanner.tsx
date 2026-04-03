import { memo } from 'react';

interface FrontmatterBannerProps {
  frontmatter: Record<string, unknown>;
}

export default memo(function FrontmatterBanner({
  frontmatter,
}: FrontmatterBannerProps) {
  if (Object.keys(frontmatter).length === 0) return null;

  const title = frontmatter.title as string | undefined;
  const date = frontmatter.date as string | undefined;
  const author = frontmatter.author as string | undefined;
  const tags = frontmatter.tags as string[] | undefined;

  // Don't show banner if only unknown/non-display keys
  if (!title && !date && !author && !tags) {
    return null;
  }

  return (
    <div
      className="mb-6 pb-4"
      style={{ borderBottom: '1px solid var(--vscode-panel-border)' }}
    >
      {title && (
        <h1
          className="text-2xl font-semibold mb-1"
          style={{
            color: 'var(--vscode-editor-foreground)',
            border: 'none',
            padding: 0,
            margin: 0,
          }}
        >
          {title}
        </h1>
      )}
      <div className="flex flex-wrap items-center gap-3 mt-2">
        {author && (
          <span
            className="text-sm"
            style={{ color: 'var(--vscode-descriptionForeground)' }}
          >
            {author}
          </span>
        )}
        {date && (
          <span
            className="text-sm"
            style={{ color: 'var(--vscode-descriptionForeground)' }}
          >
            {String(date)}
          </span>
        )}
      </div>
      {tags && tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {tags.map((tag) => (
            <span
              key={tag}
              className="text-xs px-2 py-0.5 rounded-full"
              style={{
                background: 'var(--vscode-textCodeBlock-background)',
                color: 'var(--vscode-descriptionForeground)',
              }}
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
});
