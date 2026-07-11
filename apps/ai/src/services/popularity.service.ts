import type { LLMClient } from '@repo/ai'
import type {
  GoogleReviewStats,
  MenuDiversityStats,
  OtherFactors,
  PopularityInput,
  PopularityOutput,
  PopularTimesStats,
  QualitativeAnalysis,
  QuantitativeScores,
  RankingSegmentRecord,
  TabelogRatings,
} from '../types/popularity.types'

const TOP_SEGMENT_COUNT = 10

type ParseError = {
  code: 'PARSE_ERROR'
  message: string
}

export class PopularityParseError extends Error {
  code: 'PARSE_ERROR' = 'PARSE_ERROR'

  constructor(message: string) {
    super(message)
    this.name = 'PopularityParseError'
  }
}

export class PopularityService {
  constructor(private llmClient: LLMClient) {}

  async calculatePopularity(
    input: PopularityInput,
    modelName: string,
    aiEnabled: boolean,
    segments: RankingSegmentRecord[] = [],
  ): Promise<PopularityOutput> {
    try {
      const quantitativeScores = this.calculateQuantitativeScores(input)
      const quantitativeTotal = this.computeScore(quantitativeScores)

      let qualitativeAnalysis: QualitativeAnalysis = {
        ai_enabled: false,
        recency_score: 0.5,
        credibility: 0.5,
      }
      let qualitativeTotal = 50

      if (aiEnabled && input.google_extract?.reviews && input.google_extract.reviews.length > 0) {
        qualitativeAnalysis = await this.analyzeQualitativeFactors(input)
        qualitativeTotal = this.computeQualitativeScore(qualitativeAnalysis)
      }

      const segmentScores = this.calculateSegmentScores(
        input,
        quantitativeScores,
        qualitativeAnalysis,
        segments,
      )

      const dataCompleteness = this.checkDataCompleteness(input)
      const confidenceScore = this.calculateConfidenceScore(dataCompleteness)

      return {
        store_ref: {
          store_dir_name: input.store_dir_name,
          tabelog_store_id: input.tabelog_store_id ?? null,
        },
        generated_at: new Date().toISOString(),
        model_name: modelName,
        quantitative_scores: quantitativeScores,
        quantitative_total: quantitativeTotal,
        qualitative_analysis: qualitativeAnalysis,
        qualitative_total: qualitativeTotal,
        segment_scores: segmentScores,
        meta: {
          input_sources: {
            store_dir_name: input.store_dir_name,
          },
          calculation_breakdown: {
            quantitative_weight: 0.5,
            qualitative_weight: 0.3,
            segment_weight: 0.2,
          },
          data_completeness: dataCompleteness,
          confidence_score: confidenceScore,
          notes: this.generateNotes(dataCompleteness, aiEnabled),
        },
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      throw new PopularityParseError(`Failed to calculate popularity: ${message}`)
    }
  }

  private calculateQuantitativeScores(input: PopularityInput): QuantitativeScores {
    return {
      tabelog_ratings: this.calculateTabelogRatings(input.ratings),
      google_reviews: this.analyzeGoogleReviews(input.google_extract?.reviews),
      popular_times: this.analyzePopularTimes(input.google_extract?.popular_times),
      menu_diversity: this.calculateMenuDiversity(input.menus, input.menu_groups),
      other_factors: this.calculateOtherFactors(input),
    }
  }

  private calculateTabelogRatings(ratings?: Array<{ type?: string; ratings?: number }>): TabelogRatings {
    const defaultRating = 3.0
    const ratingMap: Record<string, number> = {}

    if (ratings) {
      for (const rating of ratings) {
        if (rating.type && rating.ratings !== undefined) {
          ratingMap[rating.type] = Math.min(5, Math.max(0, rating.ratings))
        }
      }
    }

    const total = ratingMap['total'] ?? defaultRating
    const food = ratingMap['food'] ?? defaultRating
    const service = ratingMap['sevice'] ?? ratingMap['service'] ?? defaultRating
    const mood = ratingMap['mood'] ?? defaultRating
    const drink = ratingMap['drink'] ?? defaultRating
    const costPerf = ratingMap['cost_performance'] ?? defaultRating

    const weighted =
      (total * 0.3 + food * 0.2 + service * 0.1 + mood * 0.15 + drink * 0.15 + costPerf * 0.1) / 1.0

    return {
      total,
      food,
      service,
      mood,
      drink,
      cost_performance: costPerf,
      weighted_avg: Math.round(weighted * 100) / 100,
    }
  }

  private analyzeGoogleReviews(
    reviews?: Array<{ rating_aria_label?: string; review_text?: string; review_date?: string }> | null,
  ): GoogleReviewStats {
    const distribution: Record<string, number> = { '5': 0, '4': 0, '3': 0, '2': 0, '1': 0 }
    let totalRating = 0
    let validCount = 0

    if (reviews && Array.isArray(reviews) && reviews.length > 0) {
      for (const review of reviews) {
        if (!review) continue
        const ratingLabel = (review.rating_aria_label ?? '') as string
        if (!ratingLabel) continue

        const match = ratingLabel.match(/(\d)\s*つ星/)
        if (match && match[1]) {
          const ratingStr = match[1]
          const rating = parseInt(ratingStr, 10)
          if (rating >= 1 && rating <= 5) {
            const key = String(rating)
            const current = distribution[key] ?? 0
            distribution[key] = current + 1
            totalRating += rating
            validCount++
          }
        }
      }
    }

    const count = (reviews && Array.isArray(reviews)) ? reviews.length : 0
    const avgRating = validCount > 0 ? Math.round((totalRating / validCount) * 100) / 100 : 3.0
    const confidence = count > 0 ? Math.min(1.0, Math.max(0.3, count / 50)) : 0.3

    return {
      count,
      average_rating: avgRating,
      rating_distribution: distribution,
      confidence,
    }
  }

  private analyzePopularTimes(
    popularTimes?: {
      days?: Array<{
        day?: string
        entries?: Array<{ hour?: number; percent?: number }>
      }>
    },
  ): PopularTimesStats {
    const dayPercentages: number[] = []
    const weekdayPercentages: number[] = []
    const weekendPercentages: number[] = []
    let peakPercent = 0
    let peakHour = 0

    if (popularTimes?.days && Array.isArray(popularTimes.days)) {
      const dayMap: Record<string, number[]> = {
        sun: [],
        mon: [],
        tue: [],
        wed: [],
        thu: [],
        fri: [],
        sat: [],
      }

      for (const day of popularTimes.days) {
        if (!day || !day.day || !day.entries) continue
        const dayKey = day.day as keyof typeof dayMap
        if (!(dayKey in dayMap)) continue

        for (const entry of day.entries) {
          if (!entry || entry.hour === undefined || entry.percent === undefined) continue
          if (entry.percent > peakPercent) {
            peakPercent = entry.percent
            peakHour = entry.hour
          }
          const percentList = dayMap[dayKey]
          if (percentList) {
            percentList.push(entry.percent)
          }
        }
      }

      // 평일: mon-fri, 주말: sat-sun
      const monList = dayMap.mon
      const tueList = dayMap.tue
      const wedList = dayMap.wed
      const thuList = dayMap.thu
      const friList = dayMap.fri
      const satList = dayMap.sat
      const sunList = dayMap.sun

      if (monList && Array.isArray(monList)) weekdayPercentages.push(...monList)
      if (tueList && Array.isArray(tueList)) weekdayPercentages.push(...tueList)
      if (wedList && Array.isArray(wedList)) weekdayPercentages.push(...wedList)
      if (thuList && Array.isArray(thuList)) weekdayPercentages.push(...thuList)
      if (friList && Array.isArray(friList)) weekdayPercentages.push(...friList)
      if (satList && Array.isArray(satList)) weekendPercentages.push(...satList)
      if (sunList && Array.isArray(sunList)) weekendPercentages.push(...sunList)

      if (monList) dayPercentages.push(...monList)
      if (tueList) dayPercentages.push(...tueList)
      if (wedList) dayPercentages.push(...wedList)
      if (thuList) dayPercentages.push(...thuList)
      if (friList) dayPercentages.push(...friList)
      if (satList) dayPercentages.push(...satList)
      if (sunList) dayPercentages.push(...sunList)
    }

    const avgCongestion =
      dayPercentages.length > 0
        ? Math.round((dayPercentages.reduce((a, b) => a + b, 0) / dayPercentages.length) * 10) / 10
        : 0
    const weekdayAvg =
      weekdayPercentages.length > 0
        ? Math.round((weekdayPercentages.reduce((a, b) => a + b, 0) / weekdayPercentages.length) * 10) / 10
        : 0
    const weekendAvg =
      weekendPercentages.length > 0
        ? Math.round((weekendPercentages.reduce((a, b) => a + b, 0) / weekendPercentages.length) * 10) / 10
        : 0

    return {
      peak_hour: peakHour,
      peak_congestion: peakPercent,
      average_congestion: avgCongestion,
      weekday_avg: weekdayAvg,
      weekend_avg: weekendAvg,
      has_data: dayPercentages.length > 0,
    }
  }

  private calculateMenuDiversity(
    menus?: Array<{ price_amount?: number; is_signature?: boolean; type?: string }>,
    menuGroups?: Array<{ name?: Record<string, string> }>,
  ): MenuDiversityStats {
    const menuCount = menus?.length ?? 0
    const menuGroupCount = menuGroups?.length ?? 0
    const signatureCount = menus?.filter((m) => m.is_signature === true).length ?? 0

    let minPrice = Infinity
    let maxPrice = 0
    let sumPrice = 0
    let priceCount = 0

    if (menus) {
      for (const menu of menus) {
        if (menu.price_amount !== undefined && menu.price_amount > 0) {
          minPrice = Math.min(minPrice, menu.price_amount)
          maxPrice = Math.max(maxPrice, menu.price_amount)
          sumPrice += menu.price_amount
          priceCount++
        }
      }
    }

    const avgPrice = priceCount > 0 ? Math.round(sumPrice / priceCount) : 0
    if (minPrice === Infinity) minPrice = 0

    const diversityScore =
      menuCount > 0
        ? Math.min(1.0, Math.max(0.3, (Math.log(menuCount) / Math.log(50)) * 0.7 + 0.3))
        : 0.3

    return {
      menu_count: menuCount,
      menu_group_count: menuGroupCount,
      signature_menu_count: signatureCount,
      price_range: {
        min: minPrice === Infinity ? 0 : minPrice,
        max: maxPrice,
        avg: avgPrice,
      },
      diversity_score: Math.round(diversityScore * 100) / 100,
    }
  }

  private calculateOtherFactors(input: PopularityInput): OtherFactors {
    const paymentMethods = input.payments?.length ?? 0

    let hoursConsistency = 0.5
    if (input.store_opening_hours && Array.isArray(input.store_opening_hours) && input.store_opening_hours.length > 0) {
      const openTimes = input.store_opening_hours
        .map((h) => h?.open_time)
        .filter((t): t is string => Boolean(t))
      const closeTimes = input.store_opening_hours
        .map((h) => h?.close_time)
        .filter((t): t is string => Boolean(t))

      const uniqueOpenTimes = new Set(openTimes).size
      const uniqueCloseTimes = new Set(closeTimes).size

      hoursConsistency = uniqueOpenTimes === 1 && uniqueCloseTimes === 1 ? 1.0 : 0.7
    }

    const hasSocialMedia = Boolean(input.store?.sns && typeof input.store.sns === 'object' && Object.keys(input.store.sns).length > 0)

    return {
      payment_methods: paymentMethods,
      operating_hours_consistency: hoursConsistency,
      has_social_media: hasSocialMedia,
    }
  }

  private computeScore(scores: QuantitativeScores): number {
    const ratingScore = (scores.tabelog_ratings.weighted_avg / 5) * 80
    const googleScore = scores.google_reviews.count > 0 ? scores.google_reviews.average_rating * 16 : 40
    const congestionScore = scores.popular_times.average_congestion
    const diversityScore = scores.menu_diversity.diversity_score * 20

    const total = (ratingScore * 0.3 + googleScore * 0.25 + congestionScore * 0.3 + diversityScore * 0.15) / 1.0

    return Math.round(total * 10) / 10
  }

  private async analyzeQualitativeFactors(input: PopularityInput): Promise<QualitativeAnalysis> {
    const reviewsData = input.google_extract && typeof input.google_extract === 'object'
      ? (input.google_extract as Record<string, unknown>).reviews
      : undefined
    const reviews = Array.isArray(reviewsData) ? reviewsData : []

    const ratingCounts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
    let recentCount = 0

    // 기본 통계 수집
    const reviewTexts: string[] = []
    for (const review of reviews) {
      if (!review || typeof review !== 'object') continue

      const reviewObj = review as Record<string, unknown>
      const ratingLabel = typeof reviewObj.rating_aria_label === 'string' ? reviewObj.rating_aria_label : ''
      if (ratingLabel) {
        const match = ratingLabel.match(/(\d)\s*つ星/)
        if (match && match[1]) {
          const ratingStr = match[1]
          const rating = parseInt(ratingStr, 10)
          if (rating === 5 || rating === 4 || rating === 3 || rating === 2 || rating === 1) {
            const current = ratingCounts[rating] ?? 0
            ratingCounts[rating] = current + 1
          }
        }
      }

      const reviewDate = typeof reviewObj.review_date === 'string' ? reviewObj.review_date : ''
      if (reviewDate) {
        const daysAgo = this.parseDaysAgo(reviewDate)
        if (daysAgo !== null && daysAgo <= 30) {
          recentCount++
        }
      }

      const reviewText = typeof reviewObj.review_text === 'string' ? reviewObj.review_text : ''
      if (reviewText) {
        reviewTexts.push(reviewText)
      }
    }

    const reviewCount = reviews.length
    const recencyScore = reviewCount > 0 ? recentCount / reviewCount : 0.5

    // LLM을 사용한 테마 추출 및 감정 분석
    let keyThemes: string[] = []
    let positiveRatios: number[] = []
    let negativeRatios: number[] = []

    if (reviewTexts.length > 0) {
      const analysis = await this.analyzeSentimentWithLLM(reviewTexts)
      keyThemes = analysis.themes
      positiveRatios = analysis.positiveRatios
      negativeRatios = analysis.negativeRatios
    }

    const avgPositiveRating = positiveRatios.length > 0
      ? positiveRatios.reduce((a, b) => a + b, 0) / positiveRatios.length
      : ((ratingCounts[5] ?? 0) + (ratingCounts[4] ?? 0)) / Math.max(reviewCount, 1)

    const avgNegativeRating = negativeRatios.length > 0
      ? negativeRatios.reduce((a, b) => a + b, 0) / negativeRatios.length
      : ((ratingCounts[1] ?? 0) + (ratingCounts[2] ?? 0)) / Math.max(reviewCount, 1)

    return {
      ai_enabled: true,
      review_sentiment: {
        positive_ratio: Math.round(avgPositiveRating * 100) / 100,
        negative_ratio: Math.round(avgNegativeRating * 100) / 100,
        key_themes: keyThemes,
      },
      recency_score: Math.round(recencyScore * 100) / 100,
      credibility: Math.min(1.0, reviewCount / 50),
    }
  }

  private smartSampleReviews(reviewTexts: string[], ratings?: Array<{ type?: string; ratings?: number }>): string[] {
    // 별점 분포 파악 (있으면 사용)
    const ratingCounts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }

    // 실제 리뷰 텍스트에서 평가 점수 추출은 복잡하므로, 다양성을 위해 균등 샘플링
    if (reviewTexts.length <= 5) {
      return reviewTexts
    }

    // 상위 5개 리뷰 (최근/좋아요 많음) + 임의 샘플
    const step = Math.max(1, Math.floor(reviewTexts.length / 5))
    const sampled: string[] = []

    // 처음부터 시작해서 균등하게 분포
    for (let i = 0; i < reviewTexts.length && sampled.length < 5; i += step) {
      const review = reviewTexts[i]
      if (review) {
        sampled.push(review)
      }
    }

    return sampled.slice(0, 5)
  }

