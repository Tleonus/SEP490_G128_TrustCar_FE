export const policy = {
  revision: 'TC-CPO-01',
  passingScore: 75,
  valuationStatuses: ['pass'],
  acceptsRequests: true,
  channelKeys: ['phone', 'zalo', 'messenger', 'visit'],
  groups: [
    {
      label: 'Giấy tờ & lịch sử',
      criteria: [
        { id: 'documents', label: 'Đăng ký và đăng kiểm còn hiệu lực', weight: 2 },
        { id: 'collision', label: 'Xe chưa từng va chạm ảnh hưởng kết cấu', weight: 3, exclusion: 'Xe từng va chạm ảnh hưởng kết cấu.' },
        { id: 'flood', label: 'Xe chưa từng bị ngập nước', weight: 3, exclusion: 'Xe từng bị ngập nước.' },
      ],
    },
    {
      label: 'Ngoại thất & nội thất',
      criteria: [
        { id: 'exterior', label: 'Thân vỏ không có móp hoặc hư hỏng lớn', weight: 2, photos: ['front', 'rear'] },
        { id: 'interior', label: 'Ghế và thiết bị trong cabin hoạt động bình thường', weight: 1, photos: ['cabin'] },
      ],
    },
    {
      label: 'Vận hành',
      criteria: [
        { id: 'operation', label: 'Xe khởi động bình thường, không có đèn cảnh báo lỗi', weight: 2 },
        { id: 'undercarriage', label: 'Khung gầm và hệ thống phanh', onsite: true },
      ],
    },
  ],
}

export const vehicleFields = [
  { id: 'make', label: 'Hãng xe', placeholder: 'VD VinFast', maxLength: 60, required: true },
  { id: 'model', label: 'Dòng xe', placeholder: 'VD Lux SA2.0', maxLength: 60, required: true },
  { id: 'year', label: 'Năm sản xuất', placeholder: 'VD 2021', min: 1900, max: new Date().getFullYear(), required: true },
  { id: 'mileage', label: 'Số km đã đi', placeholder: 'VD 52000', min: 0, max: 2000000, required: true },
  { id: 'variant', label: 'Phiên bản', placeholder: 'VD Tiêu chuẩn', maxLength: 80 },
  { id: 'location', label: 'Tỉnh / thành phố', placeholder: 'VD Hà Nội', maxLength: 80 },
]

export const photoSlots = [
  { id: 'front', label: 'Ảnh đầu xe' },
  { id: 'rear', label: 'Ảnh đuôi xe' },
  { id: 'cabin', label: 'Ảnh nội thất' },
]
export const dashboardSlot = { id: 'dashboard', label: 'Ảnh bảng đồng hồ' }
export const answerLabels = { yes: 'Đúng', no: 'Không đúng', unknown: 'Chưa rõ' }
export const statusLabels = { pass: 'Đạt sơ bộ', fail: 'Chưa đạt sơ bộ', incomplete: 'Cần bổ sung' }
export const scenarios = {
  standard: 'Hoạt động bình thường',
  sourceError: 'Nguồn giá gián đoạn',
  noMarketData: 'Chưa đủ căn cứ tính giá',
  noChannels: 'Kênh trực tiếp chưa khả dụng',
  intakeClosed: 'Showroom tạm ngừng nhận yêu cầu',
  submitInterrupted: 'Gửi yêu cầu bị gián đoạn',
}

const criteria = policy.groups.flatMap((group) => group.criteria)
const scoredCriteria = criteria.filter((item) => !item.onsite)
const totalWeight = scoredCriteria.reduce((sum, item) => sum + item.weight, 0)
const hasValue = (value) => String(value ?? '').trim() !== ''

export function validVehicleValue(field, value) {
  if (!hasValue(value)) return false
  if (field.min == null) return String(value).trim().length <= field.maxLength
  return /^\d+$/.test(String(value)) && Number(value) >= field.min && Number(value) <= field.max
}

export function assess(draft) {
  const missing = vehicleFields
    .filter((field) => field.required && !validVehicleValue(field, draft.vehicle[field.id]))
    .map((field) => field.label)
  missing.push(...photoSlots.filter(({ id }) => !draft.photos[id]).map(({ label }) => label))

  const exclusions = []
  let earned = 0
  let evaluated = 0
  for (const item of scoredCriteria) {
    const answer = draft.answers[item.id]
    if (item.exclusion && answer === 'no') exclusions.push(item.exclusion)
    if (answer !== 'yes' && answer !== 'no') {
      missing.push(item.label)
      continue
    }
    if (item.photos?.some((id) => !draft.photos[id])) continue
    evaluated += item.weight
    if (answer === 'yes') earned += item.weight
  }

  const score = evaluated ? Math.round((earned / evaluated) * 100) : null
  const completeness = totalWeight ? Math.round((evaluated / totalWeight) * 100) : null
  let status = 'pass'
  if (exclusions.length) status = 'fail'
  else if (missing.length || score == null) status = 'incomplete'
  else if (earned * 100 < policy.passingScore * evaluated) status = 'fail'

  return {
    status, missing, exclusions, score, completeness,
    onsite: criteria.filter((item) => item.onsite).map((item) => item.label),
  }
}

