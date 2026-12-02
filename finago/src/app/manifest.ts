import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
    return {
        name: 'Finago',
        short_name: 'Finago',
        description: 'Finago — Controle simples de orçamento mensal e gastos diários',
        start_url: '/',
        display: 'standalone',
        background_color: '#F5F4F0',
        theme_color: '#181A18',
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