  private async analyzeSentimentWithLLM(
    reviewTexts: string[],
  ): Promise<{ themes: string[]; positiveRatios: number[]; negativeRatios: number[] }> {
    try {
      const sampledReviews = this.smartSampleReviews(reviewTexts)

      // 프롬프트 최적화: 불필요한 설명 제거, 짧은 형식
      const reviewList = sampledReviews
        .map((r) => r.substring(0, 150)) // 리뷰 길이 제한 (150자)
        .join('\n---\n')

      const prompt = `Analyze ${sampledReviews.length} reviews:
${reviewList}

Return ONLY valid JSON (no markdown, no explanation):
{"themes":["theme1","theme2"],"sentiment":"positive"}`

      const content = await this.llmClient.createChatCompletion({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
      })

      const jsonMatch = content.match(/\{[\s\S]*\}/)
      if (!jsonMatch) {
        console.warn('[popularity] No JSON found in LLM response')
        return { themes: [], positiveRatios: [], negativeRatios: [] }
      }

      const parsed = JSON.parse(jsonMatch[0]) as {
        themes?: string[]
        sentiment?: string
      }

      const themes = Array.isArray(parsed.themes) ? parsed.themes.slice(0, 3) : []
      const sentimentMap: Record<string, number[]> = {
        positive: [0.8],
        neutral: [0.5],
        negative: [0.2],
      }

      const sentimentRatios = sentimentMap[parsed.sentiment || 'neutral'] || [0.5]
      const positiveRatios = parsed.sentiment === 'positive' ? sentimentRatios : []
      const negativeRatios = parsed.sentiment === 'negative' ? sentimentRatios : []

      return {
        themes,
        positiveRatios,
        negativeRatios,
      }
    } catch (error) {
      console.warn('[popularity] LLM sentiment analysis failed, falling back to keyword extraction', error)
      return {
        themes: [],
        positiveRatios: [],
        negativeRatios: [],
      }
    }
  }

