# toku-toku Frontend Design System

toku-toku의 프론트엔드는 “Lantern Warmth”를 기준으로 설계한다. 이 테마는 따뜻한 이자카야 분위기, 크림/베이지 계열의 안정적인 바탕, 적당히 도드라지는 앰버와 레드 포인트를 중심으로 한다. 화면은 정보 탐색을 우선하며, 카드형 리스트와 필터, 상태 배지, 가벼운 그림자를 통해 친근하고 신뢰감 있는 인상을 만든다.

현재 저장소 스냅샷 기준으로는 `apps/app/src/app/globals.css`에 테마 토큰이 정의되어 있고, `apps/app/src/app/layout.tsx`에서 `bg-background`와 `text-foreground`가 적용된다. `apps/app/src/app/page.tsx`는 아직 단순한 플레이스홀더이므로, 아래 문서는 현재 토큰 체계와 앞으로의 매장 탐색 UI가 따라야 할 일관된 디자인 규칙을 함께 정리한다.

## 1. Design Concept

- 핵심 인상은 “따뜻한 조명 아래의 이자카야 메뉴판”이다.
- 크림색 배경 위에 붉은 포인트와 앰버 하이라이트를 얹어 친숙하지만 가볍지 않게 보이도록 한다.
- 카드 기반 레이아웃을 사용해 매장 정보를 빠르게 스캔하게 한다.
- Korean UX 카피는 친근하고 추천 중심으로 유지한다.
- 과한 대비나 차가운 블루 계열은 지양하고, 둥근 모서리와 부드러운 경계로 전체 톤을 맞춘다.

대표 카피 예시:

- “오늘은 어떤 이자카야로 갈까요?”
- “혼술 레벨로 빠르게 고르기”
- “조건에 맞는 매장을 찾지 못했어요.”

## 2. Theme Tokens

### Light Mode

`globals.css`의 `:root`에 정의된 라이트 모드는 다음 값을 사용한다.

| Token | CSS 변수 | 값 | 역할 |
|---|---|---:|---|
| background | `--background` | `#fff8f3` | 전체 페이지의 기본 바탕색. 크림 톤으로 따뜻한 첫인상을 만든다. |
| foreground | `--foreground` | `#2b2623` | 기본 본문 텍스트 색. 가장 높은 가독성을 담당한다. |
| card | `--card` | `#fff1e7` | 카드, 패널, 떠 있는 표면의 배경색. 배경보다 한 단계 깊은 온도를 준다. |
| card foreground | `--card-foreground` | `#2b2623` | 카드 내부 텍스트 색. |
| primary | `--primary` | `#d54a3a` | 주요 CTA, 활성 상태, 핵심 강조 요소에 쓰는 따뜻한 레드. |
| primary foreground | `--primary-foreground` | `#ffffff` | primary 버튼이나 강조 배경 위의 텍스트 색. |
| secondary | `--secondary` | `#f2b446` | 보조 강조, 상태 배지, 하이라이트 칩에 쓰는 앰버. |
| secondary foreground | `--secondary-foreground` | `#2b2623` | secondary 배경 위의 텍스트 색. |
| muted | `--muted` | `#eed9c8` | 구획 배경, 보조 입력 영역, 낮은 우선순위 정보의 배경색. |
| muted foreground | `--muted-foreground` | `#6b625e` | 설명문, 보조 라벨, 덜 강조된 텍스트 색. |
| accent | `--accent` | `#7a4e2a` | 깊이를 주는 브라운 계열 포인트. 링크, 보조 CTA, 따뜻한 강조에 사용한다. |
| accent foreground | `--accent-foreground` | `#fff8f3` | accent 배경 위의 텍스트 색. |
| destructive | `--destructive` | `#8f2a1f` | 삭제, 경고, 위험한 행위에만 쓰는 강한 경고색. |
| destructive foreground | `--destructive-foreground` | `#ffffff` | destructive 배경 위의 텍스트 색. |
| border | `--border` | `rgba(43, 38, 35, 0.14)` | 카드와 패널의 경계선, 입력 경계선, 구획선. |
| input | `--input` | `rgba(43, 38, 35, 0.18)` | 입력 필드의 기본 테두리와 경계 톤. border보다 약간 명확하다. |
| ring | `--ring` | `rgba(242, 180, 70, 0.28)` | focus-visible 아웃라인과 키보드 포커스 상태. |

### Dark Mode

`globals.css`의 `.dark`에 정의된 다크 모드는 동일한 의미 체계를 유지하되, 배경만 깊게 내려가고 텍스트는 따뜻한 아이보리로 반전된다.

