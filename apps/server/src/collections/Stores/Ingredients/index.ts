import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

const options = [
  // 고기류
  { label: { en: 'meat', ko: '육고기' }, value: 'meat' },
  { label: { en: 'poultry', ko: '새고기' }, value: 'poultry' },
  { label: { en: 'fish', ko: '생선' }, value: 'fish' },
  { label: { en: 'shellfish', ko: '조개류' }, value: 'shellfish' },
  { label: { en: 'crustaceans', ko: '갑각류' }, value: 'crustaceans' },
  { label: { en: 'cephalopods', ko: '두족류' }, value: 'cephalopods' },
  {
    label: { en: 'echinoderms_and_others', ko: '극피동물/기타' },
    value: 'echinoderms_and_others',
  },
  { label: { en: 'roe_and_eggs', ko: '알/달걀' }, value: 'roe_and_eggs' },
  // 채소 / 과일
  { label: { en: 'vegetables', ko: '채소/야채' }, value: 'vegetables' },
  { label: { en: 'fruits', ko: '과일' }, value: 'fruits' },
  // 부위
  { label: { en: 'primary cuts', ko: '주요 부위' }, value: 'primary_cuts' },
  { label: { en: 'secondary cuts', ko: '2류 부위' }, value: 'secondary_cuts' },
  { label: { en: 'poultry cuts', ko: '조류 부위' }, value: 'secondary_cuts' },
  { label: { en: 'seafood cuts', ko: '해산물 부위' }, value: 'seafood_cuts' },
  { label: { en: 'offal', ko: '내장 부위' }, value: 'offal' },
  { label: { en: 'offafat and skin', ko: '지방/껍질' }, value: 'fat_and_skin' },
  { label: { en: 'special parts', ko: '특수 부위' }, value: 'special_parts' },
  { label: { en: 'plant cut', ko: '채소/과일 부위' }, value: 'plant_cuts' },
  // 발효 / 기타
  { label: { en: 'soy', ko: '간장 베이스' }, value: 'soy' },
  { label: { en: 'dairy', ko: '유제품' }, value: 'dairy' },
  { label: { en: 'grain', ko: '곡물 베이스' }, value: 'grain' },
  { label: { en: 'cheese', ko: '치즈' }, value: 'cheese' },
  { label: { en: 'milk', ko: '우유' }, value: 'milk' },
]

export const Ingredients: ExtendCollectType = {
  slug: 'ingredients',
  labels: COLLECTION_LABELS.ingredients,
  admin: {
    useAsTitle: 'title',
    group: ADMIN_GROUPS.STORES,
  },
  access: {
    read: () => true,
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  fields: [
    {
      name: 'title',
      type: 'json',
      required: true,
      defaultValue: {
        en: '',
        ja: '',
        ko: '',
      },
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
    },
    {
      name: 'order',
      type: 'number',
      defaultValue: 0,
    },
    {
      name: 'is_active',
      type: 'checkbox',
    },
    {
      name: 'icon',
      type: 'text',
    },
    {
      // 재료 or 부위
      name: 'type',
      type: 'text',
    },
    {
      // 재료/부위 이름
      name: 'value',
      type: 'text',
    },
    {
      name: 'categories',
      type: 'select',
      options,
    },
  ],
}
