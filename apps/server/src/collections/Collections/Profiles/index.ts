import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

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
  endpoints: [],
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