| Token | CSS 변수 | 값 | 역할 |
|---|---|---:|---|
| background | `--background` | `#111` | 전체 페이지의 기본 배경. 검정보다 약간 부드러운 charcoal 톤이다. |
| foreground | `--foreground` | `#f9e9d5` | 기본 본문 텍스트 색. 어두운 배경 위에서 따뜻하고 읽기 쉽다. |
| card | `--card` | `#261c18` | 카드, 패널, 떠 있는 표면의 배경색. 배경보다 한 단계 밝아 영역을 분리한다. |
| card foreground | `--card-foreground` | `#f9e9d5` | 카드 내부 텍스트 색. |
| primary | `--primary` | `#c24131` | 주요 CTA, 활성 상태, 핵심 강조 요소에 쓰는 다크 모드용 레드. |
| primary foreground | `--primary-foreground` | `#ffffff` | primary 배경 위의 텍스트 색. |
| secondary | `--secondary` | `#e0aa48` | 보조 강조와 상태 배지에 쓰는 더 깊은 앰버. |
| secondary foreground | `--secondary-foreground` | `#1e1714` | secondary 배경 위의 텍스트 색. |
| muted | `--muted` | `#2a2019` | 낮은 우선순위 표면, 보조 구획, 비활성 영역의 배경색. |
| muted foreground | `--muted-foreground` | `#c9b7ae` | 보조 설명, 메타 정보, 희석된 텍스트 색. |
| accent | `--accent` | `#7a4e2a` | 깊이를 주는 브라운 포인트. 링크와 보조 강조에 사용한다. |
| accent foreground | `--accent-foreground` | `#fff8f3` | accent 배경 위의 텍스트 색. |
| destructive | `--destructive` | `#8f2a1f` | 위험한 행위, 삭제, 경고에 쓰는 색. |
| destructive foreground | `--destructive-foreground` | `#ffffff` | destructive 배경 위의 텍스트 색. |
| border | `--border` | `rgba(249, 233, 213, 0.16)` | 카드와 패널의 경계선. 다크 배경에서 과하지 않게 드러난다. |
| input | `--input` | `rgba(249, 233, 213, 0.22)` | 입력 필드의 기본 테두리와 경계 톤. |
| ring | `--ring` | `rgba(242, 180, 70, 0.32)` | focus-visible 아웃라인과 키보드 포커스 상태. |

## 3. Color Usage Guide

색상은 “분위기”보다 “역할”에 따라 사용한다. 새로운 컴포넌트를 만들 때는 직접 색을 고르기보다 아래 의미를 우선한다.

| Token | 용도 | 사용 예시 |
|---|---|---|
| background | 화면 기본 바탕 | 페이지 전체, 큰 섹션 배경 |
| foreground | 기본 텍스트 | 본문, 제목, 핵심 레이블 |
| card | 정보 단위 표면 | 매장 카드, 필터 패널, 요약 카드 |
| primary | 행동 유도 | 검색, 저장, 상세 보기, 주요 탭 활성화 |
| secondary | 보조 강조 | 상태 배지, 보조 필터, 추천 포인트 |
| muted | 낮은 우선순위 표면 | 구분 영역, inactive chip, 보조 패널 |
| muted foreground | 보조 텍스트 | 설명, 메타 정보, 빈도 낮은 라벨 |
| accent | 따뜻한 포인트 | 링크, 강조 텍스트, 작은 UI 장식 |
| destructive | 경고/위험 | 삭제, 초기화 중 위험한 액션 |
| border | 경계선 | 카드 테두리, 구획선, 표면 경계 |
| input | 입력 경계 | 텍스트 입력, select, 검색창 |
| ring | 포커스 상태 | keyboard focus, active form control outline |

실무 규칙:

- `background`와 `card`는 같은 온도대에 두되, 카드가 배경보다 살짝 더 깊어야 한다.
- `primary`는 정보 과잉을 막기 위해 가장 중요한 액션에만 쓴다.
- `secondary`는 강조는 하되 primary를 침범하지 않는 보조 신호로 쓴다.
- `muted`와 `muted-foreground`는 빈 상태, 필터 설명, 메타 정보에 적합하다.
- `border`와 `input`은 하드한 선 대신 부드러운 경계를 만든다.
- `ring`은 hover 효과가 아니라 접근성 포커스 신호로 사용한다.

## 4. Layout Principles

