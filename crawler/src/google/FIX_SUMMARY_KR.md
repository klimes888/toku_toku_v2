# Popular times & Reviews 크롤링 문제 수정 요약

## 🔴 발견된 문제

### 1. 이중 페이지 로드
```python
# 문제: 페이지를 2번 로드하여 동적 콘텐츠 초기화
place_url = crawler.navigate_to_url(google_url)  # 1차 로드
raw_data = crawler.crawl_place(place_url)        # 2차 로드 (문제!)
```

### 2. 대기 시간 부족
```python
# 문제: Google Maps는 5초 이상 필요한데 2초만 대기
time.sleep(2)  # ❌ 너무 짧음
```

### 3. 단일 선택자 의존
```python
# 문제: 하나의 선택자만 사용, Google이 변경하면 실패
element = page.query_selector('.UmE4Qe')  # 이것만 시도
```

### 4. 비효율적인 리뷰 탭 찾기
```python
# 문제: 모든 버튼 순회, 느리고 오류 발생 가능
for button in page.query_selector_all('button'):  # 모든 버튼!
    if 'レビュー' in button.inner_text():
        button.click()
```

## 🟢 적용된 수정

### 1. 이중 로드 제거
```python
# 수정: already_on_page 플래그 추가
def crawl_place(self, place_url, already_on_page=False):
    if not already_on_page:
        self.page.goto(place_url)  # 필요할 때만 로드

# start.py에서 플래그 사용
raw_data = crawler.crawl_place(place_url, already_on_page=True)
```

**효과:** 페이지 재로딩 방지, 동적 콘텐츠 유지 ✅

### 2. 대기 시간 증가
```python
# 수정: 2초 → 5초로 증가
time.sleep(5)  # 동적 콘텐츠 완전 로딩 대기
```

**효과:** Popular times와 리뷰 데이터 완전히 로드 ✅

### 3. 다중 선택자 전략
```python
# 수정: 여러 선택자 순차적으로 시도
selectors = [
    '.UmE4Qe',                          # 기존 선택자
    '[aria-label*="人気のある時間帯"]',  # 일본어 aria-label
    '[aria-label*="Popular times"]',    # 영어 aria-label
    'div[jsaction*="popular"]',         # jsaction 속성
]

for selector in selectors:
    element = page.query_selector(selector)
    if element:
        return element.inner_html()  # 첫 번째 성공한 선택자 사용
```

**효과:** Google이 HTML 구조를 변경해도 작동 ✅

### 4. 스마트한 리뷰 탭 찾기
```python
# 수정: 3단계 전략
# 전략 1: aria-label로 직접 찾기 (가장 정확)
review_tab = page.query_selector('button[aria-label*="レビュー"]')

# 전략 2: role="tab"인 버튼만 확인 (효율적)
for button in page.query_selector_all('button[role="tab"]'):
    if 'レビュー' in button.inner_text():
        button.click()

# 전략 3: 최대 100개 버튼만 확인 (안전장치)
for button in page.query_selector_all('button')[:100]:
    if 'レビュー' in button.inner_text():
        button.click()
```

**효과:** 빠르고 정확한 탭 찾기, 타임아웃 방지 ✅

### 5. 향상된 스크롤 로직
```python
# 수정: 스크롤 시도 증가, 대기 시간 증가
max_attempts = 15  # 10 → 15로 증가
time.sleep(1.5)    # 1초 → 1.5초로 증가

# 여러 선택자로 리뷰 개수 확인
current_count = max(
    len(page.query_selector_all('.jftiEf')),
    len(page.query_selector_all('div[data-review-id]')),
    len(page.query_selector_all('[jsaction*="review"]'))
)
```

**효과:** 더 많은 리뷰 로드, 다양한 HTML 구조 대응 ✅

## 📊 예상 개선 효과

### Before (수정 전)
```json
{
  "url": "https://www.google.com/maps/place/...",
  "popular_times": null,        // ❌ 실패
  "reviews": [],                // ❌ 실패
  "review_count": 0             // ❌ 실패
}
```

### After (수정 후)
```json
{
  "url": "https://www.google.com/maps/place/...",
  "popular_times": {            // ✅ 성공
    "sun": { "closed": false, "hours": { "18": 49, "19": 59 } },
    "mon": { "closed": false, "hours": { ... } }
  },
  "reviews": [                  // ✅ 성공
    {
      "rating": 4,
      "user": { "name": "みぃ", "local_guide": true },
      "review_text": "家族で来店...",
      "review_date": "4 か月前"
    }
  ],
  "review_count": 10            // ✅ 성공
}
```

## 🧪 테스트 방법

### 1단계: 디버그 모드로 1개만 테스트
```bash
cd crawler/src/google
python start.py config.debug.json
```

### 2단계: 로그 확인
```bash
tail -f crawler/outputs/google_crawler/logs/crawl_*.log
```

**확인 사항:**
- ✅ `DEBUG - Found popular times with selector: ...`
- ✅ `DEBUG - Found review tab by aria-label`
- ✅ `DEBUG - Found X reviews with selector: ...`

### 3단계: 출력 파일 확인
```bash
cat crawler/outputs/google_crawler/0000_*.json | jq .
```

**확인 사항:**
- ✅ `popular_times` 객체에 데이터 있음
- ✅ `reviews` 배열에 데이터 있음
- ✅ `review_count` > 0

### 4단계: 프로덕션 실행
```bash
# config.json 수정 (end: null, headless: true)
python start.py config.json
```

## 📁 수정된 파일 목록

1. **crawler/src/google/google_crawler.py**
   - `crawl_place()`: `already_on_page` 파라미터 추가, 대기 시간 증가
   - `_extract_popular_times()`: 다중 선택자 전략 적용
   - `_extract_reviews()`: 다중 선택자 전략 적용
   - `_click_reviews_tab()`: 3단계 전략 구현
   - `_scroll_reviews_panel()`: 스크롤 시도 및 대기 시간 증가

2. **crawler/src/google/start.py**
   - `crawl_place()` 호출 시 `already_on_page=True` 전달

3. **crawler/src/google/config.debug.json**
   - `end: 1` (1개만 테스트)
   - `timeout_seconds: 60` (타임아웃 증가)

4. **crawler/src/google/TROUBLESHOOTING_KR.md**
   - 새로운 문제 해결 섹션 추가

5. **crawler/src/google/README_KR.md**
   - 문제 해결 가이드 업데이트

## 🎯 다음 단계

1. **디버그 모드로 테스트**
   ```bash
   cd crawler/src/google
   python start.py config.debug.json
   ```

2. **결과 확인**
   - 브라우저 창에서 동작 관찰
   - 로그에서 DEBUG 메시지 확인
   - 출력 JSON 파일 검증

3. **문제 발생 시**
   - `TROUBLESHOOTING_KR.md` 참고
   - 로그와 스크린샷 확인
   - 필요시 선택자 추가 업데이트

4. **성공 시 프로덕션 실행**
   ```bash
   python start.py config.json
   ```

## 💡 핵심 개선 포인트

1. **안정성 ⬆️**: 이중 로드 제거로 페이지 상태 유지
2. **로드 시간 ⬆️**: 대기 시간 증가로 동적 콘텐츠 완전 로딩
3. **유연성 ⬆️**: 다중 선택자로 HTML 구조 변경 대응
4. **효율성 ⬆️**: 스마트한 탭 찾기로 타임아웃 방지
5. **디버깅 ⬆️**: 상세한 로그로 문제 진단 용이
