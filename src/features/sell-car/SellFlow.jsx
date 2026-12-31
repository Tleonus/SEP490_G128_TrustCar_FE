import { useCallback, useRef, useState } from 'react'
import { HistoryOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { Alert, Button, Modal, Skeleton } from 'antd'
import AssessmentHistory from './AssessmentHistory'
import { isBlank } from './assessmentRules'
import { liveValuationApi } from './liveValuationApi'
import { Section } from './SellCarCommon'
import { customerSellRequestApi } from './sellRequestApi'
import { errorCode, estimateAnswers, sellRequestErrorText, submissionFor } from './sellRequestRules'
import SellWizard from './SellWizard'
import { useSellDraft } from './useSellDraft'
import live from './LiveSellCar.module.css'
import styles from './SellCar.module.css'

const newId = () => globalThis.crypto?.randomUUID?.() || `ref-${Date.now()}-${Math.random().toString(16).slice(2)}`

function useContact(start) {
  const [values, setValues] = useState(start)
  return { values, change: useCallback((changes) => setValues((current) => ({ ...current, ...changes })), []) }
}

/**
 * Giá hệ thống chỉ để gợi ý cho nhân viên, nên thiếu dữ liệu hoặc lỗi thì vẫn gửi hồ sơ.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F02
 */
async function prepareSuggestion(assessmentId, attempts) {
  try {
    const form = await liveValuationApi.getValuationForm(assessmentId)
    const answers = estimateAnswers(form)
    if (!answers) return
    attempts.current = submissionFor(attempts.current, { assessmentId, answers }, newId)
    await liveValuationApi.estimate(assessmentId, attempts.current.requestRef, answers, form.priceType)
  } catch { /* Nhân viên thấy "không có giá gợi ý". */ }
}

function Loading({ title }) {
  return <Section title={title}><Skeleton active /></Section>
}

/**
 * Phiếu mới, hoặc phiếu đang làm dở của khách.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F03
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F108
 */
export function NewRequest({ owner, phone, onSent, onTrack }) {
  const draft = useSellDraft({ owner })
  const contact = useContact({ desiredPriceVnd: null, contactPhone: phone || '' })
  const [historyOpen, setHistoryOpen] = useState(false)
  const [pending, setPending] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const estimates = useRef(null)
  const submission = useRef(null)
  const { load, submitted, assessmentId, form } = draft
  const started = Boolean(submitted || assessmentId || Object.values(form.answers).some((value) => !isBlank(value)))

  async function switchTo(id) {
    setPending(null)
    setHistoryOpen(false)
    setBusy(true)
    setError('')
    try {
      await draft.open(id)
      contact.change({ desiredPriceVnd: null })
    } catch {
      setError('Chưa mở được phiếu. Kiểm tra mạng rồi thử lại.')
    } finally {
      setBusy(false)
    }
  }

  function request(id) {
    setHistoryOpen(false)
    if (id && id === assessmentId) return
    if (started && !submitted) setPending({ id })
    else void switchTo(id)
  }

  async function send(command) {
    await prepareSuggestion(command.assessmentId, estimates)
    submission.current = submissionFor(submission.current, command, newId)
    try {
      const sent = await customerSellRequestApi.submit({ ...command, requestRef: submission.current.requestRef })
      draft.forget()
      return sent
    } catch (failure) {
      if (errorCode(failure) === 'SELL_REQUEST_REFERENCE_CONFLICT') submission.current = null
      throw failure
    }
  }

  if (load.status === 'loading') return <Loading title="Đang mở phiếu bán xe" />
  if (load.status === 'error') return <Alert showIcon type="error" title="Chưa thể mở phiếu bán xe" description={sellRequestErrorText(load.failure)}
    action={<Button icon={<ReloadOutlined />} onClick={draft.reload}>Thử lại</Button>} />
  return (
    <>
      <div className={live.historyToolbar}>
        <Button icon={<HistoryOutlined />} onClick={() => setHistoryOpen(true)} disabled={busy}>Phiếu đã nộp</Button>
        {started && <Button icon={<PlusOutlined />} onClick={() => request('')} disabled={busy}>Làm phiếu mới</Button>}
      </div>
      {historyOpen && <AssessmentHistory onClose={() => setHistoryOpen(false)} onPick={request} onNew={() => request('')} onOpenRequest={onSent} />}
      <Modal title="Bạn đang có phiếu chưa nộp" open={Boolean(pending)} okText="Bỏ phiếu này" cancelText="Ở lại"
        onCancel={() => setPending(null)} onOk={() => switchTo(pending.id)}>
        <p>Phiếu đang làm sẽ không mở lại được nếu bạn chuyển. Chọn Ở lại để làm tiếp.</p>
      </Modal>
      {error && <Alert className={styles.notice} showIcon type="error" title={error} />}
      <SellWizard key={draft.key} draft={draft} contact={contact} send={send} sendLabel="Gửi hồ sơ" onBusyChange={setBusy}
        onSent={({ id }) => onSent(id)} onTrack={onTrack} onRestart={() => request('')} />
    </>
  )
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F116 */
function Claimed({ onLeave }) {
  return <Alert showIcon type="warning" title="Showroom đã tiếp nhận hồ sơ nên không sửa được nữa"
    description="Bản sửa này chưa được gửi. Showroom đang thẩm định theo nội dung bạn gửi trước đó. Nếu có thông tin sai, hãy liên hệ showroom."
    action={<Button type="primary" onClick={onLeave}>Xem hồ sơ</Button>} />
}

function RevisionForm({ draft, onLeave, onClaimed }) {
  const { request } = draft
  const contact = useContact({ desiredPriceVnd: request.desiredPriceVnd, contactPhone: request.contactPhone })
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')
  const estimates = useRef(null)

  async function send(command) {
    await prepareSuggestion(command.assessmentId, estimates)
    return customerSellRequestApi.edit(request.id, { ...command, version: request.version })
  }

  async function discard() {
    setBusy(true)
    setError('')
    try {
      await customerSellRequestApi.openRevision(request.id, { version: request.version, restart: true })
      onLeave()
    } catch (failure) {
      // Đã được tiếp nhận thì không còn gì để bỏ.
      if (failure?.response?.status === 409) onLeave()
      else setError(sellRequestErrorText(failure))
      setBusy(false)
    }
  }

  return (
    <>
      <div className={live.revisionBar}>
        <p>Bạn đang sửa hồ sơ <strong>{request.code}</strong>. Hồ sơ chỉ thay đổi khi bạn bấm Gửi bản sửa.</p>
        <Button disabled={busy} onClick={() => setAsking(true)}>Bỏ bản sửa</Button>
      </div>
      <Modal title="Bỏ bản sửa này?" open={asking} okText="Bỏ bản sửa" cancelText="Sửa tiếp" okButtonProps={{ danger: true }} confirmLoading={busy}
        onCancel={() => setAsking(false)} onOk={discard}>
        <p>Hồ sơ giữ nguyên nội dung bạn đã gửi.</p>
        {error && <Alert showIcon type="error" title={error} />}
      </Modal>
      <SellWizard key={draft.key} draft={draft} contact={contact} send={send} sendLabel="Gửi bản sửa" onBusyChange={setBusy}
        onSent={onLeave} onTrack={onLeave} onRestart={discard} onClaimed={onClaimed} />
    </>
  )
}

/**
 * Sửa hồ sơ khi showroom chưa tiếp nhận, dùng lại đúng bảy bước.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F115
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F116
 */
export function EditRequest({ owner, requestId, onLeave }) {
  const draft = useSellDraft({ owner, revisionOf: requestId })
  const [claimed, setClaimed] = useState(false)
  const { load } = draft
  if (claimed || errorCode(load.failure) === 'SELL_REQUEST_ALREADY_CLAIMED') return <Claimed onLeave={onLeave} />
  if (load.status === 'loading') return <Loading title="Đang mở hồ sơ để sửa" />
  if (load.status === 'error') return <Alert showIcon type="error" title="Chưa mở được hồ sơ để sửa" description={sellRequestErrorText(load.failure)}
    action={<Button icon={<ReloadOutlined />} onClick={draft.reload}>Thử lại</Button>} />
  return <RevisionForm draft={draft} onLeave={onLeave} onClaimed={() => setClaimed(true)} />
}
