import { LoginForm } from '@/components/organisms/login-form'

export default function LoginPage() {
  return (
    <section className="w-full max-w-xl">
      <div className="rounded-[2rem] border border-border bg-card p-8 shadow-[0_28px_120px_rgba(0,0,0,0.45)] backdrop-blur-xl">
        <div className="grid gap-3">
          <p className="text-sm font-semibold tracking-[0.28em] text-secondary uppercase">
            Toku Toku
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            오늘은 어떤 이자카야로 갈까요?
          </h1>
          <p className="text-sm leading-7 text-muted-foreground">
            계정으로 로그인하고, 따뜻한 추천 흐름을 이어가요.
          </p>
        </div>

        <div className="mt-8">
          <LoginForm />
        </div>
      </div>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        로그인에 문제가 있나요? 잠시 후 다시 시도하거나 관리자에게 문의해 주세요.
      </p>
    </section>
  )
}
