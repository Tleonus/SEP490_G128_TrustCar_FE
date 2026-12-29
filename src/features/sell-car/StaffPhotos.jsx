import { useCallback } from 'react'
import { Button, Image } from 'antd'
import { groupPhotos } from './photoRules'
import { Photo } from './SellCarCommon'
import { staffSellRequestApi } from './sellRequestApi'
import { useLoad } from './useLoad'
import styles from './PhotoSection.module.css'

export function StaffPhoto({ requestId, photoId, label }) {
  const load = useCallback((options) => staffSellRequestApi.readEvidence(requestId, photoId, options), [requestId, photoId])
  const { data, error, reload } = useLoad(load)
  if (error) return <Button size="small" onClick={reload}>Tải lại ảnh</Button>
  return <Photo photo={data && { file: data }} label={label} />
}

export function NotSentPhotos({ items = [] }) {
  if (!items.length) return null
  return (
    <dl className={styles.notSent}>
      {items.map(({ id, label }) => <div key={id}><dt>{label}</dt><dd>Khách không gửi</dd></div>)}
    </dl>
  )
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F30 */
export default function StaffPhotos({ requestId, evidence, notSent }) {
  return (
    <>
      <Image.PreviewGroup>
        <div className={styles.staffGroups}>
          {groupPhotos(evidence).map(({ id, label, photos }) => (
            <section key={id} data-many={photos.length > 1}>
              <h3>{label}</h3>
              <div className={styles.staffThumbs}>
                {photos.map((photo, index) => (
                  <StaffPhoto key={photo.id} requestId={requestId} photoId={photo.id} label={`${label}, ảnh ${index + 1}`} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </Image.PreviewGroup>
      {evidence.length === 0 && <p>Khách không gửi ảnh nào.</p>}
      <NotSentPhotos items={notSent} />
    </>
  )
}
