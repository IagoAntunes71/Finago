import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
    return {
        name: 'Finago',
        short_name: 'Finago',
        description: 'Finago — Controle consolidado de orçamento mensal e gastos diários',
        start_url: '/',
        display: 'standalone',
        background_color: '#0B0E0C',
        theme_color: '#0B0E0C',
        icons: [
            {
                src: '/icon-192.png',
                sizes: '192x192',
                type: 'image/png',
            },
            {
                src: '/icon-512.png',
                sizes: '512x512',
                type: 'image/png',
            },
        ],
    };
}