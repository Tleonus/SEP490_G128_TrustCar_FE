import { useCallback, useState } from 'react'
import { Alert, Button, Image, Input, Modal, Select, Skeleton, Tag } from 'antd'
import {
  CalendarOutlined, CameraOutlined, CarOutlined, DollarOutlined, FileDoneOutlined, HistoryOutlined, PhoneOutlined, UserSwitchOutlined,
} from '@ant-design/icons'
import { ROLE_LABELS } from '../../constants/roles'
import { formatPrice } from '../../utils/format'
import { fetchStaffUsers } from '../user-management/api/userManagementApi'
import ReviewEditor from './ReviewEditor'
import { Field, Photo, Section, StatusTag, Timestamp } from './SellCarCommon'
import { staffSellRequestApi } from './sellRequestApi'
import {
  actionLabel, checklistResultLabel, formatRange, HANDLER_ROLES, MAX_TEXT_LENGTH, needsFreshCopy, sellRequestErrorText,
  staffActions, vehicleFacts, vehicleTitle,
} from './sellRequestRules'
import { useLoad } from './useLoad'
import { formatVisit } from './visitTime'
import styles from './SellCar.module.css'

const loadHandlers = ({ signal }) => fetchStaffUsers({ roles: HANDLER_ROLES.join(','), isActive: true, limit: 100 }, signal)

