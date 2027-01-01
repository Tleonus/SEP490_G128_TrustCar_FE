import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Button, Empty, Input, Modal, Pagination, Skeleton } from 'antd'
import { ArrowLeftOutlined, CalendarOutlined, EditOutlined, CarOutlined, FileDoneOutlined, HistoryOutlined, LockOutlined } from '@ant-design/icons'
import { Link } from 'react-router-dom'
import { formatPrice } from '../../utils/format'
import AppraisalRules from './AppraisalRules'
import ContactPanel from './ContactPanel'
import CustomerContract from './CustomerContract'
import CustomerHandover from './CustomerHandover'
import DetailLayout from './DetailLayout'
import { CustomerDelay } from './InspectionDelay'
import OfferPanel, { DecisionModal } from './OfferPanel'
import { OFFER_CHOICES } from './inspectionRules'
import PriceComparison from './PriceComparison'
import ReappraisalDialog from './ReappraisalDialog'
import ScoreSummary, { ScoreList } from './ScoreSummary'
import { Field, Section, StatusTag, Timestamp } from './SellCarCommon'
import { customerSellRequestApi } from './sellRequestApi'
import {
  actionLabel, canEditRequest, customerActions, customerNextStep, isReappraising, MAX_TEXT_LENGTH,
  needsFreshCopy, offerExpired, priceChanged, QUOTE_NOTICE, quotePrice, reappraisalsLeft, sellRequestErrorText, vehicleFacts, vehicleTitle,
} from './sellRequestRules'
import { useLoad } from './useLoad'
import VisitPicker from './VisitPicker'
import { formatVisit } from './visitTime'
import styles from './SellCar.module.css'
import live from './LiveSellCar.module.css'

