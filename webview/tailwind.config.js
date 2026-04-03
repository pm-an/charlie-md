/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: 'var(--vscode-editor-background)',
        foreground: 'var(--vscode-editor-foreground)',
        border: 'var(--vscode-panel-border)',
        muted: {
          DEFAULT: 'var(--vscode-descriptionForeground)',
          bg: 'var(--vscode-textBlockQuote-background)',
        },
        'code-block': 'var(--vscode-textCodeBlock-background)',
        link: 'var(--vscode-textLink-foreground)',
        accent: {
          DEFAULT: '#DC6C40',
          light: '#E8896A',
          dark: '#B85A35',
          muted: 'rgba(220, 108, 64, 0.15)',
        },
      },
      fontFamily: {
        sans: [
          'var(--vscode-font-family)',
          '-apple-system',
          'BlinkMacSystemFont',
          'sans-serif',
        ],
        mono: [
          'var(--vscode-editor-font-family)',
          'Menlo',
          'Monaco',
          'Courier New',
          'monospace',
        ],
      },
      typography: {
        DEFAULT: {
          css: {
            '--tw-prose-body': 'var(--vscode-editor-foreground)',
            '--tw-prose-headings': 'var(--vscode-editor-foreground)',
            '--tw-prose-lead': 'var(--vscode-editor-foreground)',
            '--tw-prose-links': '#DC6C40',
            '--tw-prose-bold': 'var(--vscode-editor-foreground)',
            '--tw-prose-counters': 'var(--vscode-descriptionForeground)',
            '--tw-prose-bullets': 'var(--vscode-descriptionForeground)',
            '--tw-prose-hr': 'var(--vscode-panel-border)',
            '--tw-prose-quotes': 'var(--vscode-editor-foreground)',
            '--tw-prose-quote-borders': 'var(--vscode-panel-border)',
            '--tw-prose-captions': 'var(--vscode-descriptionForeground)',
            '--tw-prose-code': 'var(--vscode-editor-foreground)',
            '--tw-prose-pre-code': 'var(--vscode-editor-foreground)',
            '--tw-prose-pre-bg': 'var(--vscode-textCodeBlock-background)',
            '--tw-prose-th-borders': 'var(--vscode-panel-border)',
            '--tw-prose-td-borders': 'var(--vscode-panel-border)',
            maxWidth: 'none',
            lineHeight: '1.7',
            a: {
              color: '#DC6C40',
              textDecoration: 'none',
              '&:hover': {
                textDecoration: 'underline',
              },
            },
            h1: {
              fontWeight: '600',
              borderBottom: '1px solid var(--vscode-panel-border)',
              paddingBottom: '0.3em',
            },
            h2: {
              fontWeight: '600',
              borderBottom: '1px solid var(--vscode-panel-border)',
              paddingBottom: '0.3em',
            },
            h3: { fontWeight: '600' },
            h4: { fontWeight: '600' },
            code: {
              backgroundColor: 'var(--vscode-textCodeBlock-background)',
              padding: '0.125rem 0.375rem',
              borderRadius: '0.25rem',
              fontWeight: 'normal',
              fontSize: '0.875em',
            },
            'code::before': { content: 'none' },
            'code::after': { content: 'none' },
            pre: {
              backgroundColor: 'var(--vscode-textCodeBlock-background)',
              borderRadius: '0.375rem',
              padding: '1rem',
            },
            blockquote: {
              borderLeftColor: 'var(--vscode-panel-border)',
              fontStyle: 'normal',
              backgroundColor: 'transparent',
            },
            table: {
              fontSize: '0.875em',
            },
            th: {
              fontWeight: '600',
              borderBottomWidth: '1px',
              borderColor: 'var(--vscode-panel-border)',
            },
            td: {
              borderBottomWidth: '1px',
              borderColor: 'var(--vscode-panel-border)',
            },
            img: {
              borderRadius: '4px',
            },
            hr: {
              borderColor: 'var(--vscode-panel-border)',
            },
          },
        },
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
};