function EvidencePhoto({ requestId, item }) {
  const load = useCallback((options) => staffSellRequestApi.readEvidence(requestId, item.id, options), [requestId, item.id])
  const { data, error, reload } = useLoad(load)
  return (
    <figure className={styles.galleryItem}>
      {error ? <Button size="small" onClick={reload}>Tải lại ảnh</Button> : <Photo photo={data && { file: data }} label={item.label} />}
      <figcaption>{item.label}</figcaption>
    </figure>
  )
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F11 */
function CustomerSubmission({ request }) {
  const { id, vehicle, customerName, contactPhone, desiredPriceVnd, receivedAt, assessment } = request
  return (
    <>
      <Section title={vehicleTitle(vehicle)} icon={<CarOutlined />} description={vehicleFacts(vehicle)}>
        <dl className={styles.costs}>
          {assessment.answers.map((answer) => (
            <div key={answer.id}><dt>{answer.label}</dt><dd>{Array.isArray(answer.value) ? answer.value.join(', ') : String(answer.value)}</dd></div>
          ))}
        </dl>
      </Section>
      <Section title="Ảnh xe" icon={<CameraOutlined />}>
        {assessment.evidence.length ? <Image.PreviewGroup><div className={styles.galleryGrid}>
          {assessment.evidence.map((item) => <EvidencePhoto key={item.id} requestId={id} item={item} />)}
        </div></Image.PreviewGroup> : <p>Khách hàng chưa tải ảnh.</p>}
      </Section>
      <Section title="Thông tin liên hệ" icon={<PhoneOutlined />}>
        <dl className={styles.definitionGrid}>
          <div><dt>Khách hàng</dt><dd>{customerName || 'Chưa có tên'}</dd></div>
          <div><dt>Số điện thoại</dt><dd><a href={`tel:${contactPhone}`}>{contactPhone}</a></dd></div>
          <div><dt>Giá mong muốn</dt><dd>{desiredPriceVnd == null ? 'Chưa nhập' : formatPrice(desiredPriceVnd)}</dd></div>
          <div><dt>Gửi lúc</dt><dd><Timestamp value={receivedAt} /></dd></div>
        </dl>
      </Section>
    </>
  )
}

function Quotes({ quotes }) {
  return (
    <Section title="Giá đã gửi khách" icon={<DollarOutlined />}>
      {quotes.toReversed().map((quote, index) => (
        <details className={styles.quote} key={quote.version} open={index === 0}>
          <summary>Lần {quote.version}: {formatRange(quote.range)}</summary>
          <p>{quote.quotedBy?.name || 'Nhân viên'} gửi lúc <Timestamp value={quote.quotedAt} /></p>
          <dl className={styles.costs}>
            {quote.checklist.map((item) => <div key={item.id}><dt>{item.label}</dt><dd>{checklistResultLabel(item.result)}</dd></div>)}
          </dl>
          {quote.note && <p className={styles.longText}>{quote.note}</p>}
        </details>
      ))}
    </Section>
  )
}

function History({ entries }) {
  return (
    <Section title="Lịch sử xử lý" icon={<HistoryOutlined />}>
      <ol className={styles.history}>
        {entries.toReversed().map((entry) => (
          <li key={`${entry.at}-${entry.action}`}>
            <strong>{actionLabel(entry.action)}</strong>
            <span>{[entry.actorName, ROLE_LABELS[entry.actorRole]].filter(Boolean).join(' · ')}{' · '}<Timestamp value={entry.at} /></span>
            {entry.action === 'REASSIGN' && <span>{entry.detail?.previousAssignee || 'Chưa có tên'} → {entry.detail?.assignee || 'Chưa có tên'}</span>}
            {entry.reason && <span className={styles.longText}>Lý do: {entry.reason}</span>}
          </li>
        ))}
      </ol>
    </Section>
  )
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F16 */
function RejectModal({ busy, error, onCancel, onConfirm }) {
  const [reason, setReason] = useState('')
  const [missing, setMissing] = useState(false)
  return (
    <Modal open title="Từ chối hồ sơ?" okText="Từ chối hồ sơ" cancelText="Đóng" confirmLoading={busy}
      okButtonProps={{ danger: true }} cancelButtonProps={{ disabled: busy }} onCancel={onCancel}
      onOk={() => (reason.trim() ? onConfirm(reason.trim()) : setMissing(true))}>
      <div className={styles.stack}>
        <p>Khách sẽ thấy lý do này. Hồ sơ đã từ chối không mở lại được.</p>
        <Field id="reject-reason" label="Lý do từ chối" required error={missing ? 'Nhập lý do từ chối.' : ''}>
          <Input.TextArea id="reject-reason" rows={3} maxLength={MAX_TEXT_LENGTH} value={reason} disabled={busy}
            aria-invalid={missing} status={missing ? 'error' : undefined}
            onChange={(event) => { setReason(event.target.value); setMissing(false) }} />
        </Field>
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  )
}

function ReassignModal({ assignee, busy, error, onCancel, onConfirm }) {
  const { loading, data, error: loadError, reload } = useLoad(loadHandlers)
  const [assigneeId, setAssigneeId] = useState(null)
  const options = (data?.items ?? []).filter(({ _id }) => _id !== assignee?.id).map(({ _id, fullName }) => ({ value: _id, label: fullName }))
  return (
    <Modal open title="Giao lại hồ sơ" okText="Giao hồ sơ" cancelText="Đóng" confirmLoading={busy} onCancel={onCancel}
      okButtonProps={{ disabled: !assigneeId }} cancelButtonProps={{ disabled: busy }} onOk={() => onConfirm(assigneeId)}>
      <div className={styles.stack}>
        <Field id="reassign-to" label="Người phụ trách mới" required>
          <Select id="reassign-to" size="large" className={styles.fullWidth} showSearch={{ optionFilterProp: 'label' }} loading={loading} disabled={busy}
            placeholder="Chọn nhân viên" options={options} value={assigneeId} onChange={setAssigneeId} />
        </Field>
        {loadError && <Alert showIcon type="error" title="Chưa tải được danh sách nhân viên" action={<Button size="small" onClick={reload}>Thử lại</Button>} />}
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  )
}

/**
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F12
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F17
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
      if (name !== 'reassign') setEditorKey((current) => current + 1)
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
  const failureText = failure && sellRequestErrorText(failure)
  return (
    <div className={styles.stack}>
      <div className={styles.requestBar}>
        <div className={styles.detailSubtitle}>
          <strong>{request.code}</strong><StatusTag status={status} />
          <p>Phụ trách: {assignee ? assignee.name || 'Chưa có tên' : 'chưa có người nhận'}</p>
        </div>
        <div className={styles.endActions}>
          {can.reassign && <Button icon={<UserSwitchOutlined />} disabled={locked} onClick={() => open('reassign')}>Giao lại</Button>}
          {can.claim && <Button type="primary" icon={<FileDoneOutlined />} loading={busy === 'claim'} disabled={locked && busy !== 'claim'}
            onClick={() => run('claim', () => staffSellRequestApi.claim(requestId, { version }), 'Bạn đã nhận hồ sơ này.')}>Nhận hồ sơ</Button>}
        </div>
      </div>
      <div aria-live="polite" className={styles.messages}>
        {conflict && <Alert showIcon type="warning" title="Hồ sơ vừa được thay đổi ở nơi khác, thao tác của bạn chưa được lưu."
          action={<Button size="small" onClick={refresh}>Tải lại</Button>} />}
        {error && <Alert showIcon type="error" title={sellRequestErrorText(error)} action={<Button size="small" onClick={reload}>Thử lại</Button>} />}
        {failure && !dialog && <Alert showIcon type="error" title={failureText} />}
        {notice && !error && <Alert showIcon type="success" title={notice} />}
      </div>
      {request.closedReason && <Alert showIcon type="info" title={`Lý do kết thúc: ${request.closedReason}`} />}
      <div className={styles.adminDetail}>
        <div className={styles.stack}><CustomerSubmission request={request} /></div>
        <div className={styles.stack}>
          {visit && <Section title="Lịch mang xe đến" icon={<CalendarOutlined />}><p><strong>{formatVisit(visit.scheduledAt)}</strong></p></Section>}
          {can.quote && <ReviewEditor key={editorKey} request={request} can={can} busy={busy} disabled={locked}
            onSave={(command) => run('save', () => staffSellRequestApi.saveReview(requestId, command), 'Đã lưu nháp.')}
            onQuote={(command) => run('quote', () => staffSellRequestApi.quote(requestId, command), 'Đã gửi kết quả cho khách.')}
            onReject={() => open('reject')} />}
          {!can.quote && <Section title="Giá gợi ý của hệ thống" icon={<DollarOutlined />}>
            <p>{request.suggestion ? <strong>{formatRange(request.suggestion.range)}</strong> : 'Không có giá gợi ý cho hồ sơ này.'}</p>
            {request.draft?.checklist.length > 0 && <dl className={styles.costs}>
              {request.draft.checklist.map((item) => <div key={item.id}><dt>{item.label}</dt><dd><Tag>{checklistResultLabel(item.result)}</Tag></dd></div>)}
            </dl>}
          </Section>}
          {quotes.length > 0 && <Quotes quotes={quotes} />}
          <History entries={request.history} />
        </div>
      </div>
      {dialog === 'reject' && <RejectModal busy={busy === 'reject'} error={failureText} onCancel={() => setDialog(null)}
        onConfirm={(reason) => run('reject', () => staffSellRequestApi.reject(requestId, { version, reason }), 'Đã từ chối hồ sơ.')} />}
      {dialog === 'reassign' && <ReassignModal assignee={assignee} busy={busy === 'reassign'} error={failureText} onCancel={() => setDialog(null)}
        onConfirm={(assigneeId) => run('reassign', () => staffSellRequestApi.reassign(requestId, { version, assigneeId }), 'Đã giao lại hồ sơ.')} />}
    </div>
  )
}
