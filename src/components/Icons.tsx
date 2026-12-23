import type { ReactNode } from 'react';

const Icon = ({ children }: { children: ReactNode }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

export const ProgressIcon = () => <Icon><path d="M4 4v16h16" /><path d="m8 14 4-4 3 3 5-6" /></Icon>;
export const SettingsIcon = () => (
  <Icon>
    <path d="M4 7h8M18 7h2M4 17h2M12 17h8" />
    <circle cx="15" cy="7" r="3" /><circle cx="9" cy="17" r="3" />
  </Icon>
);
