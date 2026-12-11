import type { ReactNode } from 'react'

const paths: Record<string, ReactNode> = {
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15l4.5 4.5" />
    </>
  ),
  inbox: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="3" />
      <path d="M4 13h4.5l1 2h5l1-2H20" />
    </>
  ),
  upcoming: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="3" />
      <path d="M4 9.5h16" />
      <path d="M8 13.5h.01M12 13.5h.01M16 13.5h.01M8 16.5h.01M12 16.5h.01" strokeWidth="2.2" />
    </>
  ),
  filters: (
    <>
      <rect x="4.5" y="4.5" width="6" height="6" rx="2" />
      <rect x="13.5" y="4.5" width="6" height="6" rx="2" />
      <rect x="4.5" y="13.5" width="6" height="6" rx="2" />
      <rect x="13.5" y="13.5" width="6" height="6" rx="2" />
    </>
  ),
  reporting: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M7 14l3-4 3 5 2-3h2" />
    </>
  ),
  hash: <path d="M9.5 4.5l-2 15M16.5 4.5l-2 15M5 9h15M4 15h15" />,
  filter: <path d="M12 4.5c3 3.6 5 6.6 5 9.2a5 5 0 01-10 0c0-2.6 2-5.6 5-9.2z" />,
  projects: (
    <>
      <path d="M4 8a2 2 0 012-2h4l2 2h6a2 2 0 012 2v7a2 2 0 01-2 2H6a2 2 0 01-2-2z" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  edit: (
    <>
      <path d="M15.5 5.5l3 3L9 18H6v-3z" />
      <path d="M13.5 7.5l3 3" />
    </>
  ),
  calendar: (
    <>
      <rect x="5" y="5" width="14" height="14" rx="3" />
      <path d="M5 9.5h14" />
    </>
  ),
  more: (
    <>
      <circle cx="6" cy="12" r="1.3" fill="currentColor" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" />
      <circle cx="18" cy="12" r="1.3" fill="currentColor" />
    </>
  ),
  chevronDown: <path d="M7 10l5 5 5-5" />,
  chevronUp: <path d="M7 14l5-5 5 5" />,
  chevronRight: <path d="M10 7l5 5-5 5" />,
  chevronLeft: <path d="M14 7l-5 5 5 5" />,
  display: (
    <>
      <rect x="4.5" y="4.5" width="15" height="15" rx="3" />
      <path d="M8 9h8M8 12h8M8 15h5" />
    </>
  ),
  checkCircle: (
    <>
      <circle cx="12" cy="12" r="7.5" />
      <path d="M9 12.2l2 2 4-4.2" />
    </>
  ),
  check: <path d="M6 12.5l4 4 8-8.5" />,
  trash: (
    <>
      <path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" />
      <path d="M10.5 10.5v5M13.5 10.5v5" />
    </>
  ),
  archive: (
    <>
      <rect x="4" y="5" width="16" height="4" rx="1.5" />
      <path d="M5.5 9v8a2 2 0 002 2h9a2 2 0 002-2V9M10 13h4" />
    </>
  ),
  unarchive: (
    <>
      <rect x="4" y="5" width="16" height="4" rx="1.5" />
      <path d="M5.5 9v8a2 2 0 002 2h9a2 2 0 002-2V9M12 17v-5M9.5 14l2.5-2.5 2.5 2.5" />
    </>
  ),
  heart: <path d="M12 19s-7-4.4-7-9.3A3.8 3.8 0 0112 7.5a3.8 3.8 0 017 2.2C19 14.6 12 19 12 19z" />,
  heartFilled: <path d="M12 19s-7-4.4-7-9.3A3.8 3.8 0 0112 7.5a3.8 3.8 0 017 2.2C19 14.6 12 19 12 19z" fill="currentColor" />,
  repeat: (
    <>
      <path d="M6 11V9.5A2.5 2.5 0 018.5 7H18M15.5 4.5L18 7l-2.5 2.5" />
      <path d="M18 13v1.5a2.5 2.5 0 01-2.5 2.5H6M8.5 19.5L6 17l2.5-2.5" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="2.8" />
      <path d="M12 4l1.4 2.2 2.6-.5.7 2.5 2.4 1.1-.9 2.5.9 2.5-2.4 1.1-.7 2.5-2.6-.5L12 20l-1.4-2.2-2.6.5-.7-2.5-2.4-1.1.9-2.5-.9-2.5 2.4-1.1.7-2.5 2.6.5z" />
    </>
  ),
  sync: (
    <>
      <path d="M18.5 10A6.7 6.7 0 006.2 8.5M5.5 14a6.7 6.7 0 0012.3 1.5" />
      <path d="M6 5v3.5h3.5M18 19v-3.5h-3.5" />
    </>
  ),
  close: <path d="M7 7l10 10M17 7L7 17" />,
  above: <path d="M12 18V7M8 10.5L12 6.5l4 4M6 4.5h12" />,
  below: <path d="M12 6v11M8 13.5l4 4 4-4M6 19.5h12" />,
  move: (
    <>
      <path d="M4.5 12h10M11 8.5l3.5 3.5-3.5 3.5" />
      <path d="M13 5h4a2 2 0 012 2v10a2 2 0 01-2 2h-4" />
    </>
  ),
  duplicate: (
    <>
      <rect x="8" y="8" width="11" height="11" rx="2.5" />
      <path d="M16 8V6.5A1.5 1.5 0 0014.5 5h-8A1.5 1.5 0 005 6.5v8A1.5 1.5 0 006.5 16H8" />
    </>
  ),
  copy: (
    <>
      <path d="M10.5 13.5a3.5 3.5 0 005 0l2.5-2.5a3.5 3.5 0 00-5-5l-1 1" />
      <path d="M13.5 10.5a3.5 3.5 0 00-5 0L6 13a3.5 3.5 0 005 5l1-1" />
    </>
  ),
  flag: <path d="M6.5 20V5M6.5 5.5c4-2 7 2 11 0v8c-4 2-7-2-11 0" />,
  flagFilled: <path d="M6.5 20V5M6.5 5.5c4-2 7 2 11 0v8c-4 2-7-2-11 0z" fill="currentColor" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="7.5" />
      <path d="M12 8v4.5l3 1.5" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 4v1.5M12 18.5V20M4 12h1.5M18.5 12H20M6.3 6.3l1.1 1.1M16.6 16.6l1.1 1.1M6.3 17.7l1.1-1.1M16.6 7.4l1.1-1.1" />
    </>
  ),
  weekend: (
    <>
      <path d="M6 11V8.5A2.5 2.5 0 018.5 6h7A2.5 2.5 0 0118 8.5V11" />
      <path d="M4.5 12.5a1.5 1.5 0 013 0V14h9v-1.5a1.5 1.5 0 013 0V17a1 1 0 01-1 1h-13a1 1 0 01-1-1zM6.5 18v1.5M17.5 18v1.5" />
    </>
  ),
  nextWeek: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="3" />
      <path d="M4 9.5h16M9 14.5h6M13 12.5l2 2-2 2" />
    </>
  ),
  logout: (
    <>
      <path d="M10 5H7a2 2 0 00-2 2v10a2 2 0 002 2h3M14.5 8.5L18 12l-3.5 3.5M18 12H9.5" />
    </>
  ),
  login: (
    <>
      <path d="M14 5h3a2 2 0 012 2v10a2 2 0 01-2 2h-3M9.5 8.5L13 12l-3.5 3.5M13 12H4.5" />
    </>
  ),
  cloud: <path d="M7.5 18.5a4 4 0 01-.6-8A5.5 5.5 0 0117.6 9a4.8 4.8 0 01-.6 9.5z" />,
  theme: (
    <>
      <path d="M12 4.5a7.5 7.5 0 100 15c1 0 1.5-.7 1.5-1.4 0-1.2-1-1.4-1-2.4 0-.9.7-1.4 1.6-1.4h1.9a3.5 3.5 0 003.5-3.6c0-3.4-3.4-6.2-7.5-6.2z" />
      <circle cx="8.5" cy="11" r=".9" fill="currentColor" />
      <circle cx="11" cy="8" r=".9" fill="currentColor" />
      <circle cx="15" cy="8.5" r=".9" fill="currentColor" />
    </>
  ),
}

export type IconName = keyof typeof paths | 'today'

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={className ? `ic ${className}` : 'ic'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === 'today' ? (
        <>
          <rect x="4" y="5" width="16" height="15" rx="3" />
          <text x="12" y="16.6" textAnchor="middle" fontSize="8" fontWeight="600" fill="currentColor" stroke="none">
            {new Date().getDate()}
          </text>
        </>
      ) : (
        paths[name]
      )}
    </svg>
  )
}
