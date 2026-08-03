======= 크롤링 순서 =======
출력물 (./crawler/outputs)
사전 실행 pnpm crawler:setup

1. crawler/src/list-up-store/config.json에서 base_urls 세팅하기 (원하는 타겟 크롤링하기 위해)

2. 무엇을 타겟으로 해야하는지 궁금하다면 crawler/src/list-up-store/README.md 를 참고할 것

3. /package.json의 crawler:list-up-store으로 리스트업하기 ⚠️ 실제 크롤링

4. root에서 pnpm crawler:google-maps 으로 구글맵 크롤링하면 3번의 list-up을 기준으로 (오래걸리기 때문)

5. pnpm crawler:tabelog-detail로 리스트업 된 목록을 타겟으로 상세페이지 크롤링 ⚠️ 실제 크롤링

- 만약 특정 페이지 (메뉴, 리뷰) 등이 크롤링 되지 않는다면 crawler/src/crawler/config.json 옵션이 꺼져있는지 확인할 것

6. pnpm crawler:cleanup으로 불필요한 데이터 제거 및 정규화 (이 시점에 타베로그 이미지 다운로드 시작)

7. pnpm crawler:extract 의미 데이터만 추출

8. pnpm crawler:dataization 실제로 데이터에 사용할 데이터만 추출

9. pnpm crawler:google-extract 앞서 구글 맵 크롤링이 끝났다면 의미 및 실 데이터만 추출

10. pnpm download:google-images 로 구글 이미지 다운로드


*** ‼️ 실패한 크롤링 재처리 방법
1. crawler:google-maps:retry-failed -- --execute
 - 모든 디렉토리에 대해 실패한 크롤링을 로그로 부터 찾아 list-up 한 데이터와 매핑해서 크롤링
2. pnpm crawler:google-maps:retry-failed -- [path] --execute
 - 특정 디렉토리 타겟으로 재 크롤링
3. pnpm crawler:google-maps:retry-failed -- \
  --logs-root [path] \
  --urls-file crawler/inputs/manual-google-urls.json \
  --execute
======= ai 순서 =======

- 카테고리 및 매장 title, desc 등 재작성, 번역, 주소 매핑해야하므로 크롤링 끝난 뒤 실행할 것

0. cd apps/ai/package.json 로 이동

1. pnpm start:trans:categories 카테고리 추가되지 않았다면 실행 후 보관하기 자주 바뀌지 않음
===> db/categories_data.sql가 있으니 이걸로 삽입해도 좋음 (지역 카테고리도 추가)
   root> docker exec -i toku-toku-postgres psql -U postgres -d toku_toku < db/categories_data.sql 하거나 merge:ai-categories

2. pnpm start:categorize 매장과 카테고리 ai로 연결하기 어떤 매장인지..(지역명 카테고리도?)
   ==> (start:menu-content와 통합) 매장, 메뉴 ai로 카테고리 연결 필요 및 메뉴 명 리라이트 작업 필요

<!-- 3. pnpm start:menu-content 로 메뉴 리라이트 및 번역 시작
  ==> pnpm repair:menu-content 로 실패한 raw 항목이 있다면 json으로 변경한 뒤 스키마 수정 후 스크립트 실행 -->
  
4. pnpm start:store-content 로 이름 번역, 설명 번역, 주소 번역, 설명 작성(리라이트), tag  이자카야 매장이 맞는지 여부 등 작성 (is_izakaya 여부로 하위 ai 작성 여부를 판단함)

5. pnpm start:input-data로 크롤링 데이터에서 ai 평가를 위해 데이터 추출 (apps/ai/inputs)
6. pnpm start:snapshot-data ai에 넣을 최소 정보 추출
7. pnpm start:eval-stores으로 평가 시작 (6번 데이터를 참고)
8. pnpm start:post-processing:eval-stores SEED 데이터 삽입 전 후가공 (누락 데이터)
9. pnpm start:popularity로 매장 인기도 평가하기

**
app/ai 에서 start:store-content와 start:eval-stores, start:popularity로 데이터 생성했다면 
10. merge:ai-data로 start:store-content를 seed로 밀어 넣기
11. merge:ai-feature로 start:eval-stores 데이터 밀어 넣기
12. merge:ai-popularity로 start:popularity 데이터 밀어 넣기

======= seed 삽입 =======

- 향후 해당 데이터를 덤프하여 실데이터로 사용 예정

1. cd apps/server/package.json 로 진입

2. pnpm seed:crawling-data 실행하면 apps/server/src/inputs에 날짜별 폴더가 생성 됨

3. pnpm dev 하여 seed 데이터 삽입

4. merge:ai-data로 start:store-content를 seed로 밀어 넣기 (seed 후에는 원본 데이터가 교체되므로..)
5. merge:ai-feature로 start:eval-stores 데이터 밀어 넣기
확인해야 할 것
local storage는 minio를 이용함 (타베로그와 구글 이미지가 잘 저장되는지 확인)

6. merge:ai-categorize로 각 지역, 매장, 메뉴 카테고리 업데이트 하기


open AI batch 이용하기




================================== 실제 환경에서 진행하기 ========================
실행전에 --bundle-key {key} 붙이기 AI

크롤링
1. 기존 스크립트로 크롤링한 데이터를 중복 스킵하며 번들하기
2. 스크립트로 실 환경에 insert하기 

AI용 스냅샷
1. 크롤링 번들 데이터를 실 환경용 스냅샷으로 만들기 (스냅샷 번들)

AI 데이터
1. 스냅샷 번들을 타겟으로 AI 데이터로 만드는 스크립트 플래그 (AI 번들)