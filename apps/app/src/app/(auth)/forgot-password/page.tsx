import Link from 'next/link'

export default function ForgotPasswordPage() {
  return (
    <section className="w-full max-w-2xl rounded-[2rem] border border-white/10 bg-[linear-gradient(180deg,rgba(35,25,21,0.96)_0%,rgba(19,14,12,0.96)_100%)] p-8 shadow-[0_28px_120px_rgba(0,0,0,0.45)] backdrop-blur-xl">
      <p className="text-sm font-semibold tracking-[0.28em] text-[#f2b061] uppercase">
        Reset
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">
        비밀번호 재설정 페이지는 준비 중입니다.
      </h1>
      <p className="mt-3 text-sm leading-7 text-white/68">
        이후에는 이메일 입력과 재설정 요청 흐름을 붙이면 됩니다.
      </p>
      <Link
        href="/login"
        className="mt-6 inline-flex h-12 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#f4a44a_0%,#db6f35_100%)] px-5 text-sm font-semibold text-[#1a120f] shadow-[0_18px_45px_rgba(244,164,74,0.28)] transition hover:-translate-y-0.5"
      >
        로그인으로 돌아가기
      </Link>
    </section>
  )
}
