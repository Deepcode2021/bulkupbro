import React from 'react';

export function BrandMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="8"
        fill="#202320"
        stroke="#2E332E"
        strokeWidth="1.5"
      />
      <rect x="7" y="18" width="4" height="7" rx="1.5" fill="#969B94" />
      <rect x="14" y="13" width="4" height="12" rx="1.5" fill="#B7F36B" fillOpacity="0.65" />
      <rect x="21" y="7" width="4" height="18" rx="1.5" fill="#B7F36B" />
    </svg>
  );
}