  private parseDaysAgo(dateStr: string): number | null {
    if (!dateStr) return null
    if (dateStr.includes('日前')) {
      const match = dateStr.match(/(\d+)\s*日前/)
      if (match && match[1]) {
        return parseInt(match[1], 10)
      }
      return null
    }
    if (dateStr.includes('か月前')) {
      const match = dateStr.match(/(\d+)\s*か月前/)
      if (match && match[1]) {
        return parseInt(match[1], 10) * 30
      }
      return null
    }
    return null
  }

  private extractThemes(text?: string): string[] {
    const themes: string[] = []
    if (!text) return themes

    const positiveKeywords = ['美味しい', '良い', '楽しい', '好き', '最高', 'すばらしい', '素晴らしい']
    const negativeKeywords = ['悪い', 'つまらない', '失望', 'がっかり', '最悪']

    for (const keyword of positiveKeywords) {
      if (text.includes(keyword)) {
        themes.push(keyword)
      }
    }
    for (const keyword of negativeKeywords) {
      if (text.includes(keyword)) {
        themes.push(keyword)
      }
    }

    return themes
  }

  private computeQualitativeScore(analysis: QualitativeAnalysis): number {
    if (!analysis.ai_enabled) return 50

    const sentimentScore =
      (analysis.review_sentiment?.positive_ratio ?? 0.5) * 100 -
      (analysis.review_sentiment?.negative_ratio ?? 0.5) * 20
    const recencyBonus = analysis.recency_score * 10
    const credibilityBonus = analysis.credibility * 20

    const total = sentimentScore + recencyBonus + credibilityBonus
    return Math.round(Math.min(100, Math.max(0, total)) * 10) / 10
  }

