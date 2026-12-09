import React from 'react';

interface LogoProps {
  className?: string;
  showText?: boolean;
  lightText?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ className = '', showText = true, lightText = false }) => {
  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 shadow-md shadow-blue-500/20">
        {/* Magnifying glass + Location pin */}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-5 w-5 text-white"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="10.5" cy="10.5" r="7.5" />
          <path d="M21 21l-4.8-4.8" />
          <path
            d="M10.5 6.8a2.2 2.2 0 0 0-2.2 2.2c0 1.6 2.2 3.8 2.2 3.8s2.2-2.2 2.2-3.8a2.2 2.2 0 0 0-2.2-2.2z"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      </div>
      {showText && (
        <div className="leading-tight">
          <span
            className={`block text-sm font-bold tracking-tight ${
              lightText ? 'text-white' : 'text-slate-900 dark:text-white'
            }`}
          >
            Lost &amp; Found Detective
          </span>
          <span className="block text-[10px] font-medium text-blue-500 dark:text-blue-400">
            Multi-Agent Campus AI
          </span>
        </div>
      )}
    </div>
  );
};
