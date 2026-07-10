# Config Guide

`apps/ai/src/config`는 `apps/ai` 워커와 파이프라인에서 공통으로 쓰는 설정 레이어입니다.

이 디렉토리의 설정은 크게 3종입니다.

- `env.ts`
  - `.env` 기반 런타임 설정
- `ai.config.ts`
  - 범위(start/end) 해석과 기본 실행 구간 설정
- `eval-config.ts`
  - `start:eval-stores` 전용 평가 설정

## `env.ts`

`env.ts`는 `apps/ai/.env`를 읽어 워커 실행 시 필요한 값을 노출합니다.

주요 값:

- `AI_PROVIDER`
  - 사용할 AI 제공자 식별자입니다.
  - 예: `openai`
- `PAYLOAD_API_TOKEN`
  - Payload API 접근 토큰입니다.
- `PAYLOAD_API_URL`
  - Payload API base URL입니다.
- `LOCALAI_URL`
  - 로컬 AI 서버 URL입니다.
- `OPENAI_API_KEY`
  - OpenAI API 키입니다.
- `OPENAI_BASE_URL`
  - OpenAI 호환 API base URL입니다.

모델 관련:

- `OPENAI_MODEL`
  - 기본 OpenAI 모델입니다.
  - 현재 기본값: `gpt-5-mini`
- `CATEGORIZE_MODEL`
  - `start:categorize`에서 사용할 모델입니다.
  - 현재 기본값: `gpt-5-mini`
- `STORE_EVAL_MODEL`
  - `start:eval-stores`에서 사용할 모델입니다.
  - 현재 기본값: `gpt-5-mini`
- `STORE_CONTENT_GENERATE_MODEL`
  - `start:store-content` 생성 단계 모델입니다.
- `STORE_CONTENT_TRANSLATE_MODEL`
  - `start:store-content` 번역 단계 모델입니다.
- `MENU_CONTENT_REWRITE_MODEL`
  - `start:menu-content` 일본어 rewrite 단계 모델입니다.
- `MENU_CONTENT_TRANSLATE_MODEL`
  - `start:menu-content` 번역 단계 모델입니다.
- `TRANSLATE_MODEL`
  - 일반 번역 작업에서 쓰는 기본 모델입니다.
  - 기본값: `qwen2.5`

배치/실행 범위 관련:

- `BATCH_SIZE`
  - store 단위 outer batch 크기입니다.
  - `categorize`, `store-content`, `menu-content`, `eval-stores`에서 병렬 store 처리 묶음 크기로 사용됩니다.
  - `categories`에서는 `CATEGORY_TRANSLATION_REQUEST_BATCH_SIZE`보다 작으면 자동으로 그 값 이상으로 보정됩니다.
- `CATEGORY_TRANSLATION_REQUEST_BATCH_SIZE`
  - `start:categories`에서 한 번의 LLM 호출에 넣는 category 입력 개수입니다.
- `MENU_CONTENT_REQUEST_BATCH_SIZE`
  - `menu-content` 내부 요청 배치 크기입니다.
- `MENU_CONTENT_REQUEST_SPACING_MS`
  - `menu-content`의 OpenAI 요청 사이에 넣는 대기 시간입니다.
  - `429 rate_limit_exceeded`를 줄이기 위한 완충 시간으로 사용합니다.

range 관련:

- `CATEGORIZE_START`
- `CATEGORIZE_END`
- `STORE_CONTENT_START`
- `STORE_CONTENT_END`
- `MENU_CONTENT_START`
- `MENU_CONTENT_END`

이 값들은 각 파이프라인의 기본 start/end로 사용됩니다.

언어 관련:

- `TRANSLATE_LANGS`
  - 번역 대상 언어 목록입니다.
  - 기본값은 `ko`, `en`, `zh`입니다.

## `ai.config.ts`

`ai.config.ts`는 `env.ts`에서 받은 range 값을 실제 파이프라인에서 쓰기 좋은 형태로 정리합니다.

정의된 설정:

- `AI_CONFIG.categorization.start`
- `AI_CONFIG.categorization.end`
- `AI_CONFIG.storeContent.start`
- `AI_CONFIG.storeContent.end`
- `AI_CONFIG.menuContent.start`
- `AI_CONFIG.menuContent.end`

주요 helper:

- `resolveRange(start, end)`
  - start/end를 정규화합니다.
  - `end`가 `0`이면 upper bound가 없는 것으로 취급해 `undefined`로 바꿉니다.
- `resolveStoreContentRange()`
  - `store-content`용 기본 range를 반환합니다.
- `resolveMenuContentRange()`
  - `menu-content`용 기본 range를 반환합니다.

주의:

- `end = 0`은 "0개 처리"가 아니라 "끝까지 처리" 의미입니다.

## `eval-config.ts`

`eval-config.ts`는 `start:eval-stores` 전용 설정입니다.

이 파일은 JSON이 아니라 TypeScript 설정 파일입니다.
즉, 매장 평가 로직의 정책을 코드와 같이 관리합니다.

현재 export:

