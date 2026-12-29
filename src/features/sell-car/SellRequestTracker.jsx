import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Button, Empty, Input, Modal, Pagination, Skeleton, Tag } from 'antd'
import { ArrowLeftOutlined, CalendarOutlined, CarOutlined, FileDoneOutlined, HistoryOutlined } from '@ant-design/icons'
import { Link } from 'react-router-dom'
import { formatPrice } from '../../utils/format'
import CustomerContract from './CustomerContract'
import CustomerHandover from './CustomerHandover'
import OfferPanel, { DecisionModal } from './OfferPanel'
import { OFFER_CHOICES } from './inspectionRules'
import { Field, Section, StatusTag, Timestamp } from './SellCarCommon'
import { customerSellRequestApi } from './sellRequestApi'
import {
  actionLabel, checklistResultLabel, customerActions, customerNextStep, formatRange, MAX_TEXT_LENGTH,
  needsFreshCopy, priceChanged, QUOTE_NOTICE, sellRequestErrorText, vehicleFacts, vehicleTitle,
} from './sellRequestRules'
import { useLoad } from './useLoad'
import VisitPicker from './VisitPicker'
import { formatVisit } from './visitTime'
import styles from './SellCar.module.css'
import live from './LiveSellCar.module.css'

function LoadError({ error, onRetry }) {
  return <Alert showIcon type="error" title={sellRequestErrorText(error)} action={<Button size="small" onClick={onRetry}>Thử lại</Button>} />
}

