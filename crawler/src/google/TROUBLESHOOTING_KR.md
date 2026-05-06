# Google Maps 크롤러 문제 해결 가이드

## ❌ 에러: Popular times와 Reviews가 크롤링되지 않음

### 문제 상황
- Place URL은 성공적으로 찾음 ✅
- 하지만 `popular_times: null`, `reviews: []`로 저장됨 ❌
- 로그에 `Reviews: 0`, `Popular times: No` 표시

### 🔍 원인 분석

#### 1. **이중 페이지 로드 문제**

기존 코드의 문제:
```python
# start.py에서 이미 Place URL로 이동
place_url = crawler.navigate_to_url(google_url)  # 페이지 1번 로드

# 그런데 crawl_place()에서 다시 로드!
raw_data = crawler.crawl_place(place_url)  # 페이지 2번 로드
# → 페이지 재로딩으로 동적 콘텐츠 초기화됨!
```

#### 2. **대기 시간 부족**

Google Maps Place 페이지도 동적 로딩:
- 지도 렌더링 (1-2초)
- 리뷰 데이터 로드 (1-2초)
- Popular times 그래프 렌더링 (1-2초)
- 기존 2초 대기 → **최소 5초 이상 필요**

#### 3. **CSS 선택자 변경**

Google Maps는 자주 HTML 구조를 변경합니다:
- `.UmE4Qe` → Popular times (변경되었을 수 있음)
- `.jftiEf` → 리뷰 아이템 (변경되었을 수 있음)
- 리뷰 탭 버튼 위치 변경

#### 4. **리뷰 탭 찾기 실패**

모든 버튼을 순회하다가:
- 잘못된 버튼 클릭
- 너무 많은 버튼으로 타임아웃
- 탭이 아닌 다른 요소 클릭

### ✅ 적용된 수정 사항

#### 수정 1: 이중 로드 제거

```python
# start.py - already_on_page=True 플래그 추가
raw_data = crawler.crawl_place(place_url, review_count=review_count, already_on_page=True)

# google_crawler.py - 이미 페이지에 있으면 건너뜀
if not already_on_page:
    self.page.goto(place_url, timeout=self.timeout_ms)
```

#### 수정 2: 대기 시간 증가

```python
# 2초 → 5초로 증가
time.sleep(5)
```

#### 수정 3: 다중 선택자 전략

```python
# Popular times - 여러 선택자 시도
selectors = [
    '.UmE4Qe',
    '[aria-label*="人気のある時間帯"]',
    '[aria-label*="Popular times"]',
    'div[jsaction*="popular"]',
]

# Reviews - 여러 선택자 시도
selectors = [
    '.jftiEf',
    'div[data-review-id]',
    '[jsaction*="review"]',
    'div.fontBodyMedium',
]
```

#### 수정 4: 스마트한 리뷰 탭 찾기

```python
# 전략 1: aria-label로 찾기
review_tab = page.query_selector('button[aria-label*="レビュー"]')

# 전략 2: role="tab"인 버튼만 확인
buttons = page.query_selector_all('button[role="tab"]')

# 전략 3: 최대 100개 버튼만 확인 (전체 순회 방지)
buttons = page.query_selector_all('button')[:100]
```

#### 수정 5: 향상된 스크롤 로직

```python
# 스크롤 시도 10회 → 15회 증가
max_attempts = 15

# 대기 시간 1초 → 1.5초 증가
time.sleep(1.5)

# 여러 선택자로 리뷰 개수 확인
current_count = max(
    len(page.query_selector_all('.jftiEf')),
    len(page.query_selector_all('div[data-review-id]')),
    len(page.query_selector_all('[jsaction*="review"]'))
)
```

### 🧪 테스트 방법

#### 1단계: 디버그 모드 실행

```bash
cd crawler/src/google
python start.py config.debug.json
```

**설정 (config.debug.json):**
```json
{
  "start": 0,
  "end": 1,           // 1개만 테스트
  "headless": false,  // 브라우저 표시
  "review_count": 10,
  "timeout_seconds": 60,
  "log_level": "DEBUG"  // 상세 로그
}
```

#### 2단계: 로그 확인

