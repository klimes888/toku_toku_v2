# Google Maps 크롤러

Tabelog JSON 파일에서 매장 정보를 읽어와 Google Maps에서 리뷰와 혼잡도 데이터를 크롤링합니다.

## 주요 기능

- **Google URL 우선 사용**: Tabelog JSON의 `google_url` 필드가 있으면 직접 사용
- **자동 검색 폴백**: `google_url`이 없으면 매장 이름으로 자동 검색
- 시작/종료 인덱스를 설정할 수 있는 순차 크롤링
- 헤드리스 브라우저 지원 (디버깅 시 브라우저 표시 가능)
- 로그인 필요 시 자동으로 브라우저 UI 표시
- 리뷰 및 혼잡도 데이터 추출
- HTML을 깨끗한 JSON 형식으로 파싱
- **상세한 로깅** - 텍스트 로그 및 구조화된 JSON 로그

## 설정

`config.json` 파일을 편집하여 설정:

```json
{
  "input_file": "crawler/outputs/list-up-store/tabelog/tabelog_fukuoka_izakaya.json",
  "output_dir": "crawler/outputs/google_crawler",
  "start": 0,
  "end": null,
  "headless": true,
  "review_count": 30,
  "delay_seconds": 0.5,
  "timeout_seconds": 10,
  "log_level": "INFO"
}
```

### 설정 항목 설명:
- `input_file`: 매장 이름이 포함된 Tabelog JSON 파일 경로
- `output_dir`: 크롤링한 데이터를 저장할 디렉토리
- `start`: 시작 인덱스 (0부터 시작)
- `end`: 종료 인덱스 (null = 모든 매장)
- `headless`: 브라우저를 헤드리스 모드로 실행
- `review_count`: 매장당 추출할 리뷰 개수
- `delay_seconds`: 각 매장 크롤링 사이의 대기 시간
- `timeout_seconds`: 페이지 로딩 타임아웃
- `log_level`: 로깅 레벨 (DEBUG, INFO, WARNING, ERROR)

## 사용 방법

### 기본 사용법

```bash
cd crawler/src/google
python start.py
```

### npm 스크립트 사용 (권장)

```bash
pnpm crawler:google-maps
```

### 커스텀 설정 파일 사용

```bash
cd crawler/src/google
python start.py custom_config.json
```

### 예시: 0-10번 매장만 크롤링

`config.json` 수정:
```json
{
  "start": 0,
  "end": 10
}
```

## 출력 형식

각 매장은 개별 JSON 파일로 저장됩니다:

```
crawler/outputs/google_crawler/
  ├── logs/
  │   ├── crawl_20260506_103015.log
  │   └── crawl_20260506_103015.json
  ├── 0000_store_name.json
  ├── 0001_store_name.json
  └── ...
```

각 파일의 내용:

```json
{
  "query": "魚一番 博多駅前店",
  "url": "https://www.google.com/maps/place/...",
  "is_closed": false,
  "closure_notice": {
    "is_closed": true,
    "text": "閉業",
    "aria_label": "お知らせ",
    "role": "button",
    "tag": "div"
  },
  "popular_times": {
    "sun": { "closed": false, "hours": { "18": 49, "19": 59, ... } },
    "mon": { "closed": false, "hours": { ... } },
    ...
  },
  "reviews": [
    {
      "rating": 4,
      "user": {
        "name": "みぃ",
        "local_guide": true,
        "review_count": 61
      },
      "review_text": "家族で来店...",
      "review_date": "4 か月前"
    },
    ...
  ],
  "review_count": 10
}
```

## 로깅

크롤러는 `crawler/outputs/google_crawler/logs/` 디렉토리에 상세한 로그를 생성합니다:

### 텍스트 로그 (`crawl_YYYYMMDD_HHMMSS.log`)
타임스탬프가 포함된 사람이 읽기 쉬운 로그:

**Google URL이 있는 경우:**
```
2026-05-06 10:30:15 - INFO - Tabelog에서 매장 로딩 중...
2026-05-06 10:30:16 - INFO - 108개 매장 로드됨
2026-05-06 10:30:16 - INFO - [1/108] Crawling: ひとくち餃子の頂 銀天町店
2026-05-06 10:30:16 - INFO - --------------------------------------------------------------------------------
2026-05-06 10:30:16 - INFO -   → Using provided Google URL: https://www.google.com/maps/search/?api=1&query=...
2026-05-06 10:30:17 - INFO -   → Place URL: https://www.google.com/maps/place/ひとくち餃子の頂+銀天町店/@33.5921963,130.4185873,17z/...
2026-05-06 10:30:18 - INFO -   ✓ Success: ひとくち餃子の頂 銀天町店
2026-05-06 10:30:18 - INFO -     - URL: https://www.google.com/maps/place/...
2026-05-06 10:30:18 - INFO -     - Reviews: 11
2026-05-06 10:30:18 - INFO -     - Popular times: Yes
2026-05-06 10:30:18 - INFO -     - Saved to: 0000_ひとくち餃子の頂_銀天町店.json
```

**Google URL이 없는 경우:**
```
2026-05-06 10:30:20 - INFO - [2/108] Crawling: 古民家バル ベルデ・ルッソ
2026-05-06 10:30:20 - INFO - --------------------------------------------------------------------------------
2026-05-06 10:30:20 - INFO -   → No Google URL provided, searching by name
2026-05-06 10:30:20 - INFO -   → Search URL: https://www.google.com/maps/search/古民家バル+ベルデ・ルッソ
2026-05-06 10:30:21 - INFO -   → Place URL: https://www.google.com/maps/place/...
```

### JSON 로그 (`crawl_YYYYMMDD_HHMMSS.json`)
프로그래밍 분석을 위한 구조화된 로그:
```json
{
  "start_time": "2026-05-06T10:30:15.123456",
  "end_time": "2026-05-06T10:45:32.654321",
  "config": {
    "input_file": "...",
    "output_dir": "...",
    "start": 0,
    "end": null,
    "headless": true,
    "review_count": 30
  },
  "summary": {
    "total": 108,
    "success": 105,
    "failed": 3
  },
  "stores": [
    {
      "index": 0,
      "store_name": "ひとくち餃子の頂 銀天町店",
      "status": "success",
      "url": "https://www.google.com/maps/place/...",
      "review_count": 11,
      "has_popular_times": true,
      "output_file": "0000_ひとくち餃子の頂_銀天町店.json",
      "error": null
    },
    {
      "index": 1,
      "store_name": "古民家バル ベルデ・ルッソ",
      "status": "failed",
      "url": null,
      "review_count": 0,
      "has_popular_times": false,
      "output_file": null,
      "error": "Store not found on Google Maps"
    }
  ]
}
```

### 로그에 포함된 정보:
- ✅ **검색 쿼리**: 매장 검색에 사용된 쿼리
- ✅ **검색 URL**: Google Maps 검색 URL (전체 URL)
- ✅ **매장 URL**: 찾은 매장의 Google Maps URL (전체 URL)
- ✅ **리뷰 개수**: 추출된 리뷰 수
- ✅ **혼잡도 데이터**: 혼잡도 데이터 추출 여부
- ✅ **폐업 여부**: Google Maps 상단 배지의 `閉業` 감지 결과
- ✅ **성공/실패 상태**: 각 매장의 크롤링 결과
- ✅ **오류 메시지**: 실패한 경우 상세한 오류 내용
- ✅ **출력 파일 경로**: 저장된 JSON 파일 경로
- ✅ **통계 요약**: 전체/성공/실패 개수, 성공률

## 필수 패키지

Playwright 설치:

```bash
pip install playwright beautifulsoup4
playwright install chromium
```

또는 npm 스크립트 사용:

```bash
pnpm crawler:setup
```

## 문제 해결

### Popular times와 Reviews가 크롤링되지 않을 때

**증상:** Place URL은 찾았지만 `popular_times: null`, `reviews: []`로 저장됨

**해결 방법:**

1. **디버그 모드로 실행:**
```bash
cd crawler/src/google
python start.py config.debug.json
```

