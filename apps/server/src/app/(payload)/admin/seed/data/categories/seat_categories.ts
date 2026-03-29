import { buildSeatCategories } from "."

export const SEAT_CATEGORY_SOURCE = `
1. テーブル席
2. 完全個室
3. カウンター
4. 座敷
5. 掘りごたつ
6. 立ち飲み席
7. 半個室
8. テラス
`

export const seat_category = {
  seat: buildSeatCategories(SEAT_CATEGORY_SOURCE),
}