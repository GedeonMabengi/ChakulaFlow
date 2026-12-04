import type { ReactNode } from 'react';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body style={{ margin: 0, padding: '2rem', background: '#f7f4ef', color: '#1a1916', fontFamily: 'system-ui, sans-serif' }}>
        {children}
      </body>
    </html>
  );
}
