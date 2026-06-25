import type { PayloadRequest } from 'payload'

function getServerURL(req: PayloadRequest): string {
  const configured =
    req.payload.config.serverURL?.trim() ||
    process.env.NEXT_PUBLIC_SERVER_URL?.trim() ||
    'http://localhost:8000'

  return configured.replace(/\/$/, '')
}

function getAdminRoute(req: PayloadRequest): string {
  const route = req.payload.config.routes.admin || '/admin'
  return route.startsWith('/') ? route.replace(/\/$/, '') : `/${route}`
}

export function buildVerificationURL(args: {
  req: PayloadRequest
  token: string
}): string {
  const serverURL = getServerURL(args.req)
  const adminRoute = getAdminRoute(args.req)
  return `${serverURL}${adminRoute}/collections/users/verify/${encodeURIComponent(args.token)}`
}

export function buildVerificationEmailSubject(): string {
  return 'Toku Toku 이메일 인증을 완료해 주세요'
}

export function buildVerificationEmailHTML(args: {
  req: PayloadRequest
  token: string
  user: { email?: string | null; username?: string | null }
}): string {
  const verificationURL = buildVerificationURL(args)
  const recipient = args.user.email ?? args.user.username ?? '회원'

  return `
    <div style="margin:0;padding:0;background:#fff8f3;font-family:Arial,Helvetica,sans-serif;color:#2b2623">
      <div style="max-width:640px;margin:0 auto;padding:40px 24px">
        <div style="border-radius:24px;background:#fff1e7;border:1px solid rgba(43,38,35,.12);padding:32px;box-shadow:0 20px 60px rgba(0,0,0,.08)">
          <p style="margin:0 0 12px;font-size:12px;letter-spacing:.2em;text-transform:uppercase;color:#d54a3a;font-weight:700">Toku Toku</p>
          <h1 style="margin:0 0 16px;font-size:28px;line-height:1.2;color:#2b2623">이메일 인증이 필요합니다</h1>
          <p style="margin:0 0 24px;font-size:15px;line-height:1.8;color:#6b625e">
            ${recipient}님, 회원가입을 완료하려면 아래 버튼을 눌러 이메일 인증을 완료해 주세요.
          </p>
          <p style="margin:0 0 28px">
            <a href="${verificationURL}" style="display:inline-block;border-radius:999px;background:#d54a3a;color:#fff;text-decoration:none;padding:14px 22px;font-size:14px;font-weight:700">
              이메일 인증하기
            </a>
          </p>
          <p style="margin:0 0 8px;font-size:13px;line-height:1.7;color:#6b625e">
            버튼이 작동하지 않으면 아래 주소를 복사해 브라우저에 붙여 넣어 주세요.
          </p>
          <p style="margin:0;word-break:break-all;font-size:13px;line-height:1.7;color:#7a4e2a">
            ${verificationURL}
          </p>
        </div>
      </div>
    </div>
  `
}