  private calculateSegmentScores(
    input: PopularityInput,
    quantScores: QuantitativeScores,
    qualAnalysis: QualitativeAnalysis,
    segments: RankingSegmentRecord[],
  ): Record<string, { score: number; factors?: Record<string, unknown> }> {
    const baseScore = this.computeScore(quantScores) * 0.5 + this.computeQualitativeScore(qualAnalysis) * 0.5
    const tabelog = quantScores.tabelog_ratings
    const menuCount = quantScores.menu_diversity.menu_count
    const avgPrice = quantScores.menu_diversity.price_range.avg
    const hasPartyMenu = Array.isArray(input.menus) ? input.menus.some((m) => m?.type === 'party') : false
    const isSmallMenu = menuCount > 0 && menuCount <= 15
    const avgCongestion = quantScores.popular_times.average_congestion

    // segment name → { weights, factors } 매핑 테이블
    // 모두 이미 계산된 quantScores / qualAnalysis 값만 사용 (토큰 추가 없음)
    const segmentDefs: Record<string, { weights: Record<string, number>; factors: Record<string, unknown> }> = {
      global: {
        weights: {},
        factors: {},
      },
      female_20s: {
        weights: { mood: 1.2, drink: 1.1 },
        factors: { mood_score: tabelog.mood, drink_score: tabelog.drink },
      },
      male_40s: {
        weights: { food: 1.2, cost_performance: 1.3 },
        factors: { food_score: tabelog.food, cost_performance_score: tabelog.cost_performance },
      },
      party_group: {
        weights: { menu_count: menuCount >= 10 ? 1.2 : 1.0, service: 1.1 },
        factors: { has_party_menu: hasPartyMenu, menu_count: menuCount },
      },
      companions__solo: {
        weights: { mood: tabelog.mood >= 3.5 ? 1.2 : 0.9, drink: 1.1, small_menu: isSmallMenu ? 1.1 : 1.0 },
        factors: { mood_score: tabelog.mood, is_small_menu: isSmallMenu },
      },
      companions__couple: {
        weights: { mood: 1.3, service: tabelog.service >= 3.5 ? 1.2 : 1.0 },
        factors: { mood_score: tabelog.mood, service_score: tabelog.service },
      },
      companions__coworkers: {
        weights: { service: 1.1, menu_diversity: quantScores.menu_diversity.diversity_score >= 0.7 ? 1.2 : 1.0 },
        factors: { service_score: tabelog.service, diversity_score: quantScores.menu_diversity.diversity_score },
      },
      purpose__travel_friendly: {
        weights: { google_confidence: 0.9 + quantScores.google_reviews.confidence * 0.3, congestion: avgCongestion > 0 ? 1.1 : 0.95 },
        factors: { google_review_count: quantScores.google_reviews.count, google_confidence: quantScores.google_reviews.confidence },
      },
      purpose__language_practice: {
        weights: { service: 1.2, mood: 1.1, congestion: avgCongestion >= 35 ? 1.1 : 1.0 },
        factors: { service_score: tabelog.service, mood_score: tabelog.mood },
      },
      purpose__meet_people: {
        weights: { congestion: avgCongestion >= 40 ? 1.2 : 0.9, service: 1.1 },
        factors: { avg_congestion: avgCongestion, service_score: tabelog.service },
      },
      purpose__just_talk: {
        weights: { mood: 1.2, service: 1.05, congestion: avgCongestion >= 35 ? 1.05 : 1.0 },
        factors: { mood_score: tabelog.mood, service_score: tabelog.service },
      },
      purpose__opposite_sex_talk: {
        weights: { mood: 1.1, service: 1.15, congestion: avgCongestion >= 45 ? 1.05 : 1.0 },
        factors: { mood_score: tabelog.mood, service_score: tabelog.service },
      },
      purpose__drink_alone: {
        weights: { drink: 1.3, mood: tabelog.mood >= 3.5 ? 1.1 : 0.9, small_menu: isSmallMenu ? 1.1 : 1.0 },
        factors: { drink_score: tabelog.drink, is_small_menu: isSmallMenu },
      },
      purpose__exploration: {
        weights: { mood: 1.1, service: 1.05, congestion: avgCongestion >= 30 ? 1.05 : 1.0 },
        factors: { mood_score: tabelog.mood, service_score: tabelog.service },
      },
      purpose__food_exploration: {
        weights: { food: 1.2, drink: 1.1, service: 1.05 },
        factors: { food_score: tabelog.food, drink_score: tabelog.drink },
      },
      mood__premium: {
        weights: { service: 1.2, mood: 1.2, price_tier: avgPrice >= 2000 ? 1.2 : avgPrice >= 1000 ? 1.05 : 0.9 },
        factors: { avg_price: avgPrice, service_score: tabelog.service, mood_score: tabelog.mood },
      },
      mood__local: {
        weights: { tabelog_total: tabelog.total >= 3.5 ? 1.2 : 1.0, low_congestion: avgCongestion < 40 ? 1.1 : 0.95 },
        factors: { tabelog_total: tabelog.total, avg_congestion: avgCongestion },
      },
      mood__hidden: {
        weights: { tabelog_total: tabelog.total >= 3.5 ? 1.3 : 1.0, low_congestion: avgCongestion < 30 ? 1.2 : 0.9 },
        factors: { tabelog_total: tabelog.total, avg_congestion: avgCongestion },
      },
      mood__lively: {
        weights: { congestion: avgCongestion >= 50 ? 1.3 : avgCongestion >= 30 ? 1.1 : 0.8 },
        factors: { avg_congestion: avgCongestion },
      },
      mood__quiet: {
        weights: { low_congestion: avgCongestion < 30 ? 1.3 : avgCongestion < 50 ? 1.0 : 0.7, mood: tabelog.mood >= 3.5 ? 1.1 : 1.0 },
        factors: { avg_congestion: avgCongestion, mood_score: tabelog.mood },
      },
      mood__retro: {
        weights: { mood: tabelog.mood >= 3.5 ? 1.2 : 1.0, tabelog_total: tabelog.total >= 3.5 ? 1.1 : 0.9 },
        factors: { mood_score: tabelog.mood, tabelog_total: tabelog.total },
      },
      nationality__korean: {
        weights: { google_confidence: 0.9 + quantScores.google_reviews.confidence * 0.2, mood: 1.1 },
        factors: { google_review_count: quantScores.google_reviews.count },
      },
      nationality__westerner: {
        weights: { google_confidence: 0.9 + quantScores.google_reviews.confidence * 0.4, service: 1.1 },
        factors: { google_review_count: quantScores.google_reviews.count, service_score: tabelog.service },
      },
      nationality__japanese: {
        weights: { tabelog_total: tabelog.total >= 3.5 ? 1.3 : 1.0, low_congestion: avgCongestion < 50 ? 1.1 : 0.95 },
        factors: { tabelog_total: tabelog.total },
      },
      budget__reasonable_price: {
        weights: { cost_performance: 1.4, food: 1.1, price_tier: avgPrice > 0 && avgPrice <= 1500 ? 1.1 : 0.95 },
        factors: { cost_performance_score: tabelog.cost_performance, avg_price: avgPrice },
      },
      budget__low_price: {
        weights: { cost_performance: 1.3, price_tier: avgPrice > 0 && avgPrice <= 800 ? 1.3 : avgPrice <= 1200 ? 1.0 : 0.8 },
        factors: { cost_performance_score: tabelog.cost_performance, avg_price: avgPrice },
      },
      food__yakitori: {
        weights: { food: 1.4, drink: 1.1 },
        factors: { food_score: tabelog.food },
      },
      food__seafood: {
        weights: { food: 1.5 },
        factors: { food_score: tabelog.food },
      },
      food__meat: {
        weights: { food: 1.4 },
        factors: { food_score: tabelog.food },
      },
      food__local_food: {
        weights: { food: 1.3, tabelog_total: tabelog.total >= 3.5 ? 1.1 : 1.0 },
        factors: { food_score: tabelog.food, tabelog_total: tabelog.total },
      },
      food__small_dishes: {
        weights: { food: 1.2, drink: 1.2, menu_diversity: quantScores.menu_diversity.diversity_score >= 0.7 ? 1.2 : 1.0 },
        factors: { food_score: tabelog.food, diversity_score: quantScores.menu_diversity.diversity_score },
      },
      drink__wine: {
        weights: { drink: 1.5, mood: tabelog.mood >= 3.5 ? 1.1 : 1.0 },
        factors: { drink_score: tabelog.drink },
      },
      drink__whiskey: {
        weights: { drink: 1.5 },
        factors: { drink_score: tabelog.drink },
      },
      drink__highball: {
        weights: { drink: 1.3, cost_performance: 1.1 },
        factors: { drink_score: tabelog.drink },
      },
      drink__non_alcoholic: {
        weights: { service: 1.1, mood: 1.1 },
        factors: { service_score: tabelog.service },
      },
      gender_group__women: {
        weights: { mood: 1.2, service: 1.2 },
        factors: { mood_score: tabelog.mood, service_score: tabelog.service },
      },
      gender_group__men: {
        weights: { food: 1.2, drink: 1.1, cost_performance: 1.1 },
        factors: { food_score: tabelog.food },
      },
      gender_group__mixed: {
        weights: { service: 1.1, mood: 1.1 },
        factors: { service_score: tabelog.service, mood_score: tabelog.mood },
      },
      age_group__early_20s: {
        weights: { mood: 1.2, cost_performance: 1.2, congestion: avgCongestion >= 40 ? 1.1 : 1.0 },
        factors: { mood_score: tabelog.mood, cost_performance_score: tabelog.cost_performance },
      },
      age_group__late_20s: {
        weights: { mood: 1.15, cost_performance: 1.15, drink: 1.05 },
        factors: { mood_score: tabelog.mood, cost_performance_score: tabelog.cost_performance },
      },
      age_group__early_30s: {
        weights: { food: 1.2, mood: 1.1, service: 1.1 },
        factors: { food_score: tabelog.food, mood_score: tabelog.mood },
      },
      age_group__late_30s: {
        weights: { food: 1.15, mood: 1.1, service: 1.1 },
        factors: { food_score: tabelog.food, mood_score: tabelog.mood },
      },
      age_group__40s: {
        weights: { food: 1.2, cost_performance: 1.2, drink: 1.1 },
        factors: { food_score: tabelog.food, cost_performance_score: tabelog.cost_performance },
      },
      age_group__50s_plus: {
        weights: { food: 1.2, service: 1.3, low_congestion: avgCongestion < 50 ? 1.1 : 0.95 },
        factors: { food_score: tabelog.food, service_score: tabelog.service },
      },
    }

    // DB에서 받은 active segment 목록 기준으로 전체 계산
    const all: Array<{ name: string; score: number; factors: Record<string, unknown> }> = []

    for (const segment of segments) {
      const def = segmentDefs[segment.name]
      const score = def
        ? Object.keys(def.weights).length === 0
          ? Math.round(baseScore * 10) / 10
          : Math.round(this.applySegmentWeights(baseScore, def.weights) * 10) / 10
        : Math.round(baseScore * 10) / 10  // 매핑 없는 segment는 baseScore 그대로

      all.push({ name: segment.name, score, factors: def?.factors ?? {} })
    }

    // 점수 내림차순 정렬 후 상위 N개만 저장
    all.sort((a, b) => b.score - a.score)
    const top = all.slice(0, TOP_SEGMENT_COUNT)

    const result: Record<string, { score: number; factors?: Record<string, unknown> }> = {}
    for (const item of top) {
      result[item.name] = { score: item.score, factors: item.factors }
    }

    // global은 downstream ranking job에서 항상 필요하므로 top N 밖이어도 반드시 유지
    if (!result.global) {
      const global = all.find((item) => item.name === 'global')
      if (global) {
        result.global = { score: global.score, factors: global.factors }
      }
    }

    return result
  }

