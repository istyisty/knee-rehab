import { useNavigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import { SyncPill } from './SyncPill'
import { Icon } from './Icon'

export function Header({ title, subtitle, action, back }: {
  title: string; subtitle?: string; action?: ReactNode; back?: string | (() => void)
}) {
  const nav = useNavigate()
  return (
    <header className="sticky top-0 z-30 bg-ground pt-safe">
      <div className={`mx-auto max-w-md h-[72px] flex items-center gap-2 ${back != null ? 'pl-1.5 pr-4' : 'px-4'}`}>
        {back != null && (
          <button onClick={() => (typeof back === 'string' ? nav(back) : back())} aria-label="Back" className="icon-btn">
            <Icon name="back" />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className={`display truncate ${back != null ? 'text-xl' : 'text-[26px]'}`}>{title}</h1>
          {subtitle && <p className="text-[13px] text-muted truncate mt-1">{subtitle}</p>}
        </div>
        <SyncPill />
        {action}
      </div>
    </header>
  )
}

export function Page({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-md px-4 pt-2 pb-8 space-y-6">{children}</div>
}
