import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import { featureStoreInternalFieldAccess } from '@/access/field-access'

/*
  FeatureStores
  = AI가 매장 단위로 분석한 추천/매칭용 feature 요약 컬렉션

  FeatureTags가 target(stores/users) + type/value 단위의 개별 점수라면,
  FeatureStores는 특정 store에 대해 AI가 분석한 전체 feature 결과와 상태를 보관한다.

  목적:
  1. 크롤링 데이터, 리뷰, 평점, 메뉴, 좌석, 혼잡도 등을 기반으로 매장 feature를 AI 분석
  2. 분석 결과로 FeatureTags를 생성/갱신하기 전후의 원본 결과 저장
  3. 매장 추천 설명, 관리자 검수, 재분석 상태 관리에 활용

  권장 흐름:
  stores + reviews + ratings + menus + seats + popular_times
    -> AI 분석
    -> FeatureStores 저장
    -> FeatureTags 생성/갱신
    -> 유저 FeatureTags와 매칭
*/

export const FeatureStores: ExtendCollectType = {
  slug: 'feature_stores',
  labels: COLLECTION_LABELS.feature_stores,
  access: {
    read: () => true,
    create: () => true,
    update: () => true,
    delete: () => false,
  },
  admin: {
    useAsTitle: 'store',
    group: ADMIN_GROUPS.INTELLIGENCE,
    defaultColumns: [
      'store',
      'status',
      'overall_score',
      'confidence_score',
      'source',
      'analyzed_at',
    ],
  },
  fields: [
    {
      name: 'store',
      label: 'Store',
      type: 'relationship',
      relationTo: 'stores',
      required: true,
      unique: true,
      index: true,
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Analyzing', value: 'analyzing' },
        { label: 'Analyzed', value: 'analyzed' },
        { label: 'Approved', value: 'approved' },
        { label: 'Rejected', value: 'rejected' },
        { label: 'Failed', value: 'failed' },
      ],
      index: true,
    },
    {
      name: 'source',
      type: 'select',
      required: true,
      defaultValue: 'ai',
      options: [
        { label: 'AI', value: 'ai' },
        { label: 'Admin', value: 'admin' },
        { label: 'System', value: 'system' },
      ],
    },
    {
      name: 'model_name',
      type: 'text',
      access: {
        read: featureStoreInternalFieldAccess,
        update: featureStoreInternalFieldAccess,
      },
      admin: {
        description: 'AI 분석에 사용한 모델명',
      },
    },
    {
      name: 'overall_score',
      label: 'Overall Score',
      type: 'number',
      min: 0,
      max: 10,
      defaultValue: 0,
      admin: {
        description:
          '매장 전체 추천 적합도. 다른 매장과의 순위보다, 이 매장 데이터의 추천 가능성을 표현.',
      },
    },
    {
      name: 'confidence_score',
      label: 'Confidence Score',
      type: 'number',
      min: 0,
      max: 1,
      defaultValue: 0,
      admin: {
        description:
          'AI 분석 신뢰도. 리뷰/메뉴/평점 등 근거 데이터가 충분할수록 높음.',
      },
    },
    {
      name: 'summary',
      type: 'json',
      defaultValue: {
        ko: '',
        ja: '',
        en: '',
      },
      admin: {
        description: 'AI가 생성한 매장 추천 요약 문구',
      },
    },
    {
      name: 'recommendation_copy',
      type: 'json',
      defaultValue: {
        ko: '',
        ja: '',
        en: '',
      },
      admin: {
        description: '카드/상세페이지에서 보여줄 추천 문구',
      },
    },
    {
      name: 'feature_scores',
      label: 'Feature Scores',
      type: 'array',
      admin: {
        description:
          'AI가 분석한 type/value별 feature 점수. 이 데이터를 기반으로 FeatureTags를 생성/갱신한다.',
      },
      fields: [
        {
          name: 'type',
          type: 'select',
          required: true,
          options: [
            { label: 'drink', value: 'drink' },
            { label: 'purpose', value: 'purpose' },
            { label: 'store_type', value: 'store_type' },
            { label: 'mood', value: 'mood' },
            { label: 'age_group', value: 'age_group' },
            { label: 'budget', value: 'budget' },
            { label: 'nationality', value: 'nationality' },
            { label: 'gender_group', value: 'gender_group' },
            { label: 'companions', value: 'companions' },
            { label: 'food', value: 'food' },
          ],
        },
        {
          name: 'value',
          type: 'text',
          required: true,
        },
        {
          name: 'score',
          type: 'number',
          min: 0,
          max: 10,
          required: true,
          defaultValue: 0,
          admin: {
            description:
              '해당 매장 안에서 이 feature가 얼마나 강한지 나타내는 0~10 점수.',
          },
        },
        {
          name: 'popularity_score',
          type: 'number',
          min: 0,
          max: 10,
          defaultValue: 0,
          admin: {
            description:
              '리뷰 언급량, 메뉴 노출, 대표성 등을 기반으로 한 인기 점수.',
          },
        },
        {
          name: 'quality_score',
          type: 'number',
          min: 0,
          max: 10,
          defaultValue: 0,
          admin: {
            description:
              '리뷰 감성, 평점, 긍정 표현 등을 기반으로 한 품질/만족도 점수.',
          },
        },
        {
          name: 'confidence_score',
          type: 'number',
          min: 0,
          max: 1,
          defaultValue: 0,
          admin: {
            description: '해당 feature 점수의 신뢰도.',
          },
        },
        {
          name: 'reason',
          type: 'text',
          maxLength: 300,
        },
        {
          name: 'evidence',
          type: 'json',
          access: {
            read: featureStoreInternalFieldAccess,
            update: featureStoreInternalFieldAccess,
          },
          admin: {
            description:
              '리뷰 키워드, 메뉴 매칭, 평점, 좌석, 혼잡도 등 AI 판단 근거.',
          },
        },
      ],
    },
    {
      name: 'match_vector',
      type: 'json',
      defaultValue: {},
      admin: {
        description: '추천 매칭 계산용으로 정규화된 feature score map',
      },
    },
    {
      name: 'strong_features',
      label: 'Strong Features',
      type: 'array',
      admin: {
        description:
          '해당 매장의 대표 강점 feature. UI 추천 배지나 카드 문구에 사용.',
      },
      fields: [
        {
          name: 'type',
          type: 'text',
          required: true,
        },
        {
          name: 'value',
          type: 'text',
          required: true,
        },
        {
          name: 'label',
          type: 'json',
          defaultValue: {
            ko: '',
            ja: '',
            en: '',
          },
        },
        {
          name: 'score',
          type: 'number',
          min: 0,
          max: 10,
          defaultValue: 0,
        },
      ],
    },
    {
      name: 'weak_features',
      label: 'Weak Features',
      type: 'array',
      admin: {
        description:
          '추천에서 강조하지 않을 feature. 필터 제외나 관리자 검수 참고용.',
      },
      fields: [
        {
          name: 'type',
          type: 'text',
          required: true,
        },
        {
          name: 'value',
          type: 'text',
          required: true,
        },
        {
          name: 'reason',
          type: 'text',
          maxLength: 300,
        },
      ],
    },
    {
      name: 'input_snapshot',
      label: 'Input Snapshot',
      type: 'json',
      access: {
        read: featureStoreInternalFieldAccess,
        update: featureStoreInternalFieldAccess,
      },
      admin: {
        description:
          'AI 분석에 사용한 stores/reviews/ratings/menus/seats/popular_times 요약 데이터.',
      },
    },
    {
      name: 'raw_ai_response',
      label: 'Raw AI Response',
      type: 'json',
      access: {
        read: featureStoreInternalFieldAccess,
        update: featureStoreInternalFieldAccess,
      },
      admin: {
        description: 'AI 원본 응답. 디버깅 및 재분석용.',
      },
    },
    {
      name: 'error_message',
      type: 'textarea',
      access: {
        read: featureStoreInternalFieldAccess,
        update: featureStoreInternalFieldAccess,
      },
      admin: {
        condition: (_, siblingData) => siblingData?.status === 'failed',
      },
    },
    {
      name: 'analyzed_at',
      type: 'date',
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
    },
    {
      name: 'approved_at',
      type: 'date',
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
        },
        condition: (_, siblingData) => siblingData?.status === 'approved',
      },
    },
    {
      name: 'review_stats',
      type: 'json',
      defaultValue: {
        total_review_count: 0,
        analyzed_review_count: 0,
        language_counts: {},
        positive_ratio: 0,
      },
      admin: {
        description: 'AI가 몇개의 리뷰를 보고 판단했는가',
      },
    },
  ],
}
