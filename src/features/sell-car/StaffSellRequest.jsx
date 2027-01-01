import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Button, Skeleton } from 'antd'
import {
  CameraOutlined, CarOutlined, DollarOutlined, FileDoneOutlined, HistoryOutlined, PhoneOutlined, UserSwitchOutlined,
} from '@ant-design/icons'
import { ROLE_LABELS } from '../../constants/roles'
import { formatPrice } from '../../utils/format'
import { RatedList, VehicleAnswers } from './AssessmentAnswers'
import ContractPanel from './ContractPanel'
import { contractActions } from './contractRules'
import DecisionProof from './DecisionProof'
import DecisionRecorder from './DecisionRecorder'
import { isShowroomAnswer } from './decisionRules'
import DeliveryRequest from './DeliveryRequest'
import DetailLayout from './DetailLayout'
import HandoverPanel, { HANDOVER_SAVED } from './HandoverPanel'
import { handoverActions, staffErrorText } from './handoverRules'
import { DelayDialog, InspectionDeadline } from './InspectionDelay'
import InspectionEditor from './InspectionEditor'
import PurchaseReview from './PurchaseReview'
import ReviewEditor from './ReviewEditor'
import ScoreSummary, { ScoreList } from './ScoreSummary'
import { DueTag, Section, StatusTag, Timestamp } from './SellCarCommon'
import { decisionApi, staffSellRequestApi } from './sellRequestApi'
import { ReasonDialog, ReassignDialog } from './StaffDialogs'
import StaffPhotos from './StaffPhotos'
import {
  actionLabel, canReadSlips, formatRange, isAtShowroom, needsFreshCopy, quotePrice, sellRequestErrorText,
  staffActions, vehicleFacts, vehicleTitle,
} from './sellRequestRules'
import { useLoad } from './useLoad'
import VisitArrival from './VisitArrival'
import styles from './SellCar.module.css'
import form from './AssessmentForm.module.css'

/** Các câu này hiện ngay cạnh nút, để không cắt ngang người đang nhập. */
const QUIET_NOTICES = ['Đã lưu nháp thẩm định lần 2.', 'Đã lưu nháp hợp đồng.', HANDOVER_SAVED]
const [DRAFT_SAVED] = QUIET_NOTICES

/**
 * Hồ sơ cũ không có phần theo nhóm thì hiện danh sách câu trả lời như trước.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F11
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F86
 */
function CustomerSubmission({ request, photosShown }) {
  const { id, vehicle, assessment } = request
  return (
    <>
      <Section title={vehicleTitle(vehicle)} icon={<CarOutlined />} description={vehicleFacts(vehicle)}>
        {assessment.vehicle ? <VehicleAnswers items={assessment.vehicle} /> : <dl className={styles.costs}>
          {assessment.answers.map((answer) => (
            <div key={answer.id}><dt>{answer.label}</dt><dd>{Array.isArray(answer.value) ? answer.value.join(', ') : String(answer.value)}</dd></div>
          ))}
        </dl>}
      </Section>
      {assessment.criteria && <Section title="Khách tự đánh giá" icon={<FileDoneOutlined />}
        description="Đây là ý kiến của khách, chưa phải kết quả kiểm định.">
        <RatedList items={assessment.criteria} skipped="Khách không đánh giá" />
        {assessment.otherCriteria.length > 0 && <>
          <h3 className={form.groupTitle}>Tiêu chí khách tự thêm</h3>
          <RatedList items={assessment.otherCriteria} skipped="Khách không đánh giá" />
        </>}
      </Section>}
      {!photosShown && <Section title="Ảnh xe" icon={<CameraOutlined />}>
        <StaffPhotos requestId={id} evidence={assessment.evidence} notSent={assessment.photosNotSent} />
      </Section>}
    </>
  )
}

