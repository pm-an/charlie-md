import { memo, useMemo, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSourcePositions from '../plugins/rehype-source-positions';
import CodeBlock from './CodeBlock';
import '../styles/code.css';

interface MarkdownRendererProps {
  content: string;
  imageUriMap: Record<string, string>;
  onLinkClick: (href: string) => void;
}

export default memo(function MarkdownRenderer({
  content,
  imageUriMap,
  onLinkClick,
}: MarkdownRendererProps) {
  const remarkPlugins = useMemo(() => [remarkGfm], []);
  const rehypePlugins = useMemo(() => [rehypeSourcePositions], []);

  const urlTransform = useCallback(
    (url: string) => {
      // Rewrite local image paths using the URI map from extension
      if (imageUriMap[url]) {
        return imageUriMap[url];
      }
      return url;
    },
    [imageUriMap],
  );

  const components = useMemo(
    () => ({
      code: CodeBlock,
      a: ({
        href,
        children,
        ...props
      }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => {
        const handleClick = (e: React.MouseEvent) => {
          e.preventDefault();
          if (href) {
            if (href.startsWith('#')) {
              // Anchor link - smooth scroll
              const el = document.getElementById(href.slice(1));
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            } else {
              onLinkClick(href);
            }
          }
        };
        return (
          <a href={href} onClick={handleClick} {...props}>
            {children}
          </a>
        );
      },
      input: ({
        type,
        checked,
        ...props
      }: React.InputHTMLAttributes<HTMLInputElement>) => {
        if (type === 'checkbox') {
          return (
            <input
              type="checkbox"
              checked={checked}
              disabled
              className="task-checkbox"
              {...props}
            />
          );
        }
        return <input type={type} checked={checked} {...props} />;
      },
    }),
    [onLinkClick],
  );

  return (
    <article className="prose max-w-none">
      <ReactMarkdown
        remarkPlugins={remarkPlugins}
        rehypePlugins={rehypePlugins}
        urlTransform={urlTransform}
        components={components}
      >
        {content}
      </ReactMarkdown>
    </article>
  );
});