2. **config.debug.json 설정 확인:**
```json
{
  "end": 1,           // 1개만 테스트
  "headless": false,  // 브라우저 표시
  "timeout_seconds": 60,  // 타임아웃 증가
  "log_level": "DEBUG"  // 상세 로그
}
```

3. **브라우저에서 확인:**
   - 리뷰 탭이 자동으로 클릭되는가?
   - 스크롤이 발생하는가?
   - Popular times 그래프가 보이는가?

4. **로그 확인:**
```bash
tail -f crawler/outputs/google_crawler/logs/crawl_*.log
```

상세한 해결 방법은 [TROUBLESHOOTING_KR.md](./TROUBLESHOOTING_KR.md)를 참고하세요.

### 브라우저가 표시되지 않을 때

config.json에서 `headless: false`로 설정하면 항상 브라우저가 표시됩니다.

### 로그인이 필요한 경우

Google Maps에서 로그인이 필요한 경우, 크롤러가 자동으로 감지하고 브라우저를 표시합니다. 수동으로 로그인하면 크롤러가 계속 진행됩니다.

### 선택자가 작동하지 않을 때

크롤러는 이제 여러 선택자를 자동으로 시도합니다:

**Popular times:**
- `.UmE4Qe`
- `[aria-label*="人気のある時間帯"]`
- `[aria-label*="Popular times"]`
- `div[jsaction*="popular"]`

**Reviews:**
- `.jftiEf`
- `div[data-review-id]`
- `[jsaction*="review"]`
- `div.fontBodyMedium`

만약 모든 선택자가 실패하면, `google_crawler.py`에서 새로운 선택자를 추가해야 합니다.

## 크롤링 방식

크롤러는 다음 로직으로 동작합니다:

1. **Tabelog JSON 파일 로드**
   - `stores` 배열에서 각 매장의 `name`과 `google_url` 추출

2. **Google URL 우선 사용**
   - `google_url` 필드가 있으면 해당 URL로 직접 접속
   - 더 정확하고 빠른 크롤링 가능

3. **자동 검색 폴백**
   - `google_url`이 없으면 매장 이름으로 Google Maps 검색
   - 첫 번째 검색 결과 사용

4. **데이터 추출**
   - 리뷰 크롤링 (설정한 개수만큼)
   - 혼잡도 데이터 추출

## 로그 예시

실제 크롤링 시 다음과 같은 로그가 생성됩니다:

**Google URL 사용:**
```
2026-05-06 10:30:16 - INFO - [1/10] Crawling: ひとくち餃子の頂 銀天町店
2026-05-06 10:30:16 - INFO - --------------------------------------------------------------------------------
2026-05-06 10:30:16 - INFO -   → Using provided Google URL: https://www.google.com/maps/search/?api=1&query=%E3%81%B2%E3%81%A8%E3%81%8F%E3%81%A1%E9%A4%83%E5%AD%90%E3%81%AE%E9%A0%82...
2026-05-06 10:30:17 - INFO -   → Place URL: https://www.google.com/maps/place/ひとくち餃子の頂+銀天町店/@33.5921963,130.4185873,17z/...
2026-05-06 10:30:20 - INFO -   ✓ Success: ひとくち餃子の頂 銀天町店
2026-05-06 10:30:20 - INFO -     - URL: https://www.google.com/maps/place/...
2026-05-06 10:30:20 - INFO -     - Reviews: 10
2026-05-06 10:30:20 - INFO -     - Popular times: Yes
2026-05-06 10:30:20 - INFO -     - Saved to: 0000_ひとくち餃子の頂_銀天町店.json
```

**이름으로 검색:**
```
2026-05-06 10:30:22 - INFO - [2/10] Crawling: 古民家バル ベルデ・ルッソ
2026-05-06 10:30:22 - INFO - --------------------------------------------------------------------------------
2026-05-06 10:30:22 - INFO -   → No Google URL provided, searching by name
2026-05-06 10:30:22 - INFO -   → Search URL: https://www.google.com/maps/search/古民家バル+ベルデ・ルッソ
2026-05-06 10:30:23 - INFO -   → Place URL: https://www.google.com/maps/place/...
```

모든 URL이 전체 형태로 로그에 기록됩니다!
