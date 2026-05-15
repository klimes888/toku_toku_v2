🧭 toku-toku Design System Overview

🎨 Design Philosophy

“등불의 따뜻함으로 빛나는 일본 선술집의 정취.”

toku-toku의 디자인은
사케・이자카야 문화의 따뜻함과 감성을 디지털 인터페이스에 담는 것을 목표로 합니다.
어둡고 따뜻한 분위기, 부드러운 조명, 단정한 타이포그래피,
그리고 감각적인 위젯 배치가 핵심입니다.그리고 감각적인 위젯 배치가 핵심입니다.

⸻

1. 🧩 Design System Architecture
   Layer
   Stack
   Description
   UI Framework
   ShadCN UI
   Radix 기반의 접근성 높은 컴포넌트 컬렉션
   UI Primitives
   Radix UI
   토글, 다이얼로그, 슬라이더 등 기반 컴포넌트
   Styling
   Tailwind CSS
   유틸리티 퍼스트 스타일링 시스템
   Icons
   Lucide Icons
   가벼운 SVG 아이콘 세트
   Typography
   Pretendard (KR), Noto Sans JP (JP), Inter (EN)
   다국어 대응 서체 세트

2. 🌗 Theme System

🔸 Theme Concept
• Primary mood: “등불 아래의 어둠”
어두운 공간 속에서 따뜻한 빛이 스며드는 분위기.
• Visual tone: 다크 모드 기반 + 오렌지빛 포인트
• Texture: 부드럽고 흐릿한 명암 대비 (Soft contrast)

Token
Color
Description
--background-dark
oklch(0.2679 0.0036 106.6427)
기본 다크 배경
--background-light
oklch(0.96 0.01 95.4)
밝은 테마용 배경
--accent-primary
oklch(0.75 0.15 40)
등불 오렌지 톤
--accent-secondary
oklch(0.68 0.12 80)
사케 유리 반사빛
--text-primary
oklch(0.93 0.02 90)
주요 텍스트 (밝은 톤)
--text-secondary
oklch(0.75 0.02 100)
보조 텍스트
--surface-card
oklch(0.32 0.01 110)
카드 / 위젯 배경
--surface-hover
oklch(0.37 0.02 110)
hover 시 강조 배경

3. 🧱 UI Components

⚙️ Core Components
• Button
• Variants: primary, ghost, outline
• Rounded: 2xl, Soft shadow
• Card
• Used for reviews, stores, badges
• Padding: p-4~6, Rounded corners, Low shadow
• Modal / Dialog
• Uses Radix.Dialog base
• Background blur: backdrop-blur-md
• Input / Select / Textarea
• Consistent border radius: rounded-xl
• Focus ring: ring-offset-amber-400
• Badge / Tag
• Semantic color-coded (store, user, system)
• Compact typography

📚 Advanced Widgets
Widget
Description
StoreCard
이자카야의 핵심 정보 표시 (사진, 평점, 태그, 좌석 타입 등)
ReviewList
사용자 리뷰 목록, store_review_photos 연동
PhotoCarousel
store_photos 기반 이미지 슬라이드 위젯
BadgeDisplay
store_badges 또는 user_badges 표기용
MapPreview
Google Maps 썸네일 + store_signals 기반 추천 강조
LanguageSwitcher
다국어 지원 (ko, ja, en)
ThemeToggle
dark / light / system 전환 (Tailwind class 기반)

5. 🌈 Color Hierarchy & Usage
   Layer
   Color Use
   Example
   Background
   Dark Neutral
   oklch(0.2679 0.0036 106.6427)
   Primary Accent
   Light Amber / Orange
   Button, highlight
   Secondary Accent
   Warm gray / sake beige
   Cards, dividers
   Error / Alert
   oklch(0.65 0.17 25)
   System warnings
   Success / Active
   oklch(0.72 0.14 140)
   Active / confirmed state
   Hover Layer
   10% lighter than base
   UI feedback

6. 🧠 Interaction Design
   • Motion: subtle fade-in / slide-up using Framer Motion
   (initial={{ opacity: 0, y: 10 }} → animate={{ opacity: 1, y: 0 }})
   • Feedback: hover glow, smooth transitions (200-300ms)
   • Focus states: high contrast border + amber glow
   • Depth: soft layered cards over muted backgrounds

⸻
