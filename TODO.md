✅ 1. 매장 이름 현지 발음으로 프롬프트 수정
✅ 1.1 매장 추천 등 /n 속성 추가 2. open ai의 BATCH 이용하기 3. 북마크
✅ 4. 프로필
✅ 5. 앙케이트 (user feature 연동) 6. 매장 좋아요
✅ 7. OAuth 8. 검색 필터 추가 (인기, 최근 트렌드, 기타 장르 속성)
✅ 9. 인기 평가 ai에게 맡기기

10. 환경 별 스토리지에 직접 upload하는 스크립트 만들기 (seed가 아니라)
    ✅ 10.1. 일단 크롤링 데이터를 하나로 모으는 (스토리지 업로드 전) 스크립트 만들기
11. 환경 별 db에 직접 upsert하는 crawler and ai outputs 스크립트 만들기
    ✅ 11.1. 일단 ai 데이터를 하나로 모으는 (스토리지 업로드 전) 스크립트 만들기
12. JOB 시간대 제대로 설정하기
13. ai 실행할 때 실행할 수 있는 토큰 설정하기

✅ 14. 지도 검색 리팩토링

향후 10만개 이상의 데이터를 처리할 때 병렬 처리(promise)　제대로 파악해두기 (아니면 타임아웃 걸려버림)

구글 리뷰 모든 리뷰 가져올 수 있는가?

정책 관리 컬렉션 생성

✅ 지역 카테고리는 구 까지만.. 동 포함하면 너무 많음

## 인기 평가

ranking_segments

- 역할: 어떤 조건의 랭킹을 만들지 정의하는 세그먼트
- 예시:
  - global: 전체 매장 랭킹
  - taste: 맛 중심 랭킹
  - gender: 특정 타깃군용 랭킹
  - custom: 운영자가 임의로 만든 랭킹

국적별 평가를 달리 했는가? ai에 해당 프롬프트를 반영하고 있는가?

## 아이디어md

1. 메뉴 및 매장 사진이 제일 중요
2. 금연 여부 중요
3. 좌석 중요
4. 거리 중요

매장과 유저의 mbti도 조사 필요

apps/server/src/collections/Stores/Stores/index.ts
rating: rating과 Rating Summaries의 tabelog, google의 평균값

apps/server/src/collections/Stores/Reviews/index.ts
reviewCount: reviewCount & ratings 값을 이용하되 기본 0.2, 그러나 ratings의 평균값에 따라 다름 낮을 수록 기본 점수에서 차감 (count랑 ratings값이 많다고 엄청 유리해지는 것을 방지)

StoreViewDailyStats 를 매일 생성 하려고 한다. 배치를 돌릴 것이다. 물론 apps/server/
src/collections/Collections/StoreViewTotals/index.ts 도 함께 업데이트 해서 누적시킬 것
이다.




=====
1. 특정 크롤링 데이터만 반영하는 스크립트 플래그와 로직 만들기
1.1. 서버 insert(seed)할 때, 스크립트로 입력하면 bundleKey를 찾아 
2. ai 번들 데이터를 insert하는 스크립트