현재 홈 셸은 `apps/app/src/app/layout.tsx`에서 전역 배경과 글자색을 설정하고, 페이지는 가운데 정렬된 메인 컨테이너를 기준으로 구성한다. 앞으로의 매장 탐색 화면은 아래 구조를 표준으로 맞춘다.

### 홈 레이아웃

- 최대 너비는 `max-w-6xl`을 사용한다.
- 전체 여백은 `px-6 py-12`를 기본으로 하고, 섹션 간 간격은 `space-y-10`으로 유지한다.
- 상단에는 제목, 보조 설명, 보기 전환 토글을 배치한다.
- 필터 패널은 둥근 모서리와 경계선을 가진 별도 surface로 분리한다.
- 결과 영역은 카드 그리드로 구성한다.
- 목록 밀도는 `md:grid-cols-2`, `xl:grid-cols-3`를 기준으로 확장한다.

### 화면 구조

| 영역 | 역할 | 디자인 원칙 |
|---|---|---|
| Header | 페이지 맥락과 현재 탐색 상태 제공 | 제목은 크고 명확하게, 부제는 친근한 문장으로 짧게 |
| View toggle | 지도/목록 전환 | 현재 상태가 즉시 보이도록 `aria-pressed` 기반으로 표현 |
| Filter panel | 결과를 빠르게 좁히는 컨트롤 | 한 눈에 읽히는 카드형 surface, 과도한 테두리 금지 |
| Result grid | 매장 카드 표시 | 카드가 균일한 리듬을 유지하도록 정렬 |
| Loading state | 데이터 요청 중 피드백 | 스켈레톤 카드와 스피너를 조합 |
| Empty / error state | 결과 없음 또는 장애 안내 | 짧고 명확한 문장, 재시도 동선 제공 |

### 현재 구현 참고

- 현재 `page.tsx`는 테마를 설명하는 본격적인 탐색 화면이 아니라 간단한 플레이스홀더다.
- 다만 앱 전체는 이미 semantic token 기반으로 시작하고 있으므로, 추후 실서비스 화면은 여기 정의한 레이아웃 원칙을 따라야 한다.

## 5. Component Guidelines

### Store Cards

`StoreCard`는 매장 탐색의 가장 중요한 정보 단위다. 카드 하나만 봐도 운영 상태, 카테고리, 혼술 적합도, 대표 태그, 상세 진입 경로가 읽혀야 한다.

| 항목 | 요구사항 |
|---|---|
| 구조 | 이미지, 정보 영역, 배지 영역, CTA footer로 나눈다. |
| 시각 톤 | 둥근 모서리, 얇은 경계선, 부드러운 그림자를 사용한다. |
| 이미지 | 상단에 넓은 비율의 이미지 영역을 둔다. |
| overlay | 이미지 위에는 하단 쪽으로 짙어지는 gradient overlay를 넣어 텍스트 가독성을 확보한다. |
| 배지 | open status, category, solo level, tags를 작은 chip 형태로 표시한다. |
| footer | 지도 링크와 상세 보기 버튼을 배치한다. |
| 변형 | `default`와 `compact` 두 가지를 제공한다. |

#### Default Variant

- 탐색 리스트의 기본 밀도에 맞춘 표준 카드다.
- 이미지와 텍스트의 비중이 균형적이어야 한다.
- 상태 배지와 태그를 충분히 보여줘 스캔 속도를 높인다.

#### Compact Variant

- 지도 또는 밀집 리스트에서 사용한다.
- 이미지 영역을 줄이고 핵심 정보만 남긴다.
- 제목, 운영 상태, 대표 태그, CTA를 우선한다.

### Filter Panel

필터 패널은 결과를 줄이는 도구이지만, UI는 복잡해 보이면 안 된다. 한 덩어리의 조용한 표면처럼 보이되, 상호작용은 명확해야 한다.

구성 요소:

- 검색 입력창과 검색 아이콘
- 정렬 select
- 카테고리 select
- 혼술 레벨 selector
- 카드 결제 가능 여부 toggle
- 지금 영업 중 toggle
- 결과 수 badge
- 초기화(reset) 버튼

디자인 원칙:

- 입력과 select는 동일한 높이와 반경을 유지한다.
- 활성 토글은 `primary/15`, `primary/10`, `primary/40` 계열의 상태로 구분한다.
- 결과 수는 작고 선명한 badge로 표시한다.
- 초기화 버튼은 눈에 띄되, primary보다 한 단계 약한 강조로 둔다.

### Buttons

