import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Schedule Coordinator',
  description: 'チームの日程調整を効率化するWebアプリケーション',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className="min-h-screen bg-gray-50 text-gray-900 antialiased">
        {children}
      </body>
    </html>
  );
}
