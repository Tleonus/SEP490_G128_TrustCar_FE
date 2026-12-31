/** Thang điểm từng bộ phận của cả hai lần thẩm định. Hàm thuần, cùng quy tắc với `domain/score.js` của backend. */

export const NEEDS_VISIT = 'NEEDS_VISIT'
export const SCORES = Object.freeze(Array.from({ length: 10 }, (_, index) => index + 1))
const PASS_SCORE = 5

const LEVELS = [
  { from: 9, label: 'Rất tốt', tone: 'pass' },
  { from: 7, label: 'Tốt', tone: 'pass' },
  { from: PASS_SCORE, label: 'Trung bình', tone: 'waiting' },
  { from: 1, label: 'Kém', tone: 'fail' },
]
const OLD_RESULTS = { PASS: { label: 'Đạt', tone: 'pass' }, FAIL: { label: 'Không đạt', tone: 'fail' } }

const oneDecimal = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })
export const scoreText = (score) => oneDecimal.format(score)

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F112 */
export const levelOf = (score) => LEVELS.find(({ from }) => score >= from) ?? LEVELS.at(-1)

/** Câu chữ của một bộ phận; kết quả gửi trước khi có điểm vẫn hiện Đạt hoặc Không đạt. */
export function verdictOf({ score = null, result = null } = {}) {
  if (score !== null) return { label: `${score}/10 · ${levelOf(score).label}`, tone: levelOf(score).tone }
  if (result === NEEDS_VISIT) return { label: 'Cần xem trực tiếp', tone: 'waiting' }
  return OLD_RESULTS[result] ?? { label: 'Chưa có kết quả', tone: undefined }
}

const isScore = (score) => Number.isInteger(score)
export const isScored = ({ score, result }) => isScore(score) || result === NEEDS_VISIT
export const needsReason = ({ score }) => isScore(score) && score < PASS_SCORE

/** Trung bình các bộ phận có điểm, làm tròn một chữ số; null khi chưa chấm bộ phận nào. */
export function summarize(items) {
  const scores = items.map(({ score }) => score).filter(isScore)
  const total = scores.reduce((sum, score) => sum + score, 0)
  return {
    average: scores.length ? Math.round((total * 10) / scores.length) / 10 : null,
    scored: scores.length, needsVisit: items.filter(({ result }) => result === NEEDS_VISIT).length, total: items.length,
  }
}

/**
 * Bộ phận cần chú ý lên đầu: dưới 5 điểm hoặc không đạt, rồi cần xem trực tiếp, còn lại giữ thứ tự.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F113
 */
export function byConcern(items) {
  const rank = (item) => {
    if (needsReason(item) || (item.score == null && item.result === 'FAIL')) return 0
    return item.result === NEEDS_VISIT ? 1 : 2
  }
  return items.map((item, index) => ({ item, index })).sort((a, b) => rank(a.item) - rank(b.item) || a.index - b.index).map(({ item }) => item)
}
export const isConcern = (item) => needsReason(item) || item.result === NEEDS_VISIT || (item.score == null && item.result === 'FAIL')
