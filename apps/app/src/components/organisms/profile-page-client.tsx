'use client'

import * as React from 'react'
import {
  Brain,
  ChevronLeft,
  Eye,
  Globe2,
  Languages,
  Minus,
  Pencil,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Search,
  UserRound,
} from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'

import {
  getMyProfileAction,
  updateMyProfileAction,
  type MyProfile,
} from '@/actions/profile.actions'
import { useAuthContext } from '@/context/AuthContext'
import { cn } from '@/lib/utils'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { AppHeader as SiteHeader } from '@/components/ui/app-header'

type PreferenceCard = {
  id: string
  type: string
  label: string
  value: string
  score: number
  confidence: number
  active: boolean
}

type MbtiType =
  | 'unknown'
  | 'INTJ'
  | 'INTP'
  | 'ENTJ'
  | 'ENTP'
  | 'INFJ'
  | 'INFP'
  | 'ENFJ'
  | 'ENFP'
  | 'ISTJ'
  | 'ISFJ'
  | 'ESTJ'
  | 'ESFJ'
  | 'ISTP'
  | 'ISFP'
  | 'ESTP'
  | 'ESFP'

type MbtiVariant = 'unknown' | 'A' | 'T'

type MbtiAxes = {
  introversion: number
  extraversion: number
  intuition: number
  sensing: number
  thinking: number
  feeling: number
  perceiving: number
  judging: number
  assertive: number
  turbulent: number
}

type MbtiState = {
  type: MbtiType
  variant: MbtiVariant
  axes: MbtiAxes
}

type MbtiAxisPair = {
  left: keyof MbtiAxes
  leftCode: string
  leftLabel: string
  right: keyof MbtiAxes
  rightCode: string
  rightLabel: string
}

type ProfileBasics = {
  country: 'kr' | 'jp' | 'ch' | 'etc'
  languagePreference: 'ko' | 'ja' | 'en'
  nickname: string
  visibility: 'public' | 'private'
}

const SAMPLE_PREFERENCES: PreferenceCard[] = [
  {
    id: 'purpose-drink-alone',
    type: '목적',
    label: '혼자 편하게 마시기',
    value: 'purpose:drink_alone',
    score: 8,
    confidence: 0.92,
    active: true,
  },
  {
    id: 'mood-quiet',
    type: '분위기',
    label: '조용한 분위기',
    value: 'mood:quiet',
    score: 7,
    confidence: 0.86,
    active: true,
  },
  {
    id: 'store-counter',
    type: '좌석',
    label: '카운터 선호',
    value: 'store_type:counter_friendly',
    score: 7,
    confidence: 0.78,
    active: true,
  },
  {
    id: 'food-local',
    type: '음식',
    label: '로컬 음식 탐방',
    value: 'food:local_specialty',
    score: 9,
    confidence: 0.88,
    active: true,
  },
  {
    id: 'budget-low',
    type: '예산',
    label: '부담 없는 가격',
    value: 'budget:low_price',
    score: 6,
    confidence: 0.7,
    active: true,
  },
  {
    id: 'purpose-meet-people',
    type: '교류',
    label: '새로운 사람과 대화',
    value: 'purpose:meet_people',
    score: 4,
    confidence: 0.55,
    active: false,
  },
]

