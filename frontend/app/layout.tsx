import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'BuyWander Standard Analysis',
  description: 'Manifest analysis tool for BuyWander',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

