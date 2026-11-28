import type { ReactNode } from 'react'

function Svg({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className={className ?? 'h-6 w-6'} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

export function PlusIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  )
}

export function ChevronLeftIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <path d="M14.5 5.5 8 12l6.5 6.5" />
    </Svg>
  )
}

export function CloseIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Svg>
  )
}

export function HangerIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <path d="M12 8.2c0-1.5 1.1-2.6 2.5-2.6 1 0 1.8.7 1.9 1.6" />
      <path d="M12 8.4v2" />
      <path d="M5.2 16.4 12 11.6l6.8 4.8" />
      <path d="M6.2 16.4h11.6" />
    </Svg>
  )
}

export function LayersIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <path d="m12 4 8 4-8 4-8-4 8-4Z" />
      <path d="m4 12 8 4 8-4" />
      <path d="m4 16 8 4 8-4" />
    </Svg>
  )
}

export function CalendarIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M8 3.5V7M16 3.5V7M4 10h16" />
    </Svg>
  )
}

export function GearIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v2.2M12 18.3V20.5M4.8 7.2l1.8 1.2M17.4 15.6l1.8 1.2M4.8 16.8l1.8-1.2M17.4 8.4l1.8-1.2" />
    </Svg>
  )
}

export function CameraIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <path d="M8 7.5 9.2 5.5h5.6L16 7.5H19a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 18.5H5A1.5 1.5 0 0 1 3.5 17V9A1.5 1.5 0 0 1 5 7.5h3Z" />
      <circle cx="12" cy="12.5" r="2.6" />
    </Svg>
  )
}

export function ImageIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <rect x="4" y="5" width="16" height="14" rx="2" />
      <circle cx="9" cy="10" r="1.2" />
      <path d="m7 16 3.2-3.2a1 1 0 0 1 1.4 0L16 17" />
    </Svg>
  )
}

export function TrashIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <path d="M5 7.5h14M9.5 7.5V5.8A1.3 1.3 0 0 1 10.8 4.5h2.4a1.3 1.3 0 0 1 1.3 1.3v1.7M8 7.5l.6 10.2a1.5 1.5 0 0 0 1.5 1.3h3.8a1.5 1.5 0 0 0 1.5-1.3L16 7.5" />
    </Svg>
  )
}

export function SlidersIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <path d="M4 8h10M18 8h2M4 16h4M12 16h8" />
      <circle cx="16" cy="8" r="2" />
      <circle cx="10" cy="16" r="2" />
    </Svg>
  )
}

export function CopyIcon({ className }: { className?: string }) {
  return (
    <Svg className={className}>
      <rect x="8" y="8" width="11" height="11" rx="2" />
      <path d="M6 15.5H5.5A1.5 1.5 0 0 1 4 14V5.5A1.5 1.5 0 0 1 5.5 4H14a1.5 1.5 0 0 1 1.5 1.5V6" />
    </Svg>
  )
}
