# toku_toku_crawler

매장 데이터를 수집하고 관리하기 위한 **멀티 테넌트 SaaS 플랫폼**입니다.

이 프로젝트는 다음 기능을 목표로 합니다.

- Google Maps 기반 매장 데이터 수집
- 매장 리뷰 및 인기 시간대 분석
- 매장별 데이터 관리 SaaS
- 멀티 테넌트 기반 서비스
- CMS 기반 데이터 관리

---

# 프로젝트 아키텍처

이 프로젝트는 **Monorepo 구조**로 관리됩니다.

repo-root
│
apps
app
Next.js 프론트엔드

server
Payload CMS 서버
(API + CMS + DB)

crawler
Google Maps 크롤러 워커

packages
types
공유 TypeScript 타입

ui
공유 React UI 컴포넌트

database
DB 유틸 및 스키마

utils
공통 유틸리티

config
eslint / tsconfig 공유 설정

docker
app.Dockerfile
server.Dockerfile
crawler.Dockerfile

---

# 기술 스택

## Frontend

- Next.js (latest)
- React
- TypeScript

## Backend

- Payload CMS
- PostgreSQL
- Node.js

## Infra

- Docker
- pnpm
- Turborepo

## Worker

- Node.js
- Google Maps Scraper

---

# 멀티 테넌트 구조

이 프로젝트는 **tenant_id 기반 멀티 테넌트 구조**를 사용합니다.

각 데이터는 다음 필드를 포함합니다.
이를 통해

- 매장별 데이터 격리
- 사용자 접근 제어
- SaaS 확장성

을 제공합니다.

---

# 주요 데이터 모델

Payload CMS에서 관리하는 주요 컬렉션

Tenant
Store
User
Review
PopularTime
Menu

모든 컬렉션에는 다음 필드가 포함됩니다.
tenant_id
---

# 개발 환경

요구사항
Node.js >= 20
pnpm
Docker
PostgreSQL

---

# 프로젝트 실행

## 의존성 설치
---

## 개발 서버 실행
실행 서비스

- Next.js frontend
- Payload CMS server

---

# Docker 실행

각 서비스는 독립적으로 실행됩니다.

## frontend
## server
## crawler
---

# 크롤러 기능

crawler 서비스는 다음 데이터를 수집합니다.

- Google Maps 리뷰
- 매장 인기 시간대
- 평점 데이터

수집된 데이터는 Payload API를 통해 저장됩니다.

---

# Monorepo 관리

이 프로젝트는 **pnpm workspace + turborepo**를 사용합니다.

## workspace
apps/*
packages/*
---

## turborepo

빌드 파이프라인
build
dev
lint
---

# 패키지 공유

공유 패키지는 다음과 같이 사용됩니다.
import { Store } from “@repo/types”
공유 가능한 모듈
types
ui
database
utils
config
---

# 환경 변수

각 서비스는 `.env` 파일을 사용합니다.

예시
DATABASE_URL=postgres://user:password@localhost:5432/toku
PAYLOAD_SECRET=secret
NEXT_PUBLIC_API_URL=http://localhost:3000

Architecture Diagram
User
 ↓
Next.js
 ↓
Payload API
 ↓
PostgreSQL

Crawler
 ↓
Payload API