import { useCallback } from 'react'
import { groupPhotos } from './photoRules'
import { PhotoGroup, PrivatePhoto } from './PrivatePhoto'
import { staffSellRequestApi } from './sellRequestApi'
import styles from './PhotoSection.module.css'

export function StaffPhoto({ requestId, photoId, label, size }) {
  const read = useCallback((options) => staffSellRequestApi.readEvidence(requestId, photoId, options), [requestId, photoId])
  return <PrivatePhoto read={read} label={label} size={size} />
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
      <PhotoGroup>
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
      </PhotoGroup>
      {evidence.length === 0 && <p>Khách không gửi ảnh nào.</p>}
      <NotSentPhotos items={notSent} />
    </>
  )
}
