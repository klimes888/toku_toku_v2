import Link from 'next/link'

export default function EnrollStorePage() {
  return (
    <section className="w-full max-w-2xl rounded-[2rem] border border-white/70 bg-white/80 p-8 shadow-[0_24px_100px_rgba(15,23,42,0.12)] backdrop-blur-xl">
      <p className="text-sm font-semibold tracking-[0.22em] text-[#b06b42] uppercase">
        Enroll
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
        스토어 등록 페이지는 준비 중입니다.
      </h1>
      <p className="mt-3 text-sm leading-7 text-slate-600">
        운영 계정 로그인 이후에 붙일 온보딩 루트를 미리 열어둔 상태입니다.
      </p>
      <Link
        href="/login"
        className="mt-6 inline-flex h-12 items-center justify-center rounded-2xl bg-[#c94f3d] px-5 text-sm font-semibold text-white shadow-lg shadow-[#c94f3d]/20 transition hover:bg-[#ba4231]"
      >
        로그인으로 돌아가기
      </Link>
    </section>
  )
}
