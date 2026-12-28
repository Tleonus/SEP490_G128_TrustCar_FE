import { CarOutlined } from '@ant-design/icons'
import { HandoverContent } from './HandoverReview'
import { HandoverGallery } from './HandoverPhotos'
import { Section } from './SellCarCommon'
import { customerSellRequestApi } from './sellRequestApi'
import contract from './Contract.module.css'
import shared from './SellCar.module.css'

/**
 * Trước khi Manager duyệt, backend không gửi gì về biên bản.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F71
 */
export default function CustomerHandover({ requestId, handover }) {
  return (
    <Section title="Showroom đã nhận xe" icon={<CarOutlined />} description="Bản giấy có chữ ký hai bên do bạn và showroom mỗi bên giữ một bản.">
      <div className={shared.stack}>
        <HandoverContent content={handover} />
        <div>
          <h3 className={contract.subtitle}>Ảnh xe khi nhận</h3>
          <HandoverGallery requestId={requestId} photos={handover.photos} read={customerSellRequestApi.readHandoverPhoto} />
        </div>
      </div>
    </Section>
  )
}
