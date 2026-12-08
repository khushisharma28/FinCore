import type { ReactNode } from 'react';
export const metadata = { title: 'FinCore', description: 'Simulated financial dashboard' };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body style={{ margin: 0, fontFamily: 'system-ui, sans-serif', background: '#f2f5fa', color: '#14233d' }}>{children}</body></html>;
}
