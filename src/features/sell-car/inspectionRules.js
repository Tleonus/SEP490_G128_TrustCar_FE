import { mileageError, priceError } from './fieldRules'

/** Quy tắc của màn hình thẩm định lần 2 và phần khách trả lời giá mua. Hàm thuần, không gọi API. */

export const MAX_ITEM_PHOTOS = 3
export const MAX_INSPECTION_PHOTOS = 60

export const INSPECTION_RESULTS = Object.freeze([{ value: 'PASS', label: 'Đạt' }, { value: 'FAIL', label: 'Không đạt' }])

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F41 */
export const OFFER_CHOICES = Object.freeze([
  {
    value: 'SELL', label: 'Đồng ý bán', title: 'Đồng ý bán xe theo giá này?', done: 'Bạn đã đồng ý bán xe.',
    text: 'Showroom sẽ trình Manager duyệt. Việc mua bán chỉ chắc chắn khi hồ sơ ghi "Showroom đồng ý mua xe".',
  },
  {
    value: 'CONSIGN', label: 'Không bán, muốn ký gửi', title: 'Chọn ký gửi thay vì bán?', done: 'Đã ghi nhận bạn muốn ký gửi.',
    text: 'Nhân viên bán hàng sẽ liên hệ với bạn để làm hợp đồng ký gửi. Sau khi chọn, bạn không quay lại giá mua này được.',
  },
  {
    value: 'DECLINE', label: 'Không bán, nhận lại xe', title: 'Không bán và nhận lại xe?', done: 'Hồ sơ đã kết thúc. Bạn có thể nhận lại xe.',
    text: 'Hồ sơ sẽ kết thúc và không mở lại được. Bạn có thể gửi hồ sơ mới sau này.',
  },
])
export const choiceLabel = (choice) => OFFER_CHOICES.find(({ value }) => value === choice)?.label ?? 'Đã trả lời'

/** Nội dung đang nhập, lấy từ bản nháp backend trả về. */
export function initialInspection({ inspection: { items, draft } }) {
  const saved = new Map((draft?.items ?? []).map((item) => [item.id, item]))
  return {
    mileage: draft?.mileage ?? null,
    priceVnd: draft?.priceVnd ?? null,
    conclusion: draft?.conclusion ?? null,
    note: draft?.note ?? '',
    items: items.map(({ id }) => ({ id, result: saved.get(id)?.result ?? null, note: saved.get(id)?.note ?? '' })),
  }
}

const textOrNull = (value) => value.trim() || null

export const offerCommand = ({ mileage, priceVnd, note, items }, version) => ({
  version, mileage, priceVnd, note: textOrNull(note),
  items: items.map(({ id, result, note: itemNote }) => ({ id, result, note: textOrNull(itemNote) })),
})
export const inspectionCommand = (input, version) => ({ ...offerCommand(input, version), conclusion: input.conclusion })

/** So với bản nháp trên hệ thống, để chỉ hỏi lại khi thật sự có nội dung chưa lưu. */
export const hasUnsavedInspection = (input, request) => (
  JSON.stringify(inspectionCommand(input)) !== JSON.stringify(inspectionCommand(initialInspection(request)))
)

/**
 * Khách có thể khai nhầm nên chỉ nhắc nhân viên, không chặn.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F102
 */
export const lowerThanDeclared = (mileage, declared) => Number.isFinite(mileage) && Number.isFinite(declared) && mileage < declared

export const inspectionFieldId = (name) => `inspection-${name}`

function itemError({ result, note }) {
  if (!result) return 'Chọn Đạt hoặc Không đạt.'
  return result === 'FAIL' && !note.trim() ? 'Ghi rõ chỗ không đạt.' : ''
}

/**
 * Chỗ còn thiếu trước khi gửi giá mua, theo thứ tự trên màn hình. `first` là ô cần đưa tới.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F35
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F99
 */
export function findOfferErrors({ mileage, priceVnd, items }) {
  const failures = items.map((item) => [item.id, itemError(item)]).filter(([, message]) => message)
  const wrongMileage = mileage == null ? 'Nhập số km trên đồng hồ xe.' : mileageError(mileage)
  const wrongPrice = priceError(priceVnd, 'giá mua')
  const errors = {
    ...(wrongMileage ? { mileage: wrongMileage } : {}),
    ...(failures.length ? { items: Object.fromEntries(failures) } : {}),
    ...(wrongPrice ? { priceVnd: wrongPrice } : {}),
  }
  const [name] = Object.keys(errors)
  return name ? { ...errors, first: inspectionFieldId(name === 'items' ? `item-${failures[0][0]}` : name) } : null
}

export const inspectionProgress = (items) => `Đã có kết quả ${items.filter(({ result }) => result).length}/${items.length} mục`

export const photosOfItem = (photos, itemId) => (photos ?? []).filter((photo) => photo.itemId === itemId)

/** Chỗ còn lại cho một mục, tính cả ảnh đang gửi. */
export function photoRoom(photos, pending, itemId) {
  const all = [...photos, ...pending]
  return Math.max(0, Math.min(MAX_ITEM_PHOTOS - photosOfItem(all, itemId).length, MAX_INSPECTION_PHOTOS - all.length))
}