function RequestList({ onSelect, onStart }) {
  const [page, setPage] = useState(1)
  const load = useCallback((options) => customerSellRequestApi.list({ page, ...options }), [page])
  const { loading, data, error, reload } = useLoad(load)
  return (
    <Section title="Hồ sơ bán xe đã gửi" icon={<FileDoneOutlined />}>
      {loading && !data && <Skeleton active />}
      {error && <LoadError error={error} onRetry={reload} />}
      {data?.items.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Bạn chưa gửi hồ sơ nào">
        <Button type="primary" onClick={onStart}>Kiểm định xe</Button>
      </Empty>}
      {data?.items.length > 0 && <ul className={live.historyList}>
        {data.items.map((item) => (
          <li className={live.historyRow} key={item.id}>
            <div>
              <strong>{vehicleTitle(item.vehicle)}</strong>
              <span>{item.code} · Gửi <Timestamp value={item.receivedAt} /></span>
              <span><StatusTag status={item.status} /></span>
            </div>
            <Button onClick={() => onSelect(item.id)} aria-label={`Xem hồ sơ ${item.code}`}>Xem hồ sơ</Button>
          </li>
        ))}
      </ul>}
      {data?.meta?.totalPages > 1 && <Pagination current={page} total={data.meta.total} pageSize={data.meta.limit}
        showSizeChanger={false} onChange={setPage} disabled={loading} />}
    </Section>
  )
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F05 */
function QuotePanel({ quote, children }) {
  return (
    <section className={live.estimate} aria-labelledby="sell-request-quote-title">
      <div className={live.estimateHeading}>
        <h2 id="sell-request-quote-title">Giá tham khảo từ showroom</h2>
        <p className={live.amount}>{formatRange(quote.range)}</p>
        <p>{QUOTE_NOTICE}. Gửi lúc <Timestamp value={quote.quotedAt} />{quote.version > 1 && `, cập nhật lần ${quote.version - 1}`}.</p>
      </div>
      <div className={live.estimateBody}>
        <div>
          <h3 className={live.panelTitle}>Kết quả từng mục</h3>
          <ul className={live.resultList}>
            {quote.checklist.map((item) => (
              <li key={item.id}><span>{item.label}</span><Tag className={styles.status} data-status={item.result === 'PASS' ? 'pass' : item.result === 'FAIL' ? 'fail' : undefined}>{checklistResultLabel(item.result)}</Tag>{item.note && <p>{item.note}</p>}</li>
            ))}
          </ul>
        </div>
        {quote.note && <div><h3 className={live.panelTitle}>Ghi chú của showroom</h3><p className={live.note}>{quote.note}</p></div>}
        {children}
      </div>
    </section>
  )
}

function WithdrawModal({ status, busy, error, onCancel, onConfirm }) {
  const [reason, setReason] = useState('')
  return (
    <Modal open title={status === 'QUOTED' ? 'Từ chối giá và dừng hồ sơ?' : 'Dừng hồ sơ này?'} okText="Dừng hồ sơ" cancelText="Giữ hồ sơ"
      okButtonProps={{ danger: true }} cancelButtonProps={{ disabled: busy }} confirmLoading={busy} onCancel={onCancel}
      onOk={() => onConfirm(reason)}>
      <div className={styles.stack}>
        <p>Hồ sơ đã dừng không mở lại được. Bạn vẫn xem được và có thể gửi hồ sơ mới.</p>
        <Field id="withdraw-reason" label="Lý do (không bắt buộc)">
          <Input.TextArea id="withdraw-reason" rows={3} maxLength={MAX_TEXT_LENGTH} value={reason} disabled={busy}
            onChange={(event) => setReason(event.target.value)} />
        </Field>
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  )
}

function RequestFacts({ request }) {
  return (
    <Section title={vehicleTitle(request.vehicle)} icon={<CarOutlined />} description={vehicleFacts(request.vehicle)}>
      <dl className={styles.definitionGrid}>
        <div><dt>Mã hồ sơ</dt><dd>{request.code}</dd></div>
        <div><dt>Gửi lúc</dt><dd><Timestamp value={request.receivedAt} /></dd></div>
        <div><dt>Số điện thoại</dt><dd>{request.contactPhone}</dd></div>
        <div><dt>Giá mong muốn</dt><dd>{request.desiredPriceVnd == null ? 'Chưa nhập' : formatPrice(request.desiredPriceVnd)}</dd></div>
      </dl>
    </Section>
  )
}

/**
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F04
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F07
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F08
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F09
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F39
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F42
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F43
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F57
 */
function RequestDetail({ id, onBack }) {
  const load = useCallback((options) => customerSellRequestApi.get(id, options), [id])
  const { loading, data: request, error, reload, setData } = useLoad(load)
  const [openedAt] = useState(() => Date.now())
  const [dialog, setDialog] = useState(null)
  const [busy, setBusy] = useState(false)
  const [dialogError, setDialogError] = useState('')
  const [notice, setNotice] = useState(null)
  const heading = useRef(null)
  // Nút bấm nằm cuối trang, nên đưa khách về chỗ có câu báo kết quả.
  useEffect(() => { if (notice) heading.current?.scrollIntoView({ block: 'center' }) }, [notice])

  const open = (name) => { setNotice(null); setDialogError(''); setDialog(name) }

  async function run(action, done) {
    setBusy(true)
    setDialogError('')
    try {
      setData(await action())
      setDialog(null)
      setNotice({ type: 'success', text: done })
    } catch (failure) {
      if (needsFreshCopy(failure)) {
        setDialog(null)
        setNotice({ type: 'warning', text: priceChanged(failure)
          ? sellRequestErrorText(failure) : 'Hồ sơ vừa thay đổi. Dưới đây là bản mới nhất.' })
        reload()
      } else setDialogError(sellRequestErrorText(failure))
    } finally {
      setBusy(false)
    }
  }

  const back = <Button icon={<ArrowLeftOutlined />} onClick={onBack}>Tất cả hồ sơ</Button>
  if (!request) return <div className={styles.stack}><div>{back}</div>{loading
    ? <Section title="Đang mở hồ sơ"><Skeleton active /></Section> : <LoadError error={error} onRetry={reload} />}</div>

  const { version, status, quote, visit, offer, contract, handover } = request
  const can = customerActions(request, openedAt)
  const locked = loading || busy
  const choice = offer && OFFER_CHOICES.find(({ value }) => value === dialog)
  return (
    <div className={styles.stack}>
      <div ref={heading} className={live.requestHeading}>{back}<StatusTag status={status} /></div>
      {error && <LoadError error={error} onRetry={reload} />}
      {notice && <Alert showIcon type={notice.type} title={notice.text} />}
      <Alert showIcon type="info" title={customerNextStep(status, { atShowroom: Boolean(handover) })} description={['REJECTED', 'RETURNED'].includes(status) && request.closedReason ? `Lý do: ${request.closedReason}` : undefined} />
      {visit && status === 'VISIT_SCHEDULED' && <Section title="Lịch mang xe đến" icon={<CalendarOutlined />}>
        <p className={live.visitTime}>{formatVisit(visit.scheduledAt)}</p>
        {can.reschedule && <Button disabled={locked} onClick={() => open('visit')}>Đổi ngày</Button>}
      </Section>}
      {status === 'VISIT_MISSED' && <Section title="Chọn lại ngày mang xe đến" icon={<CalendarOutlined />}>
        {visit && <p>Lịch đã lỡ: {formatVisit(visit.scheduledAt)}</p>}
        <Button type="primary" disabled={locked} onClick={() => open('visit')}>Chọn ngày mới</Button>
      </Section>}
      {handover && <CustomerHandover requestId={id} handover={handover} />}
      {contract && <CustomerContract contract={contract} status={status} />}
      {offer && <OfferPanel request={request} canDecide={can.decide} disabled={locked} onChoose={(value) => open(value)} />}
      {quote && offer && <details className={live.earlier}>
        <summary>Giá tham khảo lần 1: {formatRange(quote.range)}</summary>
        <QuotePanel quote={quote} />
      </details>}
      {quote && !offer && <QuotePanel quote={quote}>
        {can.accept && <div className={live.estimateActions}>
          <Button size="large" disabled={locked} onClick={() => open('withdraw')}>Từ chối giá</Button>
          <Button size="large" type="primary" disabled={locked} onClick={() => open('accept')}>Đồng ý và chọn ngày</Button>
        </div>}
      </QuotePanel>}
      <RequestFacts request={request} />
      <Section title="Các mốc đã qua" icon={<HistoryOutlined />}>
        <ol className={live.milestones}>
          {request.milestones.map((item) => <li key={`${item.at}-${item.action}`}><strong>{actionLabel(item.action)}</strong><Timestamp value={item.at} /></li>)}
        </ol>
      </Section>
      {can.askShowroom && <Alert showIcon type="info" title="Hợp đồng đã ký nên bạn không tự dừng hồ sơ được"
        description={<>Nếu cần thay đổi hoặc chấm dứt hợp đồng, vui lòng <Link to="/lien-he">liên hệ showroom</Link>.</>} />}
      {can.withdraw && !can.accept && <div className={styles.actions}><span /><Button danger disabled={locked} onClick={() => open('withdraw')}>Dừng hồ sơ</Button></div>}
      {dialog === 'accept' && <VisitPicker title="Chọn ngày mang xe đến" okText="Đồng ý giá và chốt ngày" busy={busy} error={dialogError}
        onCancel={() => setDialog(null)}
        onConfirm={(visitAt) => run(() => customerSellRequestApi.accept(id, { version, quoteVersion: quote.version, visitAt }), 'Đã chốt ngày mang xe đến.')} />}
      {dialog === 'visit' && <VisitPicker title={status === 'VISIT_MISSED' ? 'Chọn lại ngày mang xe đến' : 'Đổi ngày mang xe đến'} okText="Lưu ngày mới" busy={busy} error={dialogError}
        onCancel={() => setDialog(null)}
        onConfirm={(visitAt) => run(() => customerSellRequestApi.reschedule(id, { version, visitAt }), 'Đã đổi ngày mang xe đến.')} />}
      {choice && <DecisionModal choice={choice.value} priceVnd={offer.priceVnd} busy={busy} error={dialogError} onCancel={() => setDialog(null)}
        onConfirm={(reason) => run(() => customerSellRequestApi.decide(id, { version, offerVersion: offer.version, choice: choice.value, reason }), choice.done)} />}
      {dialog === 'withdraw' && <WithdrawModal status={status} busy={busy} error={dialogError} onCancel={() => setDialog(null)}
        onConfirm={(reason) => run(() => customerSellRequestApi.withdraw(id, { version, reason }), 'Đã dừng hồ sơ.')} />}
    </div>
  )
}

export default function SellRequestTracker({ requestId, onSelect, onStart }) {
  return requestId
    ? <RequestDetail key={requestId} id={requestId} onBack={() => onSelect(null)} />
    : <RequestList onSelect={onSelect} onStart={onStart} />
}
