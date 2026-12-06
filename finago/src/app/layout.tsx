import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
    subsets: ['latin'],
    variable: '--font-jakarta',
    weight: ['400', '500', '600', '700'],
});

const jetbrainsMono = JetBrains_Mono({
    subsets: ['latin'],
    variable: '--font-jetbrains',
    weight: ['500', '600', '700'],
});

export const metadata: Metadata = {
    title: 'Finago — Controle Financeiro Consolidado',
    description: 'Finago — Quanto ainda dá para gastar no mês em todos os seus bancos',
    appleWebApp: {
        capable: true,
        statusBarStyle: 'black-translucent',
        title: 'Finago',
    },
};

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    maximumScale: 1,
    userScalable: false,
    themeColor: '#0B0E0C',
};

export default function RootLayout({
                                       children,
                                   }: {
    children: React.ReactNode;
}) {
    return (
        <html lang="pt-BR" className="dark">
        <body
            className={`${plusJakarta.variable} ${jetbrainsMono.variable} font-sans bg-[#0B0E0C] text-[#F4F6F4] antialiased selection:bg-[#22C55E]/25 selection:text-[#F4F6F4]`}
        >
        <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[360px]"
            style={{
                background:
                    'radial-gradient(ellipse 85% 65% at 50% -15%, rgba(34, 197, 94, 0.11), transparent 72%)',
            }}
        />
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