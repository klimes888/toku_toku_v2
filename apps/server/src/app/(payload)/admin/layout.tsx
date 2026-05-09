import { Lexend, Noto_Sans_JP } from 'next/font/google'
// import '../payloadTailwind.css'

const lexend = Lexend({
  weight: ['100', '300', '400', '500', '600', '700', '800', '900'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-lexend',
  fallback: ['Noto Sans JP', 'sans-serif'],
})

const notoSansJp = Noto_Sans_JP({
  weight: ['100', '300', '400', '500', '700', '900'],
  subsets: ['cyrillic'],
  display: 'swap',
  variable: '--font-noto-sans-jp',
  fallback: ['Lexend', 'sans-serif'],
})

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div
      data-slot="admin-layout"
      className={`w-full ${lexend.variable} ${notoSansJp.variable}`}
    >
      <>{children}</>
    </div>
  )
}
