import { Alert, Button, Input, Skeleton } from 'antd'
import { ArrowLeftOutlined, CalculatorOutlined, PhoneOutlined, ReloadOutlined } from '@ant-design/icons'
import { dashboardSlot, getValuationInputs, vehicleFields } from './sellCarMock'
import { Field, PhotoHint, PhotoInput, PriceRange, Section, Timestamp, VehicleSummary } from './SellCarCommon'
import styles from './SellCar.module.css'

const valuationFields = vehicleFields.filter(({ id }) => id === 'variant' || id === 'location')

export function PriceCard({ price, onContact }) {
  return (
    <Section title="Giá bán tham khảo" icon={<CalculatorOutlined />} className={styles.pricePanel}>
      <p className={styles.priceAmount}><PriceRange range={price.range} /></p>
      <p className={styles.priceDisclaimer}>Showroom sẽ xác nhận giá chào mua sau khi xem xe.</p>
      {onContact && (
        <div className={styles.priceActions}>
          <Button size="large" type="primary" icon={<PhoneOutlined />} onClick={onContact}>Liên hệ showroom</Button>
        </div>
      )}
      <dl className={styles.definitionGrid}>
        <div><dt>Phương pháp</dt><dd>{price.method}</dd></div>
        <div><dt>Thời điểm tính</dt><dd><Timestamp value={price.calculatedAt} /></dd></div>
      </dl>
      <div className={styles.summaryBlock}>
        <h3>Nguồn giá đối chiếu</h3>
        <dl className={styles.sources}>
          {price.sources.map(({ label, name, range }) => (
            <div key={label}>
              <dt>{label}<small>{name}</small></dt>
              <dd><PriceRange range={range} /></dd>
            </div>
          ))}
        </dl>
      </div>
    </Section>
  )
}

export default function Valuation({
  assessment, valuation, computing, attempted, onChange, onCompute, onBack, onContact,
}) {
  const { extras, result } = valuation
  const { vehicle, missing } = getValuationInputs(assessment, extras)
  const price = result?.status === 'available' ? result : null

  return (
    <div className={styles.stack}>
      {price && <PriceCard price={price} onContact={onContact} />}
      {computing && (
        <Section title="Đang tính giá" icon={<CalculatorOutlined />} description="Đang đối chiếu dữ liệu xe và các nguồn giá tham khảo.">
          <div role="status" aria-label="Đang tính giá" className={styles.skeleton}><Skeleton active title={false} paragraph={{ rows: 2 }} /></div>
        </Section>
      )}
      {!computing && result?.status === 'sourceError' && (
        <Alert showIcon type="warning" title="Nguồn giá đang gián đoạn"
          description="Thông tin bạn đã nhập được giữ lại. Bạn có thể thử tính lại hoặc liên hệ showroom." />
      )}
      {!computing && result?.status === 'noMarketData' && (
        <Alert showIcon type="info" title="Chưa đủ căn cứ tính giá"
          description="Chưa có đủ dữ liệu xe tương đương hoặc căn cứ khấu hao phù hợp. Showroom có thể trao đổi thêm về xe của bạn." />
      )}

      <form className={styles.stack} noValidate onSubmit={(event) => { event.preventDefault(); onCompute() }}>
        <Section title={price ? 'Thông tin đã dùng để tính giá' : 'Thông tin định giá'}
          icon={<CalculatorOutlined />}
          description={price ? undefined : 'Thông tin hợp lệ đã khai được điền sẵn. Bổ sung mục còn thiếu để tính giá.'}>
          <VehicleSummary vehicle={{ ...vehicle, variant: undefined, location: undefined }} />
          <div className={styles.fieldGrid}>
            {valuationFields.map(({ id, label, placeholder, maxLength }) => {
              const error = attempted && missing.includes(label) ? `Nhập ${label.toLowerCase()}.` : ''
              return (
                <Field key={id} id={`valuation-${id}`} label={label} required error={error}>
                  <Input
                    id={`valuation-${id}`} size="large" value={extras[id] ?? ''} placeholder={placeholder}
                    maxLength={maxLength} disabled={computing} aria-required="true" aria-invalid={Boolean(error)}
                    aria-describedby={error ? `valuation-${id}-error` : undefined} status={error ? 'error' : undefined}
                    onChange={(event) => onChange(id, event.target.value)}
                  />
                </Field>
              )
            })}
          </div>
          <div className={styles.valuationPhoto}>
            <PhotoInput slot={dashboardSlot} photo={extras.dashboard} disabled={computing}
              invalid={attempted && !extras.dashboard} onChange={(value) => onChange('dashboard', value)} />
            <PhotoHint />
          </div>
          {attempted && missing.length > 0 && (
            <Alert showIcon type="warning" title="Bổ sung để tính giá" description={missing.join(' · ')} />
          )}
        </Section>
        <div className={styles.actions}>
          <Button size="large" icon={<ArrowLeftOutlined />} onClick={onBack}>Kết quả sơ bộ</Button>
          <div className={styles.endActions}>
            {!price && result?.status !== 'noMarketData' && (
              <Button
                size="large" htmlType="submit" loading={computing}
                icon={result?.status === 'sourceError' ? <ReloadOutlined /> : <CalculatorOutlined />}
              >
                {result?.status === 'sourceError' ? 'Thử lại' : 'Tính giá tham khảo'}
              </Button>
            )}
            {!price && <Button size="large" type="primary" icon={<PhoneOutlined />} onClick={onContact}>Liên hệ showroom</Button>}
          </div>
        </div>
      </form>
    </div>
  )
}
