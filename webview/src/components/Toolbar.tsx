import { useState, useRef } from 'react';

interface ToolbarProps {
  onOpenInBrowser: () => void;
}

export default function Toolbar({ onOpenInBrowser }: ToolbarProps) {
  const [hovered, setHovered] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout>>();

  const show = () => {
    clearTimeout(hideTimer.current);
    setHovered(true);
  };

  const hide = () => {
    hideTimer.current = setTimeout(() => setHovered(false), 400);
  };

  return (
    <div
      data-toolbar="true"
      onMouseEnter={show}
      onMouseLeave={hide}
      style={{
        position: 'fixed',
        top: 0,
        right: 0,
        width: '64px',
        height: '48px',
        zIndex: 100,
      }}
    >
      <button
        onClick={onOpenInBrowser}
        title="Open in Browser"
        style={{
          position: 'absolute',
          top: '8px',
          right: '10px',
          width: '32px',
          height: '32px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '6px',
          border: 'none',
          cursor: 'pointer',
          background: 'transparent',
          color: hovered
            ? '#DC6C40'
            : 'var(--vscode-descriptionForeground)',
          opacity: hovered ? 1 : 0,
          transform: hovered ? 'scale(1)' : 'scale(0.8)',
          transition:
            'opacity 150ms ease, transform 150ms ease, color 150ms ease',
        }}
      >
        {/* Globe icon — browser/web */}
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      </button>
    </div>
  );
}