export function emptyWorkspace() {
  return {
    draft: { vehicle: {}, answers: {}, photos: {} },
    assessment: null,
    valuation: { extras: {}, result: null },
    contact: { phone: '', desiredPrice: '' },
    receipt: null,
    savedAt: null,
  }
}

function samplePhoto(index, name) {
  return { name, url: `/showroom-3d/cars/TC-2026-0025/${index}.webp` }
}

export function sampleDraft() {
  return {
    vehicle: { make: 'VinFast', model: 'Lux SA2.0', year: '2021', mileage: '52000' },
    answers: Object.fromEntries(scoredCriteria.map(({ id }) => [id, 'yes'])),
    photos: {
      front: samplePhoto(1, 'dau-xe.webp'),
      rear: samplePhoto(5, 'duoi-xe.webp'),
      cabin: samplePhoto(6, 'noi-that.webp'),
    },
  }
}

export const sampleExtras = {
  variant: 'Tiêu chuẩn',
  location: 'Hà Nội',
  dashboard: samplePhoto(11, 'bang-dong-ho.webp'),
}

export function canValue(assessment) {
  return Boolean(assessment && policy.valuationStatuses.includes(assessment.result.status))
}

export function getValuationInputs(assessment, extras) {
  const vehicle = { ...assessment.draft.vehicle, variant: extras.variant, location: extras.location }
  const missing = vehicleFields.filter((field) => !validVehicleValue(field, vehicle[field.id])).map(({ label }) => label)
  if (!extras.dashboard) missing.push(dashboardSlot.label)
  return { vehicle, missing }
}

const sampleSources = [
  { label: 'Giá niêm yết showroom', name: 'Kho xe TrustCar (mẫu)', range: [470000000, 500000000] },
  { label: 'Giá giao dịch đã chốt', name: 'Hồ sơ giao dịch TrustCar (mẫu)', range: [430000000, 460000000] },
  { label: 'Giá rao thị trường', name: 'Tập tin rao đã đối chiếu (mẫu)', range: [445000000, 485000000] },
]

function isSampleVehicle(vehicle) {
  return vehicle.make?.trim().toLowerCase() === 'vinfast' &&
    vehicle.model?.trim().toLowerCase() === 'lux sa2.0' && vehicle.year === '2021'
}

export function estimatePrice(vehicle, scenario, retry, calculatedAt) {
  if (scenario === 'sourceError' && !retry) return { status: 'sourceError' }
  if (scenario === 'noMarketData' || !isSampleVehicle(vehicle)) return { status: 'noMarketData' }
  return {
    status: 'available',
    range: [430000000, 470000000],
    method: 'So sánh với xe tương đương',
    calculatedAt,
    sources: sampleSources,
  }
}

export function procurementFor(request) {
  if (!isSampleVehicle(request.assessment.draft.vehicle)) return null
  const resale = 500000000
  const cost = 30000000
  const reserve = 10000000
  const target = 40000000
  const ceiling = resale - cost - reserve - target
  const offer = ceiling - 10000000
  return {
    resale, cost, reserve, target, ceiling, offer,
    margin: resale - cost - reserve - offer,
    excess: Math.max(0, (request.desiredPrice ?? 0) - ceiling),
    basis: 'Xe tương đương trong kho, giao dịch đã chốt và tin rao đã đối chiếu trong bộ dữ liệu mẫu.',
  }
}

export function normalizeContact({ phone, desiredPrice }) {
  const normalizedPhone = phone.trim().replace(/[\s.()-]/g, '').replace(/^\+84/, '0')
  const priceText = desiredPrice.trim()
  const price = priceText === '' ? null : Number(priceText.replace(/[\s.,]/g, ''))
  const validPrice = price == null || (/^(?:\d+|\d{1,3}(?:\.\d{3})+|\d{1,3}(?:,\d{3})+|\d{1,3}(?: \d{3})+)$/.test(priceText) && Number.isSafeInteger(price) && price > 0)
  return {
    phone: normalizedPhone, desiredPrice: price,
    errors: {
      phone: /^0\d{9}$/.test(normalizedPhone) ? '' : 'Nhập số điện thoại Việt Nam hợp lệ.',
      desiredPrice: validPrice ? '' : 'Nhập giá mong muốn lớn hơn 0 bằng VND.',
    },
  }
}

export const sampleRequests = [
  { code: 'BX-MAU-0081', customer: 'Khách hàng mẫu A', phone: '0900000081', desiredPrice: 450000000, time: '2026-11-30T02:42:00Z' },
  { code: 'BX-MAU-0080', customer: 'Khách hàng mẫu B', phone: '0900000080', desiredPrice: null, time: '2026-11-29T09:30:00Z' },
].map(({ code, customer, phone, desiredPrice, time }, index) => {
  const draft = sampleDraft()
  if (index > 0) {
    draft.answers.collision = 'unknown'
    delete draft.photos.cabin
  }
  return {
    code, customer, phone, desiredPrice, receivedAt: time, extras: index === 0 ? sampleExtras : {},
    assessment: { draft, revision: policy.revision, submittedAt: time, result: assess(draft) },
    price: index === 0 ? estimatePrice(draft.vehicle, 'standard', false, time) : null,
  }
})