  private applySegmentWeights(
    baseScore: number,
    weights: Record<string, number>,
  ): number {
    const avgWeight = Object.values(weights).reduce((a, b) => a + b) / Object.values(weights).length
    return baseScore * avgWeight
  }

  private checkDataCompleteness(input: PopularityInput): Record<string, unknown> {
    const hasRatings = Boolean(input.ratings && Array.isArray(input.ratings) && input.ratings.length > 0)
    const hasReviews = Boolean(
      input.google_extract && typeof input.google_extract === 'object' &&
      'reviews' in input.google_extract &&
      Array.isArray((input.google_extract as Record<string, unknown>).reviews) &&
      ((input.google_extract as Record<string, unknown>).reviews as unknown[]).length > 0
    )
    const hasPopularTimes = Boolean(
      input.google_extract && typeof input.google_extract === 'object' &&
      'popular_times' in input.google_extract &&
      (input.google_extract as Record<string, unknown>).popular_times
    )
    const hasMenus = Boolean(input.menus && Array.isArray(input.menus) && input.menus.length > 0)
    const hasOpeningHours = Boolean(input.store_opening_hours && Array.isArray(input.store_opening_hours) && input.store_opening_hours.length > 0)
    const hasPayments = Boolean(input.payments && Array.isArray(input.payments) && input.payments.length > 0)

    return {
      has_ratings: hasRatings,
      has_google_reviews: hasReviews,
      has_popular_times: hasPopularTimes,
      has_menus: hasMenus,
      has_opening_hours: hasOpeningHours,
      has_payments: hasPayments,
      coverage_score: this.calculateCoverageScore(input),
    }
  }

