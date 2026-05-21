recalculate-feature-users.ts
- Payload Job Task 정의
- 대상 profile 조회
- profile별 계산 함수 호출
- feature_users upsert

calculate-feature-user.ts
- profile, feature_tags, 행동 데이터 기반 rule 계산
- feature_scores 생성
- strong_preferences / weak_preferences 생성
- match_vector 생성

feature-vector.ts
- feature_scores → match_vector 변환 helper