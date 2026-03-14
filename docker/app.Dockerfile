FROM node:20-alpine AS deps
RUN corepack enable
WORKDIR /workspace

COPY package.json pnpm-workspace.yaml turbo.json tsconfig.base.json ./
COPY apps/app/package.json apps/app/package.json
COPY packages/types/package.json packages/types/package.json
COPY packages/ui/package.json packages/ui/package.json
COPY packages/utils/package.json packages/utils/package.json
COPY packages/database/package.json packages/database/package.json
COPY packages/config/package.json packages/config/package.json

RUN pnpm install --frozen-lockfile

FROM deps AS builder
COPY . .
RUN pnpm turbo run build --filter=@repo/app

FROM node:20-alpine AS runner
RUN corepack enable
WORKDIR /workspace
ENV NODE_ENV=production

COPY --from=deps /workspace/node_modules ./node_modules
COPY --from=deps /workspace/package.json ./package.json
COPY --from=deps /workspace/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=builder /workspace/apps/app ./apps/app
COPY --from=builder /workspace/packages ./packages

EXPOSE 3000
CMD ["pnpm", "--filter", "@repo/app", "start"]

