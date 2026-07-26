# AI Inputs

`apps/ai/inputs`는 AI 분석 전에 크롤링/가공 데이터를 한 곳에 모으는 작업 디렉토리입니다.

현재 하위 구조:

- `input_data/<YYYYMMDD_HHMMSS>/`
- `bundle/<bundle-key>/input-data/`
- `bundle/<bundle-key>/snapshot/`
- `snapshot/<YYYYMMDD_HHMMSS>/`
- `store_eval_config.json`

## 목적

- `input_data`: 크롤링 결과와 추출 결과를 매장별로 모은 원본성 입력 묶음
- `bundle`: `crawler/outputs/bundled/<bundle-key>`를 기준으로 생성한 번들 전용 AI 입력 묶음
- `snapshot`: AI 평가나 feature 분석에 바로 넣기 좋도록 구조화한 compact 입력 묶음
- `store_eval_config.json`: `snapshot` 생성 시 어떤 데이터를 포함할지, 몇 개까지 포함할지 제어하는 설정

## 스크립트

`apps/ai/package.json` 기준:

- `pnpm --filter @toku/ai run start:input-data`
  - 최신 `crawler/outputs/dataization/<run>`
  - 최신 `crawler/outputs/extract/<run>`
  - 최신 `crawler/outputs/google_extract/<run>`
  를 읽어 `apps/ai/inputs/input_data/<run>`을 생성합니다.

- `pnpm --filter @toku/ai run start:bundle-input-data`
  - `crawler/outputs/bundled/<bundle-key>`를 읽어
  - `apps/ai/inputs/bundle/<bundle-key>/input-data`를 만들고
  - 이어서 `apps/ai/inputs/bundle/<bundle-key>/snapshot`도 함께 생성합니다.
  - `--bundle-key v1`처럼 특정 번들을 지정할 수 있습니다.
  - `--bundle-key`가 없으면 가장 최근 수정된 bundle 디렉토리를 사용합니다.

- `pnpm --filter @toku/ai run start:snapshot-data`
  - 최신 `apps/ai/inputs/input_data/<run>`을 읽어
  - `apps/ai/inputs/store_eval_config.json` 설정을 적용한 뒤
  - `apps/ai/inputs/snapshot/<run>`을 생성합니다.

## input_data

`input_data/<run>/<store>/`에는 보통 아래 파일이 들어갑니다.

- `store.payload.json`
- `menu_groups.payload.json`
- `menus.payload.json`
- `payments.payload.json`
- `ratings.payload.json`
- `seats.payload.json`
- `store_opening_hours.payload.json`
- `store_price_range.payload.json`
- `tabelog_reviews.json`
- `google_extract.json`
- `manifest.json`

이 단계는 가능한 한 원본 구조를 유지합니다.

## bundle

`bundle/<bundle-key>/input-data/<store>/`는 `input_data`와 같은 파일 구조를 유지합니다.

차이점:

- source가 일반 크롤링 run이 아니라 `crawler/outputs/bundled/<bundle-key>` 입니다
- `dataization`, `extract`, `google_extract`의 bundled 결과를 조합합니다
- 생성 후 같은 `bundle/<bundle-key>/snapshot/`도 바로 만듭니다

## snapshot

`snapshot/<run>/<store>/feature_input.json`은 AI용 구조화 입력입니다.

대표 필드:

- `store_ref`
- `store_profile`
- `ratings`
- `seats`
- `payments`
- `menu_groups`
- `representative_menus`
- `tabelog_reviews`
- `google_reviews`
- `popular_times`
- `images`

단, 실제 포함 여부와 개수는 `store_eval_config.json`에 따라 달라집니다.

## store_eval_config.json

이 파일은 `start:snapshot-data`가 읽습니다.  
섹션별 `enabled`로 포함/제외를 정하고, `limit` 계열 필드로 최대 개수를 제한합니다.

기본 예시:

