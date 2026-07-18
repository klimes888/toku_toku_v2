import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import {
  currentProfileEndpoint,
  updateCurrentProfileEndpoint,
} from './apis/me'

export const Profiles: ExtendCollectType = {
  slug: 'profiles',
  labels: COLLECTION_LABELS.profiles,
  access: {
    read: () => true,
    update: () => true,
    create: () => false,
    delete: () => false,
  },
  admin: {
    useAsTitle: 'nickname',
    group: ADMIN_GROUPS.ACCESS,
    defaultColumns: ['id', 'nickname', 'user'],
  },
  endpoints: [currentProfileEndpoint, updateCurrentProfileEndpoint],
  fields: [
    {
      name: 'user',
      label: {
        en: 'User',
        ko: '사용자',
      },
      type: 'relationship',
      relationTo: 'users',
      required: true,
      unique: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'thumbnail',
      type: 'relationship',
      relationTo: 'images',
    },
    {
      name: 'nickname',
      label: {
        en: 'Nickname',
        ko: '닉네임',
      },
      type: 'text',
      required: true,
      unique: true,
    },
    {
      name: 'occupation',
      label: {
        en: 'Occupation',
        ko: '직업',
      },
      type: 'select',
      options: [
        { label: { en: 'Office worker', ko: '남성' }, value: 'office' },
        { label: { en: 'Student', ko: '학생' }, value: 'student' },
        { label: { en: 'Job search plan', ko: '구직중' }, value: 'search' },
      ],
    },
    {
      name: 'gender',
      label: {
        en: 'Gender',
        ko: '성별',
      },
      type: 'select',
      options: [
        { label: { en: 'Male', ko: '남성' }, value: 'male' },
        { label: { en: 'Female', ko: '여성' }, value: 'female' },
        { label: { en: 'Other', ko: '기타' }, value: 'other' },
      ],
    },
    {
      name: 'age',
      label: {
        en: 'Age',
        ko: '나이',
      },
      type: 'number',
      min: 18,
      max: 99,
    },
    {
      name: 'country',
      label: {
        en: 'Country',
        ko: '국가',
      },
      type: 'select',
      defaultValue: 'etc',
      options: [
        { label: { en: 'Korea', ko: '한국' }, value: 'kr' },
        { label: { en: 'Japan', ko: '일본' }, value: 'jp' },
        { label: { en: 'China', ko: '중국' }, value: 'ch' },
        { label: { en: 'Other', ko: '그 외' }, value: 'etc' },
      ],
    },
    {
      name: 'languagePreference',
      label: {
        en: 'Language Preference',
        ko: '선호 언어',
      },
      type: 'select',
      defaultValue: 'ko',
      options: [
        { label: { en: 'Korean', ko: '한국어' }, value: 'ko' },
        { label: { en: 'Japanese', ko: '일본어' }, value: 'ja' },
        { label: { en: 'English', ko: '영어' }, value: 'en' },
      ],
    },
    {
      name: 'mbti_type',
      label: {
        en: 'MBTI Type',
        ko: 'MBTI 유형',
      },
      type: 'select',
      options: [
        { label: 'Unknown', value: 'unknown' },
        { label: 'INTJ', value: 'INTJ' },
        { label: 'INTP', value: 'INTP' },
        { label: 'ENTJ', value: 'ENTJ' },
        { label: 'ENTP', value: 'ENTP' },
        { label: 'INFJ', value: 'INFJ' },
        { label: 'INFP', value: 'INFP' },
        { label: 'ENFJ', value: 'ENFJ' },
        { label: 'ENFP', value: 'ENFP' },
        { label: 'ISTJ', value: 'ISTJ' },
        { label: 'ISFJ', value: 'ISFJ' },
        { label: 'ESTJ', value: 'ESTJ' },
        { label: 'ESFJ', value: 'ESFJ' },
        { label: 'ISTP', value: 'ISTP' },
        { label: 'ISFP', value: 'ISFP' },
        { label: 'ESTP', value: 'ESTP' },
        { label: 'ESFP', value: 'ESFP' },
      ],
      defaultValue: 'unknown',
      admin: {
        description: '유저가 직접 선택한 MBTI 유형. 선택하지 않을 수 있음.',
      },
    },
    {
      name: 'mbti_variant',
      label: {
        en: 'MBTI Variant',
        ko: 'MBTI 보조 축',
      },
      type: 'select',
      options: [
        { label: 'Unknown', value: 'unknown' },
        { label: 'Assertive', value: 'A' },
        { label: 'Turbulent', value: 'T' },
      ],
      defaultValue: 'unknown',
      admin: {
        description: '16Personalities식 A/T 확장 축.',
      },
    },
    {
      name: 'mbti_axes',
      label: {
        en: 'MBTI Axes',
        ko: 'MBTI 축별 점수',
      },
      type: 'group',
      admin: {
        description:
          '유저 성향의 축별 강도. 각 값은 0~100이며 반대 축과 합산해 해석한다.',
      },
      fields: [
        { name: 'introversion', type: 'number', min: 0, max: 100 },
        { name: 'extraversion', type: 'number', min: 0, max: 100 },
        { name: 'intuition', type: 'number', min: 0, max: 100 },
        { name: 'sensing', type: 'number', min: 0, max: 100 },
        { name: 'thinking', type: 'number', min: 0, max: 100 },
        { name: 'feeling', type: 'number', min: 0, max: 100 },
        { name: 'perceiving', type: 'number', min: 0, max: 100 },
        { name: 'judging', type: 'number', min: 0, max: 100 },
        { name: 'assertive', type: 'number', min: 0, max: 100 },
        { name: 'turbulent', type: 'number', min: 0, max: 100 },
      ],
    },
    {
      name: 'mbti_source',
      label: {
        en: 'MBTI Source',
        ko: 'MBTI 출처',
      },
      type: 'select',
      options: [
        { label: 'User', value: 'user' },
        { label: 'Survey', value: 'survey' },
        { label: 'Inferred', value: 'inferred' },
      ],
      admin: {
        description: 'MBTI 정보가 입력되거나 추론된 경로.',
      },
    },
    {
      name: 'mbti_updated_at',
      label: {
        en: 'MBTI Updated At',
        ko: 'MBTI 갱신 시각',
      },
      type: 'date',
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
    },
    {
      name: 'preference_cards',
      label: {
        en: 'Preference Cards',
        ko: '취향 카드',
      },
      type: 'json',
      defaultValue: [],
      admin: {
        description:
          '프로필 UI에서 유저가 직접 조작한 취향 카드 상태. feature_users 매핑 전 원본 UI 상태.',
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'relationshipStatus',
          label: {
            en: 'Relationship Status',
            ko: '관계 상태',
          },
          type: 'select',
          defaultValue: 'unknown',
          options: [
            { label: { en: 'Single', ko: '싱글' }, value: 'single' },
            {
              label: { en: 'In a Relationship', ko: '연애 중' },
              value: 'in_relationship',
            },
            {
              label: { en: 'Married', ko: '기혼' },
              value: 'married',
            },
            { label: { en: 'Unknown', ko: '알 수 없음' }, value: 'unknown' },
          ],
        },
        {
          name: 'visibility',
          label: {
            en: 'Visibility',
            ko: '공개 여부',
          },
          type: 'select',
          defaultValue: 'public',
          options: [
            { label: { en: 'Public', ko: '공개' }, value: 'public' },
            { label: { en: 'Private', ko: '비공개' }, value: 'private' },
          ],
        },
      ],
    },
    {
      name: 'lastActiveAt',
      label: {
        en: 'Last Active At',
        ko: '마지막 활동 시각',
      },
      type: 'date',
    },
  ],
}
