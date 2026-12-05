import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'SmartMoney — Pengelola Keuangan Pribadi & Keluarga',
    short_name: 'SmartMoney',
    description:
      'Catat pemasukan, pengeluaran, anggaran, target tabungan, laporan grafik, dan pantauan orang tua berbasis Supabase Cloud.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f8fafc',
    theme_color: '#00dc33',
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
  }
}
