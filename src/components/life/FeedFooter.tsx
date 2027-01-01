import type { ReactNode } from 'react';
import { formatRelativeTime } from '@/lib/format-time';

/** The line under a live feed: how fresh it is, what it covers and where it comes from. */
export default function FeedFooter({ fetchedAt, note, href, icon, label }: { fetchedAt: string; note: string; href: string; icon: ReactNode; label: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-[var(--terminal-text-dim)]">
      <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 hover:text-primary transition-colors">
        {icon}
        {label}
      </a>
      <p suppressHydrationWarning>synced {formatRelativeTime(fetchedAt)} · {note}</p>
    </div>
  );
}