```
DEBUG - Waiting for page to fully load...
DEBUG - Extracting popular times...
DEBUG - Found popular times with selector: .UmE4Qe
DEBUG - Extracting reviews...
DEBUG - Found review tab by aria-label
DEBUG - Found scrollable container: [role="main"]
DEBUG - Scroll attempt 1/15: 5 reviews
DEBUG - Found 10 reviews with selector: .jftiEf
```

#### 3단계: 브라우저 확인

브라우저 창에서:
1. Place 페이지가 제대로 열렸는가?
2. 리뷰 탭이 클릭되었는가?
3. 스크롤이 발생하는가?
4. Popular times 그래프가 보이는가?

#### 4단계: 출력 파일 확인

```bash
cat crawler/outputs/google_crawler/0000_*.json
```

확인 사항:
```json
{
  "popular_times": {
    "sun": { "closed": false, "hours": { ... } }
  },
  "reviews": [
    { "rating": 4, "user": { ... }, "review_text": "..." }
  ],
  "review_count": 10
}
```

### 📊 예상 결과

**성공 시:**
- `popular_times`: 요일별 혼잡도 데이터 ✅
- `reviews`: 10개의 리뷰 배열 ✅
- `review_count`: 10 ✅

**일부 성공 시:**
- Popular times만 추출됨 → 리뷰 탭 찾기 실패
- Reviews만 추출됨 → Popular times 없는 매장

**여전히 실패 시:**
- 선택자가 완전히 변경됨 → HTML 구조 분석 필요
- 페이지 로딩 타임아웃 → `timeout_seconds` 증가

## ❌ 에러: "Store not found on Google Maps"

### 문제 상황
- Tabelog JSON의 `google_url`로 브라우저에서 수동 접속 → ✅ 잘 작동
- Playwright로 접속 → ❌ "Store not found on Google Maps" 에러

### 🔍 원인 분석

#### 1. **Google Maps Search API URL의 특성**

Tabelog의 `google_url` 형식:
```
https://www.google.com/maps/search/?api=1&query=매장명+주소
```

이 URL의 동작:
- **브라우저**: 검색 → 결과 표시 → 클릭 → Place 페이지
- **Playwright**: 검색 → JavaScript 렌더링 필요 → **시간이 걸림**

#### 2. **타이밍 문제**

```python
# 기존 코드의 문제점
self.page.goto(url, timeout=10000)
time.sleep(2)  # ❌ 2초는 부족할 수 있음!

# Google Maps는:
# 1. 페이지 로드 (0.5초)
# 2. JavaScript 초기화 (1초)
# 3. 검색 쿼리 실행 (1-2초)
# 4. 지도 렌더링 (1초)
# 5. 검색 결과 표시 (1-2초)
# → 총 4-6초 필요할 수 있음
```

#### 3. **동적 콘텐츠 로딩**

Google Maps는 다음을 동적으로 로드합니다:
- 지도 타일
- 검색 결과 리스트
- 매장 정보
- 리뷰 데이터

**헤드리스 모드**에서는 더 느릴 수 있습니다!

### ✅ 해결 방법

#### 방법 1: 디버그 모드로 확인

`config.debug.json` 파일 사용:
```bash
cd crawler/src/google
python start.py config.debug.json
```

설정:
```json
{
  "start": 0,
  "end": 3,
  "headless": false,  // 브라우저 표시
  "timeout_seconds": 30,  // 타임아웃 증가
  "log_level": "DEBUG"  // 상세 로그
}
```

**확인 사항:**
1. 브라우저가 열리면서 어떻게 동작하는지 확인
2. 검색 결과가 표시되는지 확인
3. 로그에서 다음 확인:
   ```
   DEBUG - Navigating to: https://www.google.com/maps/search/?api=1&query=...
   DEBUG - Current URL after navigation: ...
   DEBUG - Found X place links
   DEBUG - First result href: ...
   ```

#### 방법 2: 대기 시간 증가

수정된 코드는 다음과 같이 개선되었습니다:
- ✅ 초기 대기 시간: 2초 → 3초
- ✅ 추가 대기 시간: 2초 (동적 콘텐츠용)
- ✅ 검색 결과 대기: 5초 → 15초
- ✅ 디버그 스크린샷/HTML 저장

#### 방법 3: 디버그 파일 확인

에러 발생 시 자동으로 저장되는 파일:
```
/tmp/google_crawler_debug/
  ├── error_1234567890.png      # 스크린샷
  └── error_1234567890.html     # HTML 소스
```