- `STORE_EVAL_CONFIG`
- `StoreEvalLimits` 타입

### 공통 제어 값

- `parse_retry_attempts`
  - AI 응답 JSON parse 실패 시 추가 재시도 횟수입니다.
  - 예: `1`이면 최초 1회 + 재시도 1회, 총 2번 시도합니다.
- `evidence_enabled`
  - `false`이면 평가 결과의 `evidence`를 비활성화합니다.
  - 출력 토큰 절약을 위해 현재 기본값은 `false`입니다.
- `reason_max_chars`
  - `reason` 최대 길이입니다.
  - 현재는 프롬프트에서 짧은 영어 키워드 조합을 유도할 때 사용합니다.
- `summary_max_chars`
  - `summary.ja`, `summary.ko`, `summary.en` 각각의 최대 길이입니다.
  - 현재는 프롬프트에서 각 summary 길이를 유도할 때 사용합니다.

### `limits`

AI 입력으로 실제 전달할 데이터 양을 제어합니다.

- `drink_menus_limit`
  - drink 메뉴 최대 개수
- `food_menus_limit`
  - food 메뉴 최대 개수
- `party_menus_limit`
  - party 메뉴 최대 개수
- `ratings_limit`
  - ratings 최대 개수
- `menu_groups_limit`
  - menu group 최대 개수
- `tabelog_reviews_limit`
  - Tabelog 리뷰 최대 개수
- `google_reviews_limit`
  - 일반 평가 core pass에서 사용하는 Google 리뷰 최대 개수
- `nationality_google_reviews_limit`
  - nationality 전용 pass에서 사용하는 Google 리뷰 최대 개수
- `popular_time_peak_hours_limit`
  - popular times에서 peak hour 최대 개수
- `total_filter_tags_limit`
  - 필터/보조 태그 최대 개수
- `total_filter_tags_min`
  - 필터/보조 태그 최소 개수

의도:

- 입력 토큰 절약
- 과도한 장문 리뷰/메뉴 입력 방지
- nationality처럼 리뷰를 더 많이 봐야 하는 항목만 별도 pass로 확장

### `quality`

리뷰 품질에 따라 `full`, `partial`, `skipped` 평가 모드를 나누는 기준입니다.

#### hard skip 관련

- `hard_skip_min_total_valid_reviews`
  - 유효 리뷰 최소 개수
- `hard_skip_min_total_review_chars`
  - 전체 리뷰 텍스트 최소 길이
- `hard_skip_min_non_review_signals`
  - 리뷰 외 신호(menu, ratings, genres, seats 등) 최소 개수

이 기준을 동시에 만족하지 못하면 AI 호출 없이 `skipped` 처리할 수 있습니다.

#### full eval 관련

- `full_eval_min_total_valid_reviews`
  - full 평가로 보기 위한 최소 유효 리뷰 수
- `full_eval_min_total_review_chars`
  - full 평가로 보기 위한 최소 리뷰 텍스트 길이

이 기준에 못 미치면 `partial` 모드가 됩니다.

#### demographic 관련

- `demographics_min_total_valid_reviews`
  - `age_group`, `gender_group` 계열 평가를 허용하는 최소 유효 리뷰 수
- `demographics_min_total_review_chars`
  - 같은 평가를 허용하는 최소 텍스트 길이

기준 이하이면 demographic 결과를 비우거나 confidence를 제한합니다.

#### nationality 관련

- `nationality_min_google_valid_reviews`
  - nationality 평가에 필요한 최소 Google 리뷰 수
- `nationality_min_google_review_chars`
  - nationality 평가에 필요한 최소 Google 리뷰 텍스트 길이

기준 이하이면 nationality pass를 생략합니다.

#### confidence cap 관련

- `conversational_confidence_cap`
  - `small_talk`, `opposite_sex_talk` 같은 대화/분위기 추정 항목의 confidence 상한
- `demographic_confidence_cap`
  - demographic 계열 confidence 상한
- `partial_overall_confidence_cap`
  - partial 모드일 때 overall confidence 상한

#### 리뷰 유효성 판정

- `review_text_min_chars`
  - 너무 짧은 리뷰를 유효 리뷰로 보지 않기 위한 최소 길이 기준입니다.

## 어떤 파일을 수정해야 하는가

상황별로 수정 위치가 다릅니다.

- 모델, API URL, 배치 크기, 기본 start/end를 바꾸고 싶다
  - `apps/ai/.env`
  - 읽는 코드: `env.ts`
- `categorize`, `store-content`, `menu-content`의 기본 실행 구간 해석을 바꾸고 싶다
  - `ai.config.ts`
- `eval-stores` 입력 개수, retry, evidence 사용 여부, 리뷰 부족 시 skip 기준을 바꾸고 싶다
  - `eval-config.ts`

## 참고

- snapshot 생성 옵션은 `apps/ai/inputs/store_eval_config.json`에 있습니다.
- `eval-config.ts`는 snapshot을 다시 줄여서 실제 AI 평가 입력을 제어하는 두 번째 레이어입니다.