| 유형 | 스타일 | 사용 맥락 |
|---|---|---|
| Primary | `bg-primary`, `text-primary-foreground` | 가장 중요한 행동, 예: 검색 시작, 상세 진입 |
| Outline | 얇은 border와 투명 배경 | 보조 행동, 예: 필터 초기화, 보기 전환 |
| Ghost | 거의 배경이 없는 버튼 | 텍스트 보조 동작, 예: 닫기, 보조 링크 |

버튼 규칙:

- 모서리는 부드럽게 유지한다.
- hover는 밝기보다 배경의 살짝 다른 온도로 표현한다.
- pressed 상태는 즉시 느껴져야 한다.
- disabled 상태는 불투명도를 낮추고 pointer feedback을 줄인다.

### Badges

Badge는 장식이 아니라 메타데이터다. 정보의 우선순위를 건드리지 않고 빠르게 읽히는 크기로 유지한다.

- open status
- category
- solo level
- payment type
- special tags
- result count

Badge 스타일:

- 작고 둥근 pill 형태
- 과도한 대비 없이 가볍게 띄우기
- primary, secondary, muted를 상황에 맞게 변형

### Loading / Empty / Error States

#### Loading

- 스켈레톤 카드를 사용해 레이아웃 흔들림을 막는다.
- 추가 로딩이 있는 경우 작은 spinner를 함께 보여준다.
- 데이터가 들어올 위치를 사용자에게 미리 예측시킨다.

#### Empty

- 조건에 맞는 결과가 없을 때는 짧고 직접적인 문장을 쓴다.
- 예: “조건에 맞는 매장을 찾지 못했어요.”
- 초기화 버튼이나 필터 완화 제안을 함께 제공한다.

#### Error

- 네트워크 실패와 데이터 오류를 분리해 안내한다.
- 재시도 버튼은 명확하고 짧아야 한다.
- 에러 메시지는 원인보다 복구 경로를 우선한다.

## 6. Interaction Guidelines

- 이미지에는 hover 시 미세한 scale-up 또는 lift 효과를 준다.
- pressed 상태는 `aria-pressed`로 표현하고, 시각 상태도 함께 바꾼다.
- 무한 스크롤은 `IntersectionObserver`로 다음 페이지를 미리 불러오는 방식으로 처리한다.
- 로딩 중에는 스켈레톤 카드와 spinner를 함께 사용한다.
- 필터 초기화는 현재 선택값을 모두 기본값으로 되돌린다.
- focus-visible은 `ring` 토큰을 사용해 명확하게 보이게 한다.
- 전환은 Tailwind의 `transition`, `duration-200`, `ease-out` 계열로 짧고 부드럽게 유지한다.
- 카드, 토글, 버튼은 hover와 active가 과하지 않게 구분되어야 한다.

## 7. Accessibility Notes

- `lang="ko"`를 유지해 스크린 리더와 브라우저가 한국어 문맥으로 읽을 수 있게 한다.
- 버튼과 토글에는 `aria-pressed`, `aria-label`, 적절한 역할을 사용한다.
- 포커스 가능한 요소는 모두 keyboard navigation이 가능해야 한다.
- 색상만으로 상태를 구분하지 말고 텍스트와 아이콘을 함께 쓴다.
- 배지와 보조 텍스트는 충분한 대비를 유지하되, 본문보다 우선되지 않게 한다.
- 이미지에는 의미 있는 `alt` 텍스트를 제공한다.
- `focus-visible` 상태는 숨기지 말고, `ring` 토큰으로 일관되게 보여준다.
- 모션이 많은 경우에도 정보 자체는 모션 없이 이해 가능해야 한다.

## 8. Implementation Rules

- Tailwind utility classes를 사용한다.
- `globals.css`의 CSS variables를 우선 사용한다.
- 새로운 색을 하드코딩하지 말고, 필요하면 theme token에 추가한다.
- `bg-background`, `text-foreground`, `border-border`, `text-muted-foreground`, `bg-card`를 우선 사용한다.
- 둥근 모서리는 부드럽고 일관되게 유지한다.
- 전체 분위기는 따뜻한 이자카야 무드를 유지한다.
- 그림자와 경계선은 섬세하게 사용하고, 강한 대비는 피한다.
- light mode와 dark mode를 모두 지원해야 한다.
- 카드, 필터, 토글, 배지는 semantic token 기준으로 조합한다.
- 레이아웃은 정보 탐색 우선 순서를 해치지 않도록 구성한다.
- 기존 구현과 충돌하는 실험적 스타일은 별도 토큰 없이 도입하지 않는다.