**확인해야 할 것:**
1. 스크린샷에 검색 결과가 보이는가?
2. HTML에 place 링크가 있는가?
3. 에러 메시지나 로그인 요구가 있는가?

### 🔧 추가 문제 해결

#### 문제 A: "로그인이 필요합니다"

**증상:**
- 브라우저에 "Sign in" 메시지 표시
- 검색 결과가 제한됨

**해결:**
```json
{
  "headless": false  // 브라우저 표시하고 수동 로그인
}
```

#### 문제 B: "지역 설정 문제"

**증상:**
- 일본 매장인데 다른 지역 결과 표시
- URL에 언어/지역 파라미터 필요

**해결:**
현재 구현에서는 Tabelog의 `google_url`이 이미 지역/언어 정보를 포함하고 있어야 합니다.

#### 문제 C: "봇 감지"

**증상:**
- CAPTCHA 표시
- "비정상적인 트래픽 감지" 메시지

**해결:**
1. `delay_seconds` 증가 (2초 → 5초)
2. User-Agent 설정 추가 (필요시)
3. 헤드리스 모드 해제

### 📊 디버깅 체크리스트

실행 전:
- [ ] `config.debug.json` 설정 확인
- [ ] `headless: false`로 브라우저 표시
- [ ] `log_level: "DEBUG"`로 상세 로그 활성화
- [ ] `start: 0, end: 3`으로 테스트 범위 제한

실행 중:
- [ ] 브라우저가 올바르게 열리는가?
- [ ] Google Maps 페이지가 로드되는가?
- [ ] 검색 결과가 표시되는가?
- [ ] 로그에 "Found X place links" 메시지가 있는가?

에러 발생 시:
- [ ] `/tmp/google_crawler_debug/` 디렉토리 확인
- [ ] 스크린샷에서 무엇이 보이는가?
- [ ] HTML 파일에서 에러 메시지 검색
- [ ] 로그에서 마지막 DEBUG 메시지 확인

### 🚀 권장 설정

**개발/디버깅:**
```json
{
  "headless": false,
  "timeout_seconds": 30,
  "delay_seconds": 3,
  "log_level": "DEBUG",
  "start": 0,
  "end": 5
}
```

**프로덕션:**
```json
{
  "headless": true,
  "timeout_seconds": 20,
  "delay_seconds": 1,
  "log_level": "INFO",
  "start": 0,
  "end": null
}
```

### 💡 팁

1. **첫 실행은 항상 디버그 모드로**
   ```bash
   python start.py config.debug.json
   ```

2. **브라우저로 수동 확인**
   - `google_url`을 브라우저에 붙여넣기
   - 어떤 과정을 거쳐 매장 페이지로 이동하는지 관찰
   - 소요 시간 측정

3. **로그 분석**
   - `logs/` 디렉토리의 최신 로그 확인
   - "DEBUG" 라인 집중 분석
   - URL 변화 추적

4. **점진적 확장**
   - 3개 매장으로 테스트 성공 → 10개로 확장
   - 10개 성공 → 50개로 확장
   - 안정성 확인 후 전체 실행

### 📝 자주 묻는 질문

**Q: 브라우저에서는 되는데 왜 Playwright에서는 안 되나요?**

A: Google Maps는 JavaScript로 동적으로 콘텐츠를 로드합니다. 브라우저에서는 사람이 기다리지만, Playwright는 코드로 타이밍을 제어해야 합니다. 대기 시간이 부족하면 콘텐츠가 로드되기 전에 체크할 수 있습니다.

**Q: 모든 매장에서 에러가 나나요?**

A: 아닐 수 있습니다. 일부는 성공하고 일부는 실패할 수 있습니다. 이는 네트워크 속도, 서버 응답 시간, 페이지 복잡도에 따라 다릅니다.

**Q: headless: false로 하면 느려지나요?**

A: 실제로는 비슷하거나 오히려 빠를 수 있습니다. 헤드리스 모드는 리소스를 절약하지만 일부 경우 렌더링이 더 느릴 수 있습니다.

**Q: 디버그 파일은 어디에 저장되나요?**

A: `/tmp/google_crawler_debug/` 디렉토리에 저장됩니다. 에러 발생 시에만 생성됩니다.