```json
{
  "store_profile": { "enabled": true },
  "ratings": { "enabled": true, "limit": 20 },
  "seats": { "enabled": true },
  "payments": { "enabled": true, "limit": 20 },
  "menu_groups": { "enabled": true, "limit": 16 },
  "representative_menus": {
    "enabled": true,
    "limit": 24,
    "include_types": ["food", "party", "drink"],
    "exclude_types": []
  },
  "tabelog_reviews": { "enabled": true, "limit": 12 },
  "google_reviews": { "enabled": true, "limit": 12 },
  "popular_times": { "enabled": true, "peak_hours_limit": 10 },
  "images": { "enabled": true, "google_image_urls_limit": 5 }
}
```

## 옵션 설명

### `store_profile`

- `enabled`
  - `true`면 매장 기본 정보 포함
  - `false`면 `store_profile` 섹션 자체를 제외

포함 대상 예:
- `slug`
- `name_ja`
- `genres`
- `descript_ja`
- `sub_descript_ja`
- `summary_ja`
- `price_avg`
- `avg_price`
- `total_rating`
- `address_ja`
- `google_url`

### `ratings`

- `enabled`
  - 평점 섹션 포함 여부
- `limit`
  - 최대 몇 개까지 포함할지

포함 대상 예:
- `type`
- `score`

### `seats`

- `enabled`
  - 좌석 요약 포함 여부

포함 대상 예:
- `types`
- `counts`

### `payments`

- `enabled`
  - 결제 정보 포함 여부
- `limit`
  - 최대 몇 개까지 포함할지

포함 대상 예:
- `type`
- `value`
- `descript`

### `menu_groups`

- `enabled`
  - 메뉴 그룹 포함 여부
- `limit`
  - 최대 몇 개까지 포함할지

포함 대상 예:
- `key`
- `name_ja`
- `description_ja`
- `order`

### `representative_menus`

- `enabled`
  - 대표 메뉴 섹션 포함 여부
- `limit`
  - 최대 몇 개까지 포함할지
- `include_types`
  - 허용할 메뉴 타입 목록
  - 현재 지원값: `food`, `party`, `drink`
- `exclude_types`
  - 제외할 메뉴 타입 목록

동작 규칙:

- 먼저 `include_types`에 없는 메뉴는 제외
- 그 다음 `exclude_types`에 있으면 제외
- 이후 정렬 규칙에 따라 대표 메뉴를 뽑고 `limit`만큼 자릅니다

예시:

`drink`만 포함:

```json
{
  "representative_menus": {
    "enabled": true,
    "limit": 20,
    "include_types": ["drink"],
    "exclude_types": []
  }
}
```

`food` 제외:

```json
{
  "representative_menus": {
    "enabled": true,
    "limit": 20,
    "include_types": ["food", "party", "drink"],
    "exclude_types": ["food"]
  }
}
```

### `tabelog_reviews`

- `enabled`
  - Tabelog 리뷰 포함 여부
- `limit`
  - 최대 몇 개까지 포함할지

포함 대상 예:
- `title`
- `comment`
- `rating`
- `meal_type`
- `price_range`
- `visit_date`

### `google_reviews`

- `enabled`
  - Google 리뷰 포함 여부
- `limit`
  - 최대 몇 개까지 포함할지

포함 대상 예:
- `author_meta`
- `rating_aria_label`
- `review_date`
- `review_text`

### `popular_times`

- `enabled`
  - 인기 시간 섹션 포함 여부
- `peak_hours_limit`
  - `peak_hours`에 최대 몇 개까지 넣을지

포함 대상 예:
- `days`
- `peak_hours`
- `review_count`

주의:
- 시간대별 `percent <= 0` 값은 snapshot에서 제외됩니다

### `images`

- `enabled`
  - 이미지 URL 섹션 포함 여부
- `google_image_urls_limit`
  - Google 이미지 URL을 최대 몇 개까지 포함할지

포함 대상 예:
- `google_image_urls`

## 주의사항

- `store_eval_config.json`은 `snapshot` 생성에만 영향을 줍니다.
- `input_data` 원본 파일은 이 설정으로 바뀌지 않습니다.
- `enabled: false`인 섹션은 `feature_input.json`에서 아예 빠집니다.
- `limit`은 상한입니다. 실제 데이터가 적으면 그보다 적게 들어갑니다.
- `representative_menus.include_types`와 `exclude_types`는 현재 `food`, `party`, `drink` 기준입니다.
