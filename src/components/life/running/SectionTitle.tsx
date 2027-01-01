import { SiStrava } from 'react-icons/si';
import TypedText from '@/components/TypedText';

export default function SectionTitle({ profileUrl }: { profileUrl?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--terminal-border)] pb-3 sm:pb-4">
      <h2 className="text-[var(--terminal-text)] text-base sm:text-lg font-bold flex items-center gap-2">
        <span aria-hidden="true" className="material-symbols-outlined text-primary text-lg sm:text-xl">directions_run</span>
        <TypedText text="RUNNING_LOG" />
      </h2>
      {profileUrl && (
        <a
          href={profileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 text-xs text-[var(--terminal-text-dim)] hover:text-primary transition-colors"
        >
          <SiStrava aria-hidden="true" className="text-sm" />
          view on Strava
        </a>
      )}
    </div>
  );
}