const AVAILABLE_PREFERENCES: PreferenceCard[] = [
  ...SAMPLE_PREFERENCES,
  {
    id: 'drink-sake',
    type: '술',
    label: '일본 술 경험',
    value: 'drink:sake',
    score: 7,
    confidence: 0.7,
    active: true,
  },
  {
    id: 'drink-beer',
    type: '술',
    label: '맥주와 가벼운 안주',
    value: 'drink:beer',
    score: 6,
    confidence: 0.68,
    active: true,
  },
  {
    id: 'mood-lively',
    type: '분위기',
    label: '활기찬 분위기',
    value: 'mood:lively',
    score: 6,
    confidence: 0.65,
    active: true,
  },
  {
    id: 'mood-local',
    type: '분위기',
    label: '현지감 있는 공간',
    value: 'mood:local',
    score: 8,
    confidence: 0.74,
    active: true,
  },
  {
    id: 'store-yatai',
    type: '매장',
    label: '야타이',
    value: 'store_type:yatai',
    score: 8,
    confidence: 0.76,
    active: true,
  },
  {
    id: 'store-standing',
    type: '매장',
    label: '스탠딩 바',
    value: 'store_type:tachinomi',
    score: 7,
    confidence: 0.72,
    active: true,
  },
  {
    id: 'companions-friends',
    type: '동행',
    label: '친구와 방문',
    value: 'companions:friends',
    score: 6,
    confidence: 0.67,
    active: true,
  },
  {
    id: 'purpose-language-practice',
    type: '목적',
    label: '일본어 실전 대화',
    value: 'purpose:language_practice',
    score: 7,
    confidence: 0.72,
    active: true,
  },
]

const MBTI_TYPES: MbtiType[] = [
  'unknown',
  'INTJ',
  'INTP',
  'ENTJ',
  'ENTP',
  'INFJ',
  'INFP',
  'ENFJ',
  'ENFP',
  'ISTJ',
  'ISFJ',
  'ESTJ',
  'ESFJ',
  'ISTP',
  'ISFP',
  'ESTP',
  'ESFP',
]

const MBTI_AXIS_PAIRS: MbtiAxisPair[] = [
  {
    left: 'introversion',
    leftCode: 'I',
    leftLabel: '내향',
    right: 'extraversion',
    rightCode: 'E',
    rightLabel: '외향',
  },
  {
    left: 'intuition',
    leftCode: 'N',
    leftLabel: '직관',
    right: 'sensing',
    rightCode: 'S',
    rightLabel: '감각',
  },
  {
    left: 'thinking',
    leftCode: 'T',
    leftLabel: '사고',
    right: 'feeling',
    rightCode: 'F',
    rightLabel: '감정',
  },
  {
    left: 'perceiving',
    leftCode: 'P',
    leftLabel: '인식',
    right: 'judging',
    rightCode: 'J',
    rightLabel: '판단',
  },
  {
    left: 'assertive',
    leftCode: 'A',
    leftLabel: '자기확신',
    right: 'turbulent',
    rightCode: 'T',
    rightLabel: '민감',
  },
]

const DEFAULT_MBTI: MbtiState = {
  type: 'unknown',
  variant: 'unknown',
  axes: {
    introversion: 50,
    extraversion: 50,
    intuition: 50,
    sensing: 50,
    thinking: 50,
    feeling: 50,
    perceiving: 50,
    judging: 50,
    assertive: 50,
    turbulent: 50,
  },
}

const COUNTRY_LABELS: Record<ProfileBasics['country'], string> = {
  kr: '한국',
  jp: '일본',
  ch: '중국',
  etc: '그 외',
}

const LANGUAGE_LABELS: Record<ProfileBasics['languagePreference'], string> = {
  ko: '한국어',
  ja: '일본어',
  en: '영어',
}

const VISIBILITY_LABELS: Record<ProfileBasics['visibility'], string> = {
  public: '공개',
  private: '비공개',
}

const DEFAULT_PROFILE_BASICS: ProfileBasics = {
  country: 'kr',
  languagePreference: 'ko',
  nickname: '',
  visibility: 'private',
}

function clampScore(value: number) {
  return Math.max(0, Math.min(10, value))
}

function clampPercent(value: number) {
  return Math.max(0, Math.min(100, value))
}

function getInitials(source: string) {
  return source
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
    .padEnd(2, '·')
}

function MbtiAxisSlider({
  pair,
  value,
  onChange,
}: {
  pair: MbtiAxisPair
  value: number
  onChange: (value: number) => void
}) {
  const leftValue = clampPercent(value)
  const rightValue = 100 - leftValue

  return (
    <div className="grid gap-3 rounded-lg border border-border bg-background/65 p-3">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-semibold text-foreground">
          {pair.leftCode} {leftValue}%
        </span>
        <span className="text-xs text-muted-foreground">
          {pair.leftLabel} / {pair.rightLabel}
        </span>
        <span className="font-semibold text-foreground">
          {pair.rightCode} {rightValue}%
        </span>
      </div>
      <Slider
        value={[leftValue]}
        min={0}
        max={100}
        step={1}
        onValueChange={([next]) => onChange(clampPercent(next ?? 50))}
        aria-label={`${pair.leftLabel} ${pair.rightLabel} MBTI 축`}
      />
    </div>
  )
}

function readAvatarUrl(avatar: unknown): string | undefined {
  if (!avatar) return undefined
  if (typeof avatar === 'string') return avatar
  if (typeof avatar === 'object' && 'url' in avatar) {
    const url = (avatar as { url?: unknown }).url
    return typeof url === 'string' ? url : undefined
  }
  return undefined
}

function isMbtiType(value: unknown): value is MbtiType {
  return typeof value === 'string' && MBTI_TYPES.includes(value as MbtiType)
}

function isMbtiVariant(value: unknown): value is MbtiVariant {
  return value === 'unknown' || value === 'A' || value === 'T'
}

function normalizeProfilePreferences(value: unknown): PreferenceCard[] | null {
  if (!Array.isArray(value)) return null

  const cards = value
    .map((item) => {
      if (!item || typeof item !== 'object') return null
      const record = item as Partial<PreferenceCard>
      if (
        typeof record.id !== 'string' ||
        typeof record.type !== 'string' ||
        typeof record.label !== 'string' ||
        typeof record.value !== 'string'
      ) {
        return null
      }

      return {
        id: record.id,
        type: record.type,
        label: record.label,
        value: record.value,
        score: clampScore(
          typeof record.score === 'number' ? record.score : 0,
        ),
        confidence: Math.max(
          0,
          Math.min(
            1,
            typeof record.confidence === 'number' ? record.confidence : 0,
          ),
        ),
        active: record.active !== false,
      }
    })
    .filter((item): item is PreferenceCard => item !== null)

  return cards.length > 0 ? cards : null
}

function normalizeProfileMbti(profile: MyProfile): MbtiState {
  const axes = { ...DEFAULT_MBTI.axes }
  const sourceAxes = profile.mbti_axes

  if (sourceAxes && typeof sourceAxes === 'object') {
    for (const pair of MBTI_AXIS_PAIRS) {
      const left = sourceAxes[pair.left]
      const right = sourceAxes[pair.right]
      if (typeof left === 'number') {
        axes[pair.left] = clampPercent(left)
        axes[pair.right] = 100 - axes[pair.left]
      } else if (typeof right === 'number') {
        axes[pair.right] = clampPercent(right)
        axes[pair.left] = 100 - axes[pair.right]
      }
    }
  }

  return {
    type: isMbtiType(profile.mbti_type) ? profile.mbti_type : 'unknown',
    variant: isMbtiVariant(profile.mbti_variant)
      ? profile.mbti_variant
      : 'unknown',
    axes,
  }
}

function isProfileCountry(value: unknown): value is ProfileBasics['country'] {
  return value === 'kr' || value === 'jp' || value === 'ch' || value === 'etc'
}

function isProfileLanguage(
  value: unknown,
): value is ProfileBasics['languagePreference'] {
  return value === 'ko' || value === 'ja' || value === 'en'
}

function isProfileVisibility(
  value: unknown,
): value is ProfileBasics['visibility'] {
  return value === 'public' || value === 'private'
}

function normalizeProfileBasics(
  profile: MyProfile | null,
  fallbackName: string,
): ProfileBasics {
  return {
    country: isProfileCountry(profile?.country) ? profile.country : 'kr',
    languagePreference: isProfileLanguage(profile?.languagePreference)
      ? profile.languagePreference
      : 'ko',
    nickname: profile?.nickname?.trim() || fallbackName,
    visibility: isProfileVisibility(profile?.visibility)
      ? profile.visibility
      : 'private',
  }
}

