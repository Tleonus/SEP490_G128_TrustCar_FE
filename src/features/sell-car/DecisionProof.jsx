import { ItemPhotos } from './InspectionItem'
import { SLIP_ITEM } from './decisionRules'
import styles from './Contract.module.css'

/** Ảnh phiếu khách đã ký, chỉ để xem. Người không có quyền xem thì không dùng thành phần này. */
export default function DecisionProof({ requestId, slipIds, read }) {
  const photos = slipIds.map((id) => ({ id, itemId: SLIP_ITEM.id }))
  return (
    <div className={styles.pagePhotos}>
      <ItemPhotos item={SLIP_ITEM} photos={photos} requestId={requestId} read={read} />
    </div>
  )
}
