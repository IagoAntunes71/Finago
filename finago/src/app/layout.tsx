import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Finago',
  description: 'Finago — Quanto ainda dá para gastar no mês',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Finago',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#F5F4F0',
};

export default function RootLayout({
                                     children,
                                   }: {
  children: React.ReactNode;
}) {
  return (
      <html lang="pt-BR">
      <body className={`${inter.className} bg-[#F5F4F0] text-[#181A18] antialiased selection:bg-[#2E6F40]/20`}>
      {children}
      <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', () => {
                  navigator.serviceWorker.register('/sw.js').catch(() => {});
                });
              }
            `,
          }}
      />
      </body>
      </html>
  );
}