function PreferenceEditorCard({
  preference,
  onChange,
}: {
  preference: PreferenceCard
  onChange: (next: PreferenceCard) => void
}) {
  return (
    <Card
      className={cn(
        'rounded-lg border-border/80 shadow-sm transition',
        preference.active
          ? 'bg-card'
          : 'bg-muted/35 text-muted-foreground opacity-75',
      )}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Badge variant="secondary" className="mb-3 rounded-md px-2 py-0.5">
              {preference.type}
            </Badge>
            <h3 className="truncate text-base font-semibold text-foreground">
              {preference.label}
            </h3>
            <p className="mt-1 truncate text-xs text-muted-foreground">
              {preference.value}
            </p>
          </div>
          <button
            type="button"
            aria-pressed={preference.active}
            onClick={() =>
              onChange({ ...preference, active: !preference.active })
            }
            className={cn(
              'h-8 rounded-md border px-3 text-xs font-semibold transition',
              preference.active
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-background text-muted-foreground',
            )}
          >
            {preference.active ? '사용' : '제외'}
          </button>
        </div>

        <div className="mt-5 grid gap-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-foreground">선호도</span>
            <span className="text-sm font-semibold text-foreground">
              {preference.score.toFixed(1)}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8 shrink-0 rounded-md"
              onClick={() =>
                onChange({
                  ...preference,
                  score: clampScore(preference.score - 1),
                })
              }
            >
              <Minus className="size-4" />
            </Button>
            <Slider
              value={[preference.score]}
              min={0}
              max={10}
              step={0.5}
              onValueChange={([score]) =>
                onChange({ ...preference, score: clampScore(score ?? 0) })
              }
              aria-label={`${preference.label} 선호도`}
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8 shrink-0 rounded-md"
              onClick={() =>
                onChange({
                  ...preference,
                  score: clampScore(preference.score + 1),
                })
              }
            >
              <Plus className="size-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export function ProfilePageClient() {
  const { user, status } = useAuthContext()
  const [preferences, setPreferences] =
    React.useState<PreferenceCard[]>(SAMPLE_PREFERENCES)
  const [addQuery, setAddQuery] = React.useState('')
  const [mbti, setMbti] = React.useState<MbtiState>(DEFAULT_MBTI)
  const [profile, setProfile] = React.useState<MyProfile | null>(null)
  const [basics, setBasics] =
    React.useState<ProfileBasics>(DEFAULT_PROFILE_BASICS)
  const [basicsDraft, setBasicsDraft] =
    React.useState<ProfileBasics>(DEFAULT_PROFILE_BASICS)
  const [mbtiDraft, setMbtiDraft] = React.useState<MbtiState>(DEFAULT_MBTI)
  const [basicsOpen, setBasicsOpen] = React.useState(false)
  const [profileLoading, setProfileLoading] = React.useState(true)
  const [isSaving, startSaving] = React.useTransition()

  const displayName =
    basics.nickname ||
    profile?.nickname ||
    user?.username ||
    user?.email ||
    '게스트 사용자'
  const avatarUrl = readAvatarUrl(user?.avatar)
  const mbtiLabel =
    mbti.type === 'unknown'
      ? '미설정'
      : `${mbti.type}${mbti.variant !== 'unknown' ? `-${mbti.variant}` : ''}`
  const activePreferences = preferences.filter((item) => item.active)
  const existingPreferenceIds = new Set(preferences.map((item) => item.id))
  const addablePreferences = AVAILABLE_PREFERENCES.filter((item) => {
    if (existingPreferenceIds.has(item.id)) return false
    const query = addQuery.trim().toLowerCase()
    if (!query) return true
    return [item.type, item.label, item.value].some((value) =>
      value.toLowerCase().includes(query),
    )
  })
  const averageScore =
    activePreferences.length > 0
      ? activePreferences.reduce((sum, item) => sum + item.score, 0) /
        activePreferences.length
      : 0
  const completeness = Math.min(100, Math.round(activePreferences.length * 14))
  const updatePreference = (next: PreferenceCard) => {
    setPreferences((items) =>
      items.map((item) => (item.id === next.id ? next : item)),
    )
  }

  const addPreference = (preference: PreferenceCard) => {
    setPreferences((items) => [
      ...items,
      {
        ...preference,
        active: true,
      },
    ])
    setAddQuery('')
  }

  React.useEffect(() => {
    let cancelled = false

    const loadProfile = async () => {
      if (status === 'loading') return
      if (status !== 'authenticated') {
        setProfileLoading(false)
        return
      }

      setProfileLoading(true)
      const result = await getMyProfileAction()
      if (cancelled) return

      if (!result.ok) {
        setProfileLoading(false)
        toast.error(result.error)
        return
      }

      const nextProfile = result.profile
      const nextPreferences = normalizeProfilePreferences(
        nextProfile.preference_cards,
      )

      setProfile(nextProfile)
      setBasics(
        normalizeProfileBasics(
          nextProfile,
          user?.username || user?.email || '게스트 사용자',
        ),
      )
      setMbti(normalizeProfileMbti(nextProfile))
      if (nextPreferences) {
        setPreferences(nextPreferences)
      }
      setProfileLoading(false)
    }

    loadProfile()

    return () => {
      cancelled = true
    }
  }, [status])

  const updateMbtiAxis = (pair: MbtiAxisPair, value: number) => {
    const leftValue = clampPercent(value)
    setMbti((current) => ({
      ...current,
      axes: {
        ...current.axes,
        [pair.left]: leftValue,
        [pair.right]: 100 - leftValue,
      },
    }))
  }

  const handleSaveProfile = () => {
    startSaving(async () => {
      const result = await updateMyProfileAction({
        mbti_type: mbti.type,
        mbti_variant: mbti.variant,
        mbti_axes: mbti.axes,
        mbti_source: 'user',
        preference_cards: preferences,
      })

      if (!result.ok) {
        toast.error(result.error)
        return
      }

      setProfile(result.profile)
      toast.success('프로필 취향을 저장했습니다.')
    })
  }

  const openBasicsEditor = () => {
    setBasicsDraft(basics)
    setMbtiDraft(mbti)
    setBasicsOpen(true)
  }

  const applyBasicsDraft = () => {
    setBasics({
      ...basicsDraft,
      nickname: basicsDraft.nickname.trim() || displayName,
    })
    setMbti(mbtiDraft)
    setBasicsOpen(false)
  }

  const updateMbtiDraftAxis = (pair: MbtiAxisPair, value: number) => {
    const leftValue = clampPercent(value)
    setMbtiDraft((current) => ({
      ...current,
      axes: {
        ...current.axes,
        [pair.left]: leftValue,
        [pair.right]: 100 - leftValue,
      },
    }))
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />

      <main className="mx-auto w-full max-w-6xl px-4 py-6 md:px-6 md:py-10">
        <div className="mb-6">
          <Button asChild variant="ghost" className="-ml-3 h-9 gap-2 px-3">
            <Link href="/">
              <ChevronLeft className="size-4" />
              매장 탐색으로 돌아가기
            </Link>
          </Button>
        </div>

        <section className="grid gap-4 md:grid-cols-[320px_1fr] md:items-start">
          <aside className="grid gap-4">
            <Card className="rounded-lg border-border/80 shadow-sm">
              <CardContent className="p-5">
                <div className="flex items-center gap-4">
                  <Avatar className="size-16 border border-border bg-muted">
                    {avatarUrl ? (
                      <AvatarImage src={avatarUrl} alt={displayName} />
                    ) : (
                      <AvatarFallback className="text-lg font-semibold">
                        {getInitials(displayName)}
                      </AvatarFallback>
                    )}
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-xl font-semibold">
                      {displayName}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {status === 'authenticated' ? '회원 프로필' : '임시 프로필'}
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid gap-2 text-sm">
                  <div className="flex items-center justify-between gap-3 rounded-md bg-muted/45 px-3 py-2">
                    <span className="inline-flex items-center gap-2 text-muted-foreground">
                      <Globe2 className="size-4" />
                      국가
                    </span>
                    <span className="font-medium">
                      {COUNTRY_LABELS[basics.country]}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-md bg-muted/45 px-3 py-2">
                    <span className="inline-flex items-center gap-2 text-muted-foreground">
                      <Languages className="size-4" />
                      언어
                    </span>
                    <span className="font-medium">
                      {LANGUAGE_LABELS[basics.languagePreference]}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-md bg-muted/45 px-3 py-2">
                    <span className="inline-flex items-center gap-2 text-muted-foreground">
                      <Eye className="size-4" />
                      공개 범위
                    </span>
                    <span className="font-medium">
                      {VISIBILITY_LABELS[basics.visibility]}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-md bg-muted/45 px-3 py-2">
                    <span className="inline-flex items-center gap-2 text-muted-foreground">
                      <Brain className="size-4" />
                      MBTI
                    </span>
                    <span className="font-medium">{mbtiLabel}</span>
                  </div>
                </div>

                <Button
                  type="button"
                  className="mt-5 w-full gap-2 rounded-md"
                  onClick={openBasicsEditor}
                >
                  <Pencil className="size-4" />
                  기본 정보 수정
                </Button>
              </CardContent>
            </Card>

            <Card className="rounded-lg border-border/80 shadow-sm">
              <CardContent className="grid gap-4 p-5">
                <div>
                  <p className="text-sm font-semibold">취향 상태</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {profileLoading
                      ? '프로필 데이터를 불러오는 중입니다.'
                      : '변경한 취향은 저장 버튼을 눌러 반영합니다.'}
                  </p>
                </div>

                <div className="grid gap-3">
                  <div className="rounded-md bg-muted/45 p-3">
                    <p className="text-xs text-muted-foreground">완성도</p>
                    <p className="mt-1 text-xl font-semibold">{completeness}%</p>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>활성 취향</span>
                    <span>{activePreferences.length}개</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${completeness}%` }}
                    />
                  </div>
                </div>

                <Button
                  type="button"
                  className="w-full rounded-md"
                  disabled={isSaving || status !== 'authenticated'}
                  onClick={handleSaveProfile}
                >
                  {isSaving ? '저장 중...' : '취향 저장'}
                </Button>
              </CardContent>
            </Card>
          </aside>

          <div className="grid gap-5">
            <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
              <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div>
                  <Badge variant="outline" className="rounded-md">
                    Preference Profile
                  </Badge>
                  <h1 className="mt-3 text-2xl font-semibold tracking-tight md:text-3xl">
                    내 취향 카드
                  </h1>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                    매장 추천에 사용할 취향을 직접 켜고 점수를 조정하는
                    화면입니다. 저장된 값은 프로필 데이터와 MBTI 매칭에
                    사용됩니다.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:flex">
                  <div className="rounded-md border border-border px-3 py-2">
                    <p className="text-xs text-muted-foreground">평균 선호도</p>
                    <p className="text-lg font-semibold">
                      {averageScore.toFixed(1)}
                    </p>
                  </div>
                  <div className="rounded-md border border-border px-3 py-2">
                    <p className="text-xs text-muted-foreground">전체 카드</p>
                    <p className="text-lg font-semibold">
                      {preferences.length}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section>
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="size-5 text-primary" />
                  <h2 className="text-lg font-semibold">취향 조정</h2>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 rounded-md"
                  onClick={() => setPreferences(SAMPLE_PREFERENCES)}
                >
                  초기값
                </Button>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {preferences.map((preference) => (
                  <PreferenceEditorCard
                    key={preference.id}
                    preference={preference}
                    onChange={updatePreference}
                  />
                ))}
              </div>
            </section>

            <section className="rounded-lg border border-border bg-card p-4 shadow-sm">
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <Brain className="size-5 text-primary" />
                    <h2 className="text-lg font-semibold">MBTI 설정</h2>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    매장 MBTI 축과 비교할 내 성향 강도를 직접 조정합니다.
                  </p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2 md:w-[360px]">
                  <Select
                    value={mbti.type}
                    onValueChange={(value) =>
                      setMbti((current) => ({
                        ...current,
                        type: value as MbtiType,
                      }))
                    }
                  >
                    <SelectTrigger className="rounded-md">
                      <SelectValue placeholder="MBTI 유형" />
                    </SelectTrigger>
                    <SelectContent>
                      {MBTI_TYPES.map((type) => (
                        <SelectItem key={type} value={type}>
                          {type === 'unknown' ? '모름' : type}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={mbti.variant}
                    onValueChange={(value) =>
                      setMbti((current) => ({
                        ...current,
                        variant: value as MbtiVariant,
                      }))
                    }
                  >
                    <SelectTrigger className="rounded-md">
                      <SelectValue placeholder="A/T" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unknown">모름</SelectItem>
                      <SelectItem value="A">A</SelectItem>
                      <SelectItem value="T">T</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="mt-4 grid gap-3">
                {MBTI_AXIS_PAIRS.map((pair) => (
                  <MbtiAxisSlider
                    key={pair.left}
                    pair={pair}
                    value={mbti.axes[pair.left]}
                    onChange={(value) => updateMbtiAxis(pair, value)}
                  />
                ))}
              </div>
            </section>

            <section className="rounded-lg border border-border bg-card p-4 shadow-sm">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <Plus className="size-5 text-primary" />
                    <h2 className="text-lg font-semibold">취향 카드 추가</h2>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    설문에서 아직 선택하지 않은 취향도 직접 추가할 수 있습니다.
                  </p>
                </div>
                <div className="relative md:w-72">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={addQuery}
                    onChange={(event) => setAddQuery(event.currentTarget.value)}
                    placeholder="취향 검색"
                    className="pl-9"
                  />
                </div>
              </div>

              <div className="mt-4 grid gap-2 md:grid-cols-2">
                {addablePreferences.length > 0 ? (
                  addablePreferences.map((preference) => (
                    <button
                      key={preference.id}
                      type="button"
                      onClick={() => addPreference(preference)}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background/70 p-3 text-left transition hover:border-primary/60 hover:bg-muted/35"
                    >
                      <span className="min-w-0">
                        <Badge
                          variant="secondary"
                          className="mb-2 rounded-md px-2 py-0.5"
                        >
                          {preference.type}
                        </Badge>
                        <span className="block truncate text-sm font-semibold text-foreground">
                          {preference.label}
                        </span>
                        <span className="mt-1 block truncate text-xs text-muted-foreground">
                          {preference.value}
                        </span>
                      </span>
                      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-card text-foreground">
                        <Plus className="size-4" />
                      </span>
                    </button>
                  ))
                ) : (
                  <div className="rounded-lg border border-dashed border-border bg-background/70 p-5 text-sm text-muted-foreground md:col-span-2">
                    추가할 수 있는 취향 카드가 없습니다.
                  </div>
                )}
              </div>
            </section>

            <section className="grid gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
                <Sparkles className="size-5 text-primary" />
                <p className="mt-3 text-sm font-semibold">주요 취향</p>
                <p className="mt-1 text-2xl font-semibold">
                  {activePreferences.length}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-card p-4 shadow-sm">
                <UserRound className="size-5 text-primary" />
                <p className="mt-3 text-sm font-semibold">프로필 상태</p>
                <p className="mt-1 text-2xl font-semibold">
                  {status === 'authenticated' ? '연결됨' : '임시'}
                </p>
              </div>
            </section>
          </div>
        </section>
      </main>

      <Dialog open={basicsOpen} onOpenChange={setBasicsOpen}>
        <DialogContent className="max-h-[88vh] max-w-2xl overflow-y-auto rounded-lg">
          <DialogHeader>
            <DialogTitle>기본 정보 수정</DialogTitle>
            <DialogDescription>
              프로필 화면에 표시될 기본 정보를 수정합니다.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="profile-nickname">닉네임</Label>
              <Input
                id="profile-nickname"
                value={basicsDraft.nickname}
                onChange={(event) =>
                  setBasicsDraft((current) => ({
                    ...current,
                    nickname: event.currentTarget.value,
                  }))
                }
                placeholder="닉네임"
              />
            </div>

            <div className="grid gap-2">
              <Label>국가</Label>
              <Select
                value={basicsDraft.country}
                onValueChange={(value) =>
                  setBasicsDraft((current) => ({
                    ...current,
                    country: value as ProfileBasics['country'],
                  }))
                }
              >
                <SelectTrigger className="rounded-md">
                  <SelectValue placeholder="국가" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="kr">한국</SelectItem>
                  <SelectItem value="jp">일본</SelectItem>
                  <SelectItem value="ch">중국</SelectItem>
                  <SelectItem value="etc">그 외</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>선호 언어</Label>
              <Select
                value={basicsDraft.languagePreference}
                onValueChange={(value) =>
                  setBasicsDraft((current) => ({
                    ...current,
                    languagePreference:
                      value as ProfileBasics['languagePreference'],
                  }))
                }
              >
                <SelectTrigger className="rounded-md">
                  <SelectValue placeholder="선호 언어" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ko">한국어</SelectItem>
                  <SelectItem value="ja">일본어</SelectItem>
                  <SelectItem value="en">영어</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>공개 범위</Label>
              <Select
                value={basicsDraft.visibility}
                onValueChange={(value) =>
                  setBasicsDraft((current) => ({
                    ...current,
                    visibility: value as ProfileBasics['visibility'],
                  }))
                }
              >
                <SelectTrigger className="rounded-md">
                  <SelectValue placeholder="공개 범위" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="private">비공개</SelectItem>
                  <SelectItem value="public">공개</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="rounded-lg border border-border bg-muted/20 p-4">
              <div className="mb-4">
                <div className="flex items-center gap-2">
                  <Brain className="size-4 text-primary" />
                  <p className="text-sm font-semibold">MBTI</p>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  매장 MBTI 궁합 계산에 사용할 성향 값을 수정합니다.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label>MBTI 유형</Label>
                  <Select
                    value={mbtiDraft.type}
                    onValueChange={(value) =>
                      setMbtiDraft((current) => ({
                        ...current,
                        type: value as MbtiType,
                      }))
                    }
                  >
                    <SelectTrigger className="rounded-md">
                      <SelectValue placeholder="MBTI 유형" />
                    </SelectTrigger>
                    <SelectContent>
                      {MBTI_TYPES.map((type) => (
                        <SelectItem key={type} value={type}>
                          {type === 'unknown' ? '모름' : type}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-2">
                  <Label>A/T 보조축</Label>
                  <Select
                    value={mbtiDraft.variant}
                    onValueChange={(value) =>
                      setMbtiDraft((current) => ({
                        ...current,
                        variant: value as MbtiVariant,
                      }))
                    }
                  >
                    <SelectTrigger className="rounded-md">
                      <SelectValue placeholder="A/T" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unknown">모름</SelectItem>
                      <SelectItem value="A">A</SelectItem>
                      <SelectItem value="T">T</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="mt-4 grid gap-3">
                {MBTI_AXIS_PAIRS.map((pair) => (
                  <MbtiAxisSlider
                    key={pair.left}
                    pair={pair}
                    value={mbtiDraft.axes[pair.left]}
                    onChange={(value) => updateMbtiDraftAxis(pair, value)}
                  />
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="rounded-md"
              onClick={() => setBasicsOpen(false)}
            >
              취소
            </Button>
            <Button
              type="button"
              className="rounded-md"
              onClick={applyBasicsDraft}
            >
              적용
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