function Contact({ request }) {
  const { customerName, contactPhone, desiredPriceVnd, receivedAt } = request
  return (
    <Section title="Khách hàng" icon={<PhoneOutlined />}>
      <dl className={styles.costs}>
        <div><dt>Tên</dt><dd>{customerName || 'Chưa có tên'}</dd></div>
        <div><dt>Số điện thoại</dt><dd><a href={`tel:${contactPhone}`}>{contactPhone}</a></dd></div>
        <div><dt>Giá mong muốn</dt><dd>{desiredPriceVnd == null ? 'Chưa nhập' : formatPrice(desiredPriceVnd)}</dd></div>
        <div><dt>Gửi lúc</dt><dd><Timestamp value={receivedAt} /></dd></div>
      </dl>
    </Section>
  )
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F118 */
function Reappraisals({ requests }) {
  return (
    <Section title="Khách yêu cầu thẩm định lại" icon={<HistoryOutlined />}>
      <ol className={styles.history}>
        {requests.toReversed().map(({ number, reason, at, desiredPriceVnd }) => (
          <li key={number}><strong>Lần {number}</strong><span><Timestamp value={at} />, mong muốn {formatPrice(desiredPriceVnd)}</span><span className={styles.longText}>{reason}</span></li>
        ))}
      </ol>
    </Section>
  )
}

function Quotes({ quotes, folded }) {
  return (
    <Section title="Giá đã gửi khách" icon={<DollarOutlined />}>
      {quotes.toReversed().map((quote, index) => (
        <details className={styles.quote} key={quote.version} open={index === 0 && !folded}>
          <summary>Kết quả {quote.version}: {quotePrice(quote)}</summary>
          <p>{quote.quotedBy?.name || 'Nhân viên'} gửi lúc <Timestamp value={quote.quotedAt} /></p>
          <ScoreSummary items={quote.checklist} />
          <ScoreList items={quote.checklist} />
          {quote.note && <p className={styles.longText}>{quote.note}</p>}
        </details>
      ))}
    </Section>
  )
}

function History({ requestId, entries, showSlips }) {
  return (
    <Section title="Lịch sử xử lý" icon={<HistoryOutlined />}>
      <ol className={styles.history}>
        {entries.toReversed().map((entry) => (
          <li key={`${entry.at}-${entry.action}`}>
            <strong>{actionLabel(entry.action)}{isShowroomAnswer(entry.detail) && ', ký phiếu tại showroom'}</strong>
            <span>{[entry.actorName, ROLE_LABELS[entry.actorRole]].filter(Boolean).join(' · ')}{' · '}<Timestamp value={entry.at} /></span>
            {['REASSIGN', 'REASSIGN_CONTRACT', 'REASSIGN_HANDOVER'].includes(entry.action) && entry.detail && <span>{entry.detail.previousAssignee || 'Chưa có'} → {entry.detail.assignee || 'Chưa có tên'}</span>}
            {entry.reason && <span className={styles.longText}>Lý do: {entry.reason}</span>}
            {showSlips && entry.action === 'CANCEL_DECISION' && <DecisionProof requestId={requestId} slipIds={entry.detail?.slipIds ?? []} read={decisionApi.readSlip} />}
          </li>
        ))}
      </ol>
    </Section>
  )
}

/**
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F12
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F17
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F33
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F58
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F124
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F133
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F136
 */
export default function StaffSellRequest({ requestId, user }) {
  const load = useCallback((options) => staffSellRequestApi.get(requestId, options), [requestId])
  const { loading, data: request, error, reload, setData } = useLoad(load)
  const [busy, setBusy] = useState('')
  const [dialog, setDialog] = useState(null)
  const [failure, setFailure] = useState(null)
  const [conflict, setConflict] = useState(false)
  const [notice, setNotice] = useState('')
  const [editorKey, setEditorKey] = useState(0)
  const [revising, setRevising] = useState(false)
  const messages = useRef(null)
  useEffect(() => {
    if (failure || conflict || (notice && !QUIET_NOTICES.includes(notice))) messages.current?.scrollIntoView({ block: 'center' })
  }, [failure, conflict, notice])

  if (!request) return loading ? <Section title="Đang mở hồ sơ"><Skeleton active /></Section>
    : <Alert showIcon type="error" title={sellRequestErrorText(error)} action={<Button size="small" onClick={reload}>Thử lại</Button>} />

  async function run(name, action, done) {
    setBusy(name)
    setFailure(null)
    setNotice('')
    try {
      setData(await action())
      setDialog(null)
      setNotice(done)
      if (!name.startsWith('reassign')) setEditorKey((current) => current + 1)
      if (name === 'offer') setRevising(false)
    } catch (reason) {
      if (needsFreshCopy(reason)) {
        setDialog(null)
        setConflict(true)
      } else setFailure(reason)
    } finally {
      setBusy('')
    }
  }

  function refresh() {
    setConflict(false)
    setFailure(null)
    setNotice('Đã tải bản mới nhất. Nội dung bạn đang nhập vẫn được giữ, hãy xem lại trước khi lưu.')
    reload()
  }

  function open(name) {
    setFailure(null)
    setDialog(name)
  }

  const { version, status, assignee, visit, quotes } = request
  const can = staffActions(request, user)
  const locked = Boolean(busy) || loading || conflict
  const showSlips = canReadSlips(request, user)
  const revisingNow = can.revise && revising
  const canContract = contractActions(request, user)
  const canHandover = handoverActions(request, user)
  const failureText = failure && staffErrorText(failure)
  // Nhân viên giao nhận nhận hồ sơ rút gọn: không có phiếu thẩm định, giá, hợp đồng và lịch sử.
  const brief = !request.assessment
  return (
    <div className={styles.stack}>
      <div className={styles.requestBar}>
        <div className={styles.detailSubtitle}>
          <strong>{request.code}</strong><StatusTag status={status} staff atShowroom={isAtShowroom(request)} />
          <DueTag request={request} />
          {!brief && <p>Phụ trách: {assignee ? assignee.name || 'Chưa có tên' : 'chưa có người nhận'}</p>}
        </div>
        <div className={styles.endActions}>
          {can.reassign && <Button icon={<UserSwitchOutlined />} disabled={locked} onClick={() => open('reassign')}>Giao lại</Button>}
          {can.claim && <Button type="primary" icon={<FileDoneOutlined />} loading={busy === 'claim'} disabled={locked && busy !== 'claim'}
            onClick={() => run('claim', () => staffSellRequestApi.claim(requestId, { version }), 'Bạn đã nhận hồ sơ này.')}>Nhận hồ sơ</Button>}
        </div>
      </div>
      <div ref={messages} aria-live="polite" className={styles.messages}>
        {conflict && <Alert showIcon type="warning" title="Hồ sơ vừa được thay đổi ở nơi khác, thao tác của bạn chưa được lưu."
          action={<Button size="small" onClick={refresh}>Tải lại</Button>} />}
        {error && <Alert showIcon type="error" title={sellRequestErrorText(error)} action={<Button size="small" onClick={reload}>Thử lại</Button>} />}
        {failure && !dialog && <Alert showIcon type="error" title={failureText} />}
        {notice && !error && <Alert showIcon type="success" title={notice} />}
      </div>
      {request.closedReason && <Alert showIcon type="info" title={`Lý do kết thúc: ${request.closedReason}`} />}
      {visit && ['VISIT_SCHEDULED', 'VISIT_MISSED'].includes(status) && <VisitArrival visit={visit} canRecord={can.recordVisit} busy={busy} disabled={locked}
        onRecord={(name) => run(name, () => staffSellRequestApi.recordArrival(requestId, { version, arrived: name === 'arrived' }),
          name === 'arrived' ? 'Đã ghi khách đến. Bắt đầu thẩm định lần 2.' : 'Đã ghi khách không đến.')} />}
      {can.inspect && <InspectionDeadline request={request} disabled={locked} onDelay={() => open('delay')} />}
      {can.recordDecision && !revisingNow && <DecisionRecorder key={request.offers.at(-1).version} request={request} busy={busy} disabled={locked}
        onSaved={setData} onConflict={() => setConflict(true)} onFailure={setFailure}
        onRecord={(command) => run('recordDecision', () => decisionApi.record(requestId, command), 'Đã ghi câu trả lời và báo khách.')} />}
      {(can.inspect || revisingNow) && <InspectionEditor key={status === 'INSPECTING' ? 'inspect' : 'revise'} request={request}
        revising={!can.inspect} busy={busy} disabled={locked} onCancel={() => setRevising(false)} onPhotoSaved={setData}
        onConflict={() => setConflict(true)} onReturn={() => open('returnCar')}
        onSave={(command) => run('inspection', () => staffSellRequestApi.saveInspection(requestId, command), DRAFT_SAVED)}
        onOffer={(command) => run('offer', () => staffSellRequestApi.offer(requestId, command), 'Đã gửi giá mua cho khách.')} />}
      {can.quote && <ReviewEditor key={editorKey} request={request} can={can} busy={busy} disabled={locked}
        onSave={(command) => run('save', () => staffSellRequestApi.saveReview(requestId, command), 'Đã lưu nháp.')}
        onQuote={(command) => run('quote', () => staffSellRequestApi.quote(requestId, command), 'Đã gửi kết quả cho khách.')}
        onReject={() => open('reject')} />}
      <DetailLayout side={!brief && <>
        <Contact request={request} />
        {request.reappraisal?.requests.length > 0 && !can.review && <Reappraisals requests={request.reappraisal.requests} />}
        {!can.quote && <Section title="Giá gợi ý của hệ thống" icon={<DollarOutlined />}>
          <p>{request.suggestion ? <strong>{formatRange(request.suggestion.range)}</strong> : 'Không có giá gợi ý cho hồ sơ này.'}</p>
          {request.draft?.checklist.length > 0 && <ScoreList items={request.draft.checklist} />}
        </Section>}
        {quotes.length > 0 && <Quotes quotes={quotes} folded={can.quote} />}
        <History requestId={requestId} entries={request.history} showSlips={showSlips} />
      </>}>
        {request.inspection && !can.inspect && !revisingNow && <PurchaseReview request={request} can={can} userId={String(user?._id ?? user?.id ?? '')} showSlips={showSlips} busy={busy} disabled={locked}
          onRevise={() => { setNotice(''); setRevising(true) }} onReturn={() => open('returnCar')} onReject={() => open('rejectPurchase')}
          onCancelDecision={() => open('cancelDecision')}
          onSend={() => run('sendPurchase', () => staffSellRequestApi.sendPurchase(requestId, { version }), 'Đã gửi Manager duyệt mua.')}
          onApprove={() => run('approve', () => staffSellRequestApi.approvePurchase(requestId, { version }), 'Đã duyệt mua xe.')} />}
        {brief && <DeliveryRequest request={request} />}
        {canHandover.show && <HandoverPanel request={request} can={canHandover} busy={busy} disabled={locked} run={run} onOpen={open} onSaved={setData}
          onConflict={() => setConflict(true)} onFailure={setFailure} />}
        {!brief && canContract.show && <ContractPanel request={request} can={canContract} busy={busy} disabled={locked} run={run} onOpen={open} onSaved={setData}
          onConflict={() => setConflict(true)} onFailure={setFailure} />}
        {!brief && <CustomerSubmission request={request} photosShown={can.review && request.assessment.photoReview?.length > 0} />}
      </DetailLayout>
      {dialog === 'delay' && <DelayDialog busy={busy === 'delay'} error={failureText} onCancel={() => setDialog(null)}
        onConfirm={(command) => run('delay', () => staffSellRequestApi.delayInspection(requestId, { version, ...command }), 'Đã hẹn ngày có kết quả và báo khách.')} />}
      <ReasonDialog key={dialog} name={dialog} request={request} busy={busy === dialog} error={failureText} onCancel={() => setDialog(null)}
        onConfirm={(reason, { call, done }) => run(dialog, () => call(requestId, { version, reason }), done)} />
      <ReassignDialog key={`${dialog}-to`} name={dialog} request={request} busy={busy === dialog} error={failureText} onCancel={() => setDialog(null)}
        onConfirm={(assigneeId, { call, done }) => run(dialog, () => call(requestId, { version, assigneeId }), done)} />
    </div>
  )
}