  private calculateCoverageScore(input: PopularityInput): number {
    let coverage = 0
    const total = 6

    if (input.ratings && Array.isArray(input.ratings) && input.ratings.length > 0) coverage++
    if (input.google_extract && typeof input.google_extract === 'object' && 'reviews' in input.google_extract) {
      const reviews = (input.google_extract as Record<string, unknown>).reviews
      if (Array.isArray(reviews) && reviews.length > 0) coverage++
    }
    if (input.google_extract && typeof input.google_extract === 'object' && 'popular_times' in input.google_extract) {
      const pt = (input.google_extract as Record<string, unknown>).popular_times
      if (pt && typeof pt === 'object' && 'days' in pt) coverage++
    }
    if (input.menus && Array.isArray(input.menus) && input.menus.length > 0) coverage++
    if (input.store_opening_hours && Array.isArray(input.store_opening_hours) && input.store_opening_hours.length > 0) coverage++
    if (input.payments && Array.isArray(input.payments) && input.payments.length > 0) coverage++

    return Math.round((coverage / total) * 100) / 100
  }

  private calculateConfidenceScore(completeness: Record<string, unknown>): number {
    const coverage = (completeness.coverage_score as number) ?? 0.5
    const hasRatings = Boolean(completeness.has_ratings)
    const hasReviews = Boolean(completeness.has_google_reviews)

    let confidence = coverage * 0.5

    if (hasRatings) confidence += 0.25
    if (hasReviews) confidence += 0.25

    return Math.round(confidence * 100) / 100
  }

  private generateNotes(completeness: Record<string, unknown>, aiEnabled: boolean): string {
    const coverage = (completeness.coverage_score as number) ?? 0

    if (coverage === 1.0) {
      return aiEnabled ? 'Perfect data availability with AI analysis enabled.' : 'Complete data availability.'
    }

    const missing = []
    if (!completeness.has_ratings) missing.push('ratings')
    if (!completeness.has_google_reviews) missing.push('Google reviews')
    if (!completeness.has_menus) missing.push('menus')

    const missingText = missing.length > 0 ? ` Missing: ${missing.join(', ')}.` : ''
    return `Data coverage: ${Math.round(coverage * 100)}%.${missingText}`
  }
}