function LoadError({ error, onRetry }) {
  return <Alert showIcon type="error" title={sellRequestErrorText(error)} action={<Button size="small" onClick={onRetry}>Thử lại</Button>} />
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F128 */
function RequestList({ onSelect, onStart, onEdit }) {
  const [page, setPage] = useState(1)
  const load = useCallback((options) => customerSellRequestApi.list({ page, ...options }), [page])
  const { loading, data, error, reload } = useLoad(load)
  return (
    <Section title="Hồ sơ bán xe đã gửi" icon={<FileDoneOutlined />}>
      {loading && !data && <Skeleton active />}
      {error && <LoadError error={error} onRetry={reload} />}
      {data?.items.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Bạn chưa gửi hồ sơ nào">
        <Button type="primary" onClick={onStart}>Gửi hồ sơ mới</Button>
      </Empty>}
      {data?.items.length > 0 && <ul className={live.historyList}>
        {data.items.map((item) => (
          <li className={live.historyRow} key={item.id}>
            <div>
              <strong>{vehicleTitle(item.vehicle)}</strong>
              <span>{item.code} · Gửi <Timestamp value={item.receivedAt} /></span>
              <span><StatusTag status={item.status} /></span>
            </div>
            <div className={live.rowActions}>
              {canEditRequest(item) && <Button icon={<EditOutlined />} onClick={() => onEdit(item.id)} aria-label={`Sửa hồ sơ ${item.code}`}>Sửa hồ sơ</Button>}
              <Button onClick={() => onSelect(item.id)} aria-label={`Xem hồ sơ ${item.code}`}>Xem hồ sơ</Button>
            </div>
          </li>
        ))}
      </ul>}
      {data?.meta?.totalPages > 1 && <Pagination current={page} total={data.meta.total} pageSize={data.meta.limit}
        showSizeChanger={false} onChange={setPage} disabled={loading} />}
    </Section>
  )
}

/**
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F05
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F111
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F113
 */
function QuotePanel({ quote, desiredPriceVnd, title = 'Kết quả thẩm định lần 1', children }) {
  return (
    <section className={live.estimate} aria-labelledby="sell-request-quote-title">
      <div className={live.estimateHeading}>
        <h2 id="sell-request-quote-title">{title}</h2>
        <p>{QUOTE_NOTICE}. Gửi lúc <Timestamp value={quote.quotedAt} />{quote.version > 1 && `, cập nhật lần ${quote.version - 1}`}.</p>
      </div>
      <div className={live.estimateBody}>
        <PriceComparison desiredPriceVnd={desiredPriceVnd} quote={quote} />
        <ScoreSummary items={quote.checklist} />
        {children}
        {quote.note && <div><h3 className={live.panelTitle}>Ghi chú của showroom</h3><p className={live.note}>{quote.note}</p></div>}
        <div>
          <h3 className={live.panelTitle}>Kết quả từng bộ phận</h3>
          <ScoreList items={quote.checklist} />
        </div>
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

/**
 * Còn lượt thì có nút; hết lượt thì nói rõ và chỉ cách liên hệ.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F117
 */
function Reappraisal({ request, can, locked, onOpen }) {
  const left = reappraisalsLeft(request.reappraisal)
  if (can.reappraise) return <Button size="large" disabled={locked} onClick={onOpen}>Yêu cầu thẩm định lại (còn {left} lượt)</Button>
  return <p className={live.limit}>Hồ sơ này đã dùng hết {request.reappraisal?.max} lượt thẩm định lại. Nếu cần trao đổi thêm, hãy <Link to="/lien-he">liên hệ showroom</Link>.</p>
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
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F115
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F118
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F119
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F123
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F128
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F130
 */
function RequestDetail({ id, onBack, onEdit }) {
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
      if (needsFreshCopy(failure) || offerExpired(failure)) {
        setDialog(null)
        setNotice({ type: 'warning', text: priceChanged(failure) || offerExpired(failure)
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

  const { version, status, quote, visit, offer, contract, handover, desiredPriceVnd, reviewDueAt, inspectionDueAt, inspectionDelay } = request
  const waitingReview = ['SUBMITTED', 'IN_REVIEW'].includes(status)
  const again = isReappraising(request)
  const can = customerActions(request, openedAt)
  const locked = loading || busy
  const choice = offer && OFFER_CHOICES.find(({ value }) => value === dialog)
  const due = waitingReview && reviewDueAt && `Chậm nhất ${formatVisit(reviewDueAt)}.`
  const checking = status === 'INSPECTING' && !inspectionDelay && inspectionDueAt && `Dự kiến có kết quả và giá trước ${formatVisit(inspectionDueAt)}.`
  const closed = ['REJECTED', 'RETURNED'].includes(status) && request.closedReason && `Lý do: ${request.closedReason}`
  const nextDetail = due || checking || closed || undefined
  const side = <>
    <RequestFacts request={request} />
    <Section title="Các mốc đã qua" icon={<HistoryOutlined />}>
      <ol className={live.milestones}>
        {request.milestones.toReversed().map((item) => <li key={`${item.at}-${item.action}`}><strong>{actionLabel(item.action)}</strong><Timestamp value={item.at} /></li>)}
      </ol>
    </Section>
    <ContactPanel />
  </>
  return (
    <div className={styles.stack}>
      <div ref={heading} className={live.requestHeading}>{back}<StatusTag status={status} /></div>
      {error && <LoadError error={error} onRetry={reload} />}
      {notice && <Alert showIcon type={notice.type} title={notice.text} />}
      <Alert showIcon type="info" title={customerNextStep(status, { atShowroom: Boolean(handover), again, expired: Boolean(offer?.expired) })} description={nextDetail} />
      <DetailLayout side={side}>
        {can.edit && <Section title="Cần sửa thông tin hoặc ảnh?" icon={<EditOutlined />}
          description="Bạn sửa được cho tới khi showroom tiếp nhận. Hồ sơ giữ nguyên cho đến khi bạn gửi bản sửa.">
          <Button type="primary" icon={<EditOutlined />} disabled={locked} onClick={() => onEdit(id)}>Sửa hồ sơ</Button>
        </Section>}
        {status === 'IN_REVIEW' && !again && <Section title="Hồ sơ đã khóa sửa" icon={<LockOutlined />}
          description={<>Showroom đã tiếp nhận và đang thẩm định theo nội dung bạn gửi. Nếu có thông tin sai, hãy <Link to="/lien-he">liên hệ showroom</Link>.</>} />}
        {visit && status === 'VISIT_SCHEDULED' && <Section title="Lịch mang xe đến" icon={<CalendarOutlined />}>
          <p className={live.visitTime}>{formatVisit(visit.scheduledAt)}</p>
          {can.reschedule && <Button disabled={locked} onClick={() => open('visit')}>Đổi ngày</Button>}
        </Section>}
        {status === 'VISIT_MISSED' && <Section title="Chọn lại ngày mang xe đến" icon={<CalendarOutlined />}>
          {visit && <p>Lịch đã lỡ: {formatVisit(visit.scheduledAt)}</p>}
          <Button type="primary" disabled={locked} onClick={() => open('visit')}>Chọn ngày mới</Button>
        </Section>}
        {status === 'INSPECTING' && inspectionDelay && <CustomerDelay dueAt={inspectionDueAt} delay={inspectionDelay} />}
        {handover && <CustomerHandover requestId={id} handover={handover} />}
        {contract && <CustomerContract contract={contract} status={status} />}
        {offer && <OfferPanel request={request} canDecide={can.decide} disabled={locked} onChoose={(value) => open(value)} />}
        {quote && offer && <details className={live.earlier}>
          <summary>Giá tham khảo lần 1: {quotePrice(quote)}</summary>
          <QuotePanel quote={quote} desiredPriceVnd={desiredPriceVnd} />
        </details>}
        {quote && !offer && <QuotePanel quote={quote} desiredPriceVnd={desiredPriceVnd} title={again ? 'Kết quả trước' : undefined}>
          {can.accept && <div className={live.estimateActions}>
            <Reappraisal request={request} can={can} locked={locked} onOpen={() => open('reappraise')} />
            <Button size="large" disabled={locked} onClick={() => open('withdraw')}>Từ chối giá</Button>
            <Button size="large" type="primary" disabled={locked} onClick={() => open('accept')}>Đồng ý và chọn ngày</Button>
          </div>}
        </QuotePanel>}
        {waitingReview && <AppraisalRules dueAt={reviewDueAt} />}
        {can.askShowroom && <Alert showIcon type="info" title="Hợp đồng đã ký nên bạn không tự dừng hồ sơ được"
          description={<>Nếu cần thay đổi hoặc chấm dứt hợp đồng, vui lòng <Link to="/lien-he">liên hệ showroom</Link>.</>} />}
        {can.withdraw && !can.accept && <div className={styles.actions}><span /><Button danger disabled={locked} onClick={() => open('withdraw')}>Dừng hồ sơ</Button></div>}
      </DetailLayout>
      {dialog === 'reappraise' && <ReappraisalDialog request={request} busy={busy} error={dialogError} onCancel={() => setDialog(null)}
        onConfirm={(command) => run(() => customerSellRequestApi.reappraise(id, { ...command, version, quoteVersion: quote.version }), 'Đã gửi yêu cầu thẩm định lại.')} />}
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

export default function SellRequestTracker({ requestId, onSelect, onStart, onEdit }) {
  return requestId
    ? <RequestDetail key={requestId} id={requestId} onBack={() => onSelect(null)} onEdit={onEdit} />
    : <RequestList onSelect={onSelect} onStart={onStart} onEdit={onEdit} />
}
