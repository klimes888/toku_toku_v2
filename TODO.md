1. 매장 이름 현지 발음으로 프롬프트 수정
   1.1 매장 추천 등 /n 속성 추가
2. open ai의 BATCH 이용하기
3. 북마크
4. 프로필
5. 앙케이트 (user feature 연동)
6. 매장 좋아요
7. OAuth
8. 검색 필터 추가

국적별 평가를 달리 했는가? ai에 해당 프롬프트를 반영하고 있는가?

## 아이디어

1. 메뉴 및 매장 사진이 제일 중요
2. 금연 여부 중요
3. 좌석 중요
4. 거리 중요

apps/server/src/collections/Stores/Stores/index.ts
rating: rating과 Rating Summaries의 tabelog, google의 평균값

apps/server/src/collections/Stores/Reviews/index.ts
reviewCount: reviewCount & ratings 값을 이용하되 기본 0.2, 그러나 ratings의 평균값에 따라 다름

storeLikes: 0.15

reviewLikes _ 0.10 +
views _ 0.12 +
recentActivity _ 0.10 제거
popularTimes _ 0.05 제거
