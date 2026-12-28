import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Alert, Button, ConfigProvider, Input, InputNumber, Modal, Radio, Select, Skeleton, Tag } from 'antd'
import {
  ArrowRightOutlined, CarOutlined, CheckOutlined, FileDoneOutlined, HistoryOutlined, PhoneOutlined,
  PlusOutlined, ReloadOutlined, SafetyCertificateOutlined,
} from '@ant-design/icons'
import { useSearchParams } from 'react-router-dom'
import showroomPhoto from './showroom.webp'
import { useAuthStore } from '../../store/useAuthStore'
import { useThemeStore } from '../../store/useThemeStore'
import { useContactInfo } from '../../config/contactInfo'
import { Field, PhotosRequiredAlert, Section, Timestamp } from './SellCarCommon'
import { forgetDemoRequests } from './demoCleanup'
import { liveValuationApi } from './liveValuationApi'
import PhotoSection from './PhotoSection'
import { missingPhotoIds, photosRequiredBy } from './photoRules'
import SellRequestForm from './SellRequestForm'
import SellRequestTracker from './SellRequestTracker'
import { stalePriceKeys } from './sellRequestRules'
import styles from './SellCar.module.css'
import live from './LiveSellCar.module.css'

const REQUEST_PARAM = 'ho-so'
const steps = ['Kiểm định xe', 'Gửi hồ sơ', 'Theo dõi hồ sơ']
const number = new Intl.NumberFormat('vi-VN')
const statusText = {
  PRELIMINARY_ELIGIBLE: 'Đạt sơ bộ',
  PRELIMINARY_INELIGIBLE: 'Chưa đạt sơ bộ',
  NEEDS_INFORMATION: 'Cần bổ sung thông tin',
}
function errorText(error) {
  return error?.response?.data?.message || 'Không thể kết nối dịch vụ. Thông tin đang nhập vẫn được giữ lại.'
}

function safeStorage(method, key, value) {
  try {
    if (method === 'get') return window.sessionStorage.getItem(key)
    if (method === 'remove') return window.sessionStorage.removeItem(key)
    window.sessionStorage.setItem(key, value)
  } catch { /* Session storage can be unavailable in private browsing. */ }
  return null
}

/**
 * Bản cũ lưu giá hệ thống và hồ sơ mẫu trong trình duyệt; nay khách chỉ thấy giá do showroom gửi.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F02
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F18
 */
function forgetOldBrowserData() {
  forgetDemoRequests()
  try {
    stalePriceKeys(Object.keys(window.sessionStorage)).forEach(key => window.sessionStorage.removeItem(key))
  } catch { /* Không có bộ nhớ phiên thì cũng không có giá cũ. */ }
}

function Steps({ step, hasAssessment, waiting, onSelect }) {
  const available = [true, hasAssessment, true]
  return (
    <nav className={`${styles.steps} ${live.steps}`} aria-label="Các bước bán xe">
      <ol>
        {steps.map((label, index) => (
          <li key={label}>
            <button type="button" aria-current={step === index ? 'step' : undefined}
              disabled={!available[index] || waiting} onClick={() => onSelect(index)}>
              <span className={styles.stepNumber} aria-hidden="true">{index + 1}</span>
              <span>{label}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  )
}

function DynamicField({ field, value, disabled, error, onChange }) {
  const inputId = `live-sell-${field.id}`
  const invalidProps = error ? { 'aria-invalid': true, 'aria-describedby': `${inputId}-error` } : {}

  let control
  if (field.type === 'SINGLE_CHOICE') {
    control = <Radio.Group id={inputId} {...invalidProps} aria-label={field.label} value={value ?? undefined} disabled={disabled}
      options={(field.config?.options || []).map(option => ({ value: option.id, label: option.label }))}
      onChange={event => onChange(field.id, event.target.value)} />
  } else if (field.type === 'NUMBER') {
    control = <InputNumber id={inputId} {...invalidProps} size="large" className={styles.fullWidth} value={value ?? null}
      min={field.config?.min} max={field.config?.max} step={1}
      precision={field.config?.integer ? 0 : undefined} disabled={disabled} addonAfter={field.config?.unit}
      onChange={next => onChange(field.id, next)} />
  } else {
    control = <Input id={inputId} {...invalidProps} size="large" value={value ?? ''} maxLength={field.config?.maxLength}
      disabled={disabled} onChange={event => onChange(field.id, event.target.value)} />
  }

  return <Field id={inputId} label={field.label} required={field.required} error={error}>{control}</Field>
}

function AssessmentSummary({ assessment, template, answers, waiting, onContinue, onRestart }) {
  const outdated = missingPhotoIds(template?.fields, answers).length > 0
  const result = assessment?.assessment
  const eligible = result?.status === 'PRELIMINARY_ELIGIBLE'
  const byId = new Map((template?.criteria || []).map(item => [item.id, item.label]))
  const onsite = (result?.inPersonCriterionIds || []).map(id => byId.get(id) || id)
  const excluded = (result?.excludedByCriterionIds || []).map(id => byId.get(id) || id)
  return (
    <div className={styles.stack}>
      <Section title="Kết quả kiểm định sơ bộ" icon={<SafetyCertificateOutlined />} className={styles.resultPanel}>
        <div className={styles.resultMeta}>
          <Tag color={eligible ? 'green' : 'default'}>{statusText[result?.status] || 'Chưa có kết quả'}</Tag>
          <span>Mẫu {assessment.revision}{assessment.submittedAt ? <> · <Timestamp value={assessment.submittedAt} /></> : null}</span>
        </div>
        <dl className={styles.metrics}>
          <div><dt>Tỷ lệ đạt</dt><dd>{result?.score == null ? 'Chưa đủ dữ liệu' : `${Math.round(result.score * 100)}%`}</dd></div>
          <div><dt>Độ đầy đủ</dt><dd>{result?.completeness == null ? 'Chưa đủ dữ liệu' : `${Math.round(result.completeness * 100)}%`}</dd></div>
        </dl>
        {excluded.length > 0 && <Alert className={styles.notice} showIcon type="warning" title="Cần showroom kiểm tra lại" description={excluded.join(' · ')} />}
        {onsite.length > 0 && <div className={styles.summaryBlock}><h3>Kiểm tra trực tiếp tại showroom</h3><ul className={styles.missingList}>{onsite.map(item => <li key={item}>{item}</li>)}</ul></div>}
        {result?.reasons?.includes('REQUIRED_CRITERIA_UNVERIFIED') && <p>Còn tiêu chí cần được xác minh trước khi định giá.</p>}
      </Section>
      {outdated && <PhotosRequiredAlert waiting={waiting} onRestart={onRestart} />}
      {!eligible && !outdated && <Alert showIcon type="info" title="Bạn vẫn có thể gửi hồ sơ"
        description="Nhân viên kiểm định sẽ xem các mục chưa đạt hoặc còn thiếu trước khi trả lời." />}
      <div className={styles.actions}>
        <span />
        <Button size="large" type="primary" disabled={waiting || outdated} icon={<ArrowRightOutlined />} onClick={onContinue}>Tiếp tục gửi hồ sơ</Button>
      </div>
    </div>
  )
}

function missingFields(fields, values) {
  return fields.filter(field => {
    if (!field.required) return false
    const value = values[field.id]
    if (field.type === 'IMAGE') return !Array.isArray(value) || value.length < Math.max(field.config?.minCount || 0, 1)
    return value == null || (typeof value === 'string' && !value.trim())
  }).map(({ id }) => id)
}

function restoreDraftAnswers(record) {
  const restored = { ...record.answers }
  for (const { id, fieldId, phase } of record.evidence ?? []) {
    if (phase !== 'assessment') continue
    const ids = Array.isArray(restored[fieldId]) ? restored[fieldId] : []
    if (!ids.includes(id)) restored[fieldId] = [...ids, id]
  }
  return restored
}

function vehicleNameOf(vehicle = {}) {
  const make = typeof vehicle.make === 'string' ? vehicle.make.trim() : ''
  const model = typeof vehicle.model === 'string' ? vehicle.model.trim() : ''
  const modelIncludesMake = make && model?.toLowerCase().startsWith(`${make.toLowerCase()} `)
  return modelIncludesMake ? model : [make, model].filter(Boolean).join(' ')
}

function VehicleAside({ answers, fields, assessment }) {
  const requiredFields = fields.filter(field => field.required)
  const remaining = missingFields(requiredFields, answers).length
  const vehicleName = vehicleNameOf(answers)
  const vehicleInfo = [answers.variant, answers.year, Number.isFinite(answers.mileage) ? `${number.format(answers.mileage)} km` : null]
    .filter(Boolean).join(' · ')

  return (
    <aside className={styles.sidebar} aria-label="Tóm tắt hồ sơ">
      <section className={live.vehicleSummary}>
        <div className={live.vehicleLead}>
          <span className={styles.sectionIcon} aria-hidden="true"><CarOutlined /></span>
          <div><h2>{vehicleName || 'Hồ sơ xe'}</h2>{vehicleInfo && <p>{vehicleInfo}</p>}</div>
        </div>
        {assessment ? (
          <div className={live.statusLine}><CheckOutlined aria-hidden="true" /><span>Phiếu đã nộp</span></div>
        ) : requiredFields.length > 0 && (
          <div className={live.statusLine} aria-live="polite">
            <FileDoneOutlined aria-hidden="true" />
            <span>{remaining ? `Còn ${remaining} mục bắt buộc` : 'Đủ các mục bắt buộc'}</span>
          </div>
        )}
      </section>
      <div className={live.privateNote}><SafetyCertificateOutlined aria-hidden="true" />
        <p>Chỉ bạn và nhân viên showroom xem được ảnh và thông tin trong hồ sơ.</p>
      </div>
    </aside>
  )
}

function ContactPanel() {
  const contact = useContactInfo()
  const channels = [
    contact.phoneHref && { label: 'Gọi showroom', href: contact.phoneHref, text: contact.phoneDisplay },
    contact.zaloUrl && { label: 'Zalo', href: contact.zaloUrl, text: 'Nhắn tin qua Zalo' },
    contact.messengerUrl && { label: 'Messenger', href: contact.messengerUrl, text: 'Nhắn tin qua Facebook' },
    contact.directionsUrl && { label: 'Đến showroom', href: contact.directionsUrl, text: contact.showroomAddress },
  ].filter(Boolean)
  return (
    <Section title="Liên hệ showroom" icon={<PhoneOutlined />} description={contact.showroomName} className={live.contactPanel}>
      <p>Gọi hoặc nhắn tin nếu bạn cần showroom hướng dẫn thêm về hồ sơ bán xe.</p>
      {channels.length ? <div className={styles.channels}>{channels.map(channel => (
        <a key={channel.label} href={channel.href} target={channel.href.startsWith('tel:') ? undefined : '_blank'} rel="noreferrer">
          <span><strong>{channel.label}</strong><small>{channel.text}</small></span><ArrowRightOutlined aria-hidden="true" />
        </a>
      ))}</div> : <Alert showIcon type="info" title="Chưa có kênh liên hệ khả dụng" />}
      <Button className={styles.backButton} size="large" href="/lien-he">Xem thông tin showroom</Button>
    </Section>
  )
}

async function loadWorkspace(record) {
  const templateKey = record?.templateKey || 'GASOLINE'
  if (record?.status !== 'SUBMITTED') {
    return { record, templateKey, template: await liveValuationApi.getTemplate(templateKey) }
  }
  const template = await liveValuationApi.getTemplate(templateKey).catch(() => null)
  return { record, templateKey, template: template?.revision === record.revision ? template : null }
}

function AssessmentHistory({ open, page, onClose, onLoad, onPick, onNew, waiting }) {
  return (
    <Modal open={open} title="Hồ sơ đã thẩm định" onCancel={onClose} footer={null} width={640}>
      {page.error && <Alert type="warning" showIcon title="Chưa tải được hồ sơ"
        action={<Button size="small" onClick={() => onLoad(page.retryCursor)} loading={page.loading}>Thử lại</Button>} />}
      {page.loading && page.items.length === 0 && <Skeleton active paragraph={{ rows: 2 }} />}
      {!page.loading && !page.error && page.items.length === 0 && <p>Bạn chưa nộp phiếu kiểm định nào.</p>}
      {page.items.length > 0 && <ul className={live.historyList}>
        {page.items.map(item => {
          const vehicle = item.vehicle || {}
          return <li className={live.historyRow} key={item.id}>
            <div>
              <strong>{vehicleNameOf(vehicle) || 'Hồ sơ xe'}</strong>
              <span>{[vehicle.variant, vehicle.year, Number.isFinite(vehicle.mileage) ? `${number.format(vehicle.mileage)} km` : null].filter(Boolean).join(' · ')}</span>
              <span><Timestamp value={item.submittedAt} /> · {statusText[item.assessmentStatus] || 'Đã nộp'}</span>
            </div>
            <Button disabled={waiting} onClick={() => onPick(item.id)}
              aria-label={`Xem hồ sơ ${vehicleNameOf(vehicle) || 'xe'}`}>Xem hồ sơ</Button>
          </li>
        })}
      </ul>}
      <div className={live.historyActions}>
        {page.nextCursor && <Button loading={page.loading} disabled={waiting} onClick={() => onLoad(page.nextCursor)}>Xem thêm</Button>}
        <Button type="primary" icon={<PlusOutlined />} disabled={waiting} onClick={onNew}>Thẩm định xe khác</Button>
      </div>
    </Modal>
  )
}

function LiveSellCarFlow({ owner, phone }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestId = searchParams.get(REQUEST_PARAM)
  const [load, setLoad] = useState('loading')
  const [templateKey, setTemplateKey] = useState('GASOLINE')
  const [template, setTemplate] = useState(null)
  const [assessmentId, setAssessmentId] = useState('')
  const [answers, setAnswers] = useState({})
  const [assessment, setAssessment] = useState(null)
  const [step, setStep] = useState(requestId ? 2 : 0)
  const [busy, setBusy] = useState('')
  const [sendingPhotos, setSendingPhotos] = useState(false)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')
  const [notice, setNotice] = useState('')
  const [missing, setMissing] = useState([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyPage, setHistoryPage] = useState({ items: [], nextCursor: null, loading: false, error: false })
  const [pendingNavigation, setPendingNavigation] = useState(null)
  const [workspaceVersion, setWorkspaceVersion] = useState(0)
  const [focusRequest, setFocusRequest] = useState(null)
  const content = useRef(null)
  const historyRequest = useRef(0)
  const keyForAssessment = useMemo(() => `trustcar:cpo-assessment:${owner}`, [owner])

  const applyWorkspace = useCallback(({ record, templateKey: selectedKey, template: loadedTemplate }) => {
    setTemplateKey(selectedKey)
    setTemplate(loadedTemplate)
    setAssessmentId(record?.id ?? '')
    setAnswers(record?.status === 'DRAFT' ? restoreDraftAnswers(record) : record?.submission?.answers || record?.answers || {})
    setAssessment(record?.status === 'SUBMITTED'
      ? { assessment: record.submission?.assessment, submittedAt: record.submittedAt, revision: record.revision } : null)
    setMissing([])
    setWorkspaceVersion(current => current + 1)
    if (record) safeStorage('set', keyForAssessment, record.id)
    else safeStorage('remove', keyForAssessment)
    setLoad('ready')
  }, [keyForAssessment])

  useEffect(() => {
    let active = true
    forgetOldBrowserData()
    async function initialize() {
      try {
        const savedId = safeStorage('get', keyForAssessment)
        let record = null
        if (savedId) {
          try { record = await liveValuationApi.getAssessment(savedId) }
          catch (failure) { if (failure?.response?.status !== 404) throw failure }
        }
        const workspace = await loadWorkspace(record)
        if (active) applyWorkspace(workspace)
      } catch (failure) {
        if (active) { setLoadError(errorText(failure)); setLoad('error') }
      }
    }
    initialize()
    return () => { active = false }
  }, [applyWorkspace, keyForAssessment])

  // Chờ ô nhập mở khóa sau khi nộp thì mới đưa con trỏ tới được.
  useEffect(() => {
    if (!focusRequest || busy) return
    const first = Array.from(content.current?.querySelectorAll('[data-field]') ?? [])
      .find(item => focusRequest.missingIds.includes(item.dataset.field))
    first?.scrollIntoView({ block: 'center' })
    const target = first?.matches('[tabindex]') ? first : first?.querySelector('input, button')
    target?.focus({ preventScroll: true })
  }, [focusRequest, busy])

  const hasAssessment = Boolean(assessment)
  const fields = template?.fields || []
  const vehicleFields = fields.filter(field => ['make', 'model', 'year', 'mileage', 'variant'].includes(field.id))
  const inspectionFields = fields.filter(field => !vehicleFields.includes(field) && field.type !== 'IMAGE')
  const evidenceFields = fields.filter(field => field.type === 'IMAGE')
  const waiting = Boolean(busy || sendingPhotos)

  function selectRequest(id) {
    setSearchParams(id ? { [REQUEST_PARAM]: id } : {})
  }

  function focusStep(next, id = null) {
    setStep(next)
    setError('')
    setNotice('')
    if (id !== requestId) selectRequest(id)
    requestAnimationFrame(() => {
      content.current?.scrollIntoView({ block: 'start' })
      content.current?.focus({ preventScroll: true })
    })
  }

  async function loadHistory(cursor) {
    const requestId = ++historyRequest.current
    setHistoryPage(current => ({ ...current, loading: true, error: false, retryCursor: cursor }))
    try {
      const page = await liveValuationApi.listAssessments(cursor)
      if (requestId !== historyRequest.current) return
      setHistoryPage(current => {
        const seen = new Set(current.items.map(item => item.id))
        const items = cursor ? [...current.items, ...page.items.filter(item => !seen.has(item.id))] : page.items
        return { items, nextCursor: page.nextCursor, loading: false, error: false }
      })
    } catch {
      if (requestId === historyRequest.current) {
        setHistoryPage(current => ({ ...current, loading: false, error: true }))
      }
    }
  }

  function openHistory() {
    setHistoryOpen(true)
    void loadHistory()
  }

  async function switchWorkspace({ id }) {
    setHistoryOpen(false)
    setPendingNavigation(null)
    setBusy('workspace')
    setError('')
    setNotice('')
    try {
      const record = id ? await liveValuationApi.getAssessment(id) : null
      applyWorkspace(await loadWorkspace(record))
      focusStep(0)
    } catch (failure) {
      setError(errorText(failure))
    } finally {
      setBusy('')
    }
  }

  function requestWorkspace(id) {
    if (waiting) return
    if (id && id === assessmentId) {
      setHistoryOpen(false)
      focusStep(0)
      return
    }
    const selection = { id }
    if (!hasAssessment && (assessmentId || Object.keys(answers).length > 0)) {
      setHistoryOpen(false)
      setPendingNavigation(selection)
    } else {
      void switchWorkspace(selection)
    }
  }

  function changeAnswer(fieldId, value) {
    setAnswers(current => ({ ...current, [fieldId]: value }))
    setMissing(current => current.filter(id => id !== fieldId))
    setNotice('')
  }

  function requestAnswers(source, availableFields) {
    const allowed = new Set(availableFields.map(field => field.id))
    return Object.fromEntries(Object.entries(source).filter(([id]) => allowed.has(id))
      .map(([id, value]) => [id, value === '' ? null : value]))
  }

  async function saveDraft() {
    const payloadAnswers = requestAnswers(answers, fields)
    const saved = assessmentId
      ? await liveValuationApi.updateAssessment(assessmentId, { revision: template.revision, answers: payloadAnswers })
      : await liveValuationApi.createAssessment({ templateKey, revision: template.revision, answers: payloadAnswers })
    if (!assessmentId) {
      setAssessmentId(saved.id)
      safeStorage('set', keyForAssessment, saved.id)
    }
    return saved
  }

  /** Bản nháp phải có trước khi gửi ảnh đầu tiên. */
  const ensureDraft = async () => assessmentId || (await saveDraft()).id

  function addPhoto(fieldId, id) {
    setAnswers(current => ({ ...current, [fieldId]: [...(Array.isArray(current[fieldId]) ? current[fieldId] : []), id] }))
    setMissing(current => current.filter(item => item !== fieldId))
    setError('')
    setNotice('')
  }

  function removePhoto(fieldId, id) {
    setAnswers(current => ({ ...current, [fieldId]: (current[fieldId] ?? []).filter(item => item !== id) }))
  }

  /** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F28 */
  function showMissing(missingIds) {
    const onlyPhotos = missingIds.every(id => evidenceFields.some(field => field.id === id))
    setMissing(missingIds)
    setError(onlyPhotos ? 'Còn thiếu ảnh bắt buộc. Xem các ô ảnh được đánh dấu.' : 'Hoàn thiện các mục bắt buộc trước khi nộp phiếu.')
    setFocusRequest({ missingIds })
  }

  async function submitAssessment() {
    setBusy('submit')
    setError('')
    setNotice('')
    setMissing([])
    try {
      const saved = await saveDraft()
      const requiredMissing = missingFields(fields, answers)
      const serverMissing = saved.missingFieldIds || []
      const missingIds = [...new Set([...requiredMissing, ...serverMissing])]
      if (missingIds.length) {
        showMissing(missingIds)
        return
      }
      const result = await liveValuationApi.submitAssessment(saved.id, template.revision)
      setAssessment({ assessment: result.assessment, submittedAt: result.submittedAt, revision: result.revision })
      setAnswers(current => ({ ...current }))
      setNotice('Đã nộp phiếu kiểm định sơ bộ.')
    } catch (failure) {
      const missingPhotos = photosRequiredBy(failure)
      if (missingPhotos) showMissing(missingPhotos)
      else setError(errorText(failure))
    } finally {
      setBusy('')
    }
  }

  function renderFields(items, values, options, layout = styles.fieldGrid) {
    const { onChange, missing: missingIds, disabled } = options
    return <div className={layout}>{items.map(field => (
      <div className={live.fieldCell} data-field={field.id} data-type={field.type} key={field.id}>
        <DynamicField field={field} value={values[field.id]} disabled={disabled}
          error={missingIds.includes(field.id) ? 'Vui lòng hoàn tất mục này.' : ''} onChange={onChange} />
      </div>
    ))}</div>
  }
  const assessmentFields = { onChange: changeAnswer, missing, disabled: Boolean(busy) }

  const historyControls = <>
    <div className={live.historyToolbar}>
      <Button icon={<HistoryOutlined />} onClick={openHistory} disabled={waiting}>Hồ sơ đã thẩm định</Button>
      {hasAssessment && <Button icon={<PlusOutlined />} onClick={() => requestWorkspace('')} disabled={waiting}>Thẩm định xe khác</Button>}
    </div>
    <AssessmentHistory open={historyOpen} page={historyPage} onClose={() => setHistoryOpen(false)}
      onLoad={loadHistory} onPick={requestWorkspace} onNew={() => requestWorkspace('')} waiting={waiting} />
    <Modal title="Bạn đang có phiếu chưa nộp" open={Boolean(pendingNavigation)}
      okText="Chuyển hồ sơ" cancelText="Ở lại" onCancel={() => setPendingNavigation(null)}
      onOk={() => pendingNavigation && switchWorkspace(pendingNavigation)}>
      <p>Nội dung chưa lưu sẽ mất nếu bạn chuyển. Chọn Ở lại để tiếp tục phiếu đang nhập.</p>
    </Modal>
  </>

  const stepNav = <Steps step={step} hasAssessment={hasAssessment} waiting={waiting} onSelect={next => focusStep(next)} />

  // Theo dõi hồ sơ không phụ thuộc phiếu kiểm định, nên vẫn mở được khi phiếu đang tải hoặc bị lỗi.
  if (step === 2) return <>
    {stepNav}
    <div className={`${styles.stack} ${live.stage}`} ref={content} tabIndex={-1}>
      <SellRequestTracker requestId={requestId} onSelect={selectRequest} onStart={() => focusStep(0)} />
      <ContactPanel />
    </div>
  </>
  if (load === 'loading') return <>{stepNav}<Section title="Đang mở phiếu đánh giá"><Skeleton active /></Section></>
  if (load === 'error') return <div className={styles.stack}>
    {stepNav}
    <Alert showIcon type="error" title="Chưa thể mở phiếu kiểm định" description={loadError}
      action={<Button icon={<ReloadOutlined />} onClick={() => window.location.reload()}>Thử lại</Button>} />
    <ContactPanel />
  </div>

  return (
    <>
      {historyControls}
      {stepNav}
      <div className={`${styles.workspace} ${live.workspace}`}>
        <div className={`${styles.stack} ${styles.stage} ${live.stage}`} ref={content} tabIndex={-1} aria-busy={waiting}>
          {error && <Alert showIcon type="error" title={error} />}
          {notice && <Alert showIcon type="success" title={notice} />}
          {step === 0 && (hasAssessment ? (
            <AssessmentSummary assessment={assessment} template={template} answers={answers} waiting={waiting}
              onContinue={() => focusStep(1)} onRestart={() => requestWorkspace('')} />
          ) : (
            <div className={styles.stack} key={workspaceVersion}>
              <Section title="Thông tin xe" icon={<CarOutlined />} description="Nhập thông tin xe theo giấy tờ và đồng hồ ODO.">
                {!assessmentId && <div className={live.templateField}><Field id="live-template" label="Loại xe" required>
                  <Select id="live-template" size="large" value={templateKey} disabled={waiting}
                    options={[{ value: 'GASOLINE', label: 'Xe xăng' }, { value: 'ELECTRIC', label: 'Xe điện' }]}
                    onChange={async key => {
                      setBusy('template'); setError('')
                      try {
                        const nextTemplate = await liveValuationApi.getTemplate(key)
                        setTemplateKey(key)
                        setTemplate(nextTemplate)
                        setAnswers({})
                        setMissing([])
                      }
                      catch (failure) { setError(errorText(failure)) }
                      finally { setBusy('') }
                    }} />
                </Field></div>}
                {renderFields(vehicleFields, answers, assessmentFields, live.vehicleGrid)}
              </Section>
              <Section title="Tiêu chí kiểm định của showroom" icon={<FileDoneOutlined />}
                description="Kết quả tự đánh giá là sơ bộ; showroom sẽ xác minh trực tiếp trước khi thu mua.">
                {template.criteria?.map(criterion => criterion.onsite && (
                  <div className={styles.criterion} key={criterion.id}><strong>{criterion.label}</strong><Tag>Kiểm tra trực tiếp</Tag></div>
                ))}
                {inspectionFields.length > 0 && renderFields(inspectionFields, answers, assessmentFields, live.checklist)}
              </Section>
              {evidenceFields.length > 0 && <PhotoSection fields={evidenceFields} answers={answers} assessmentId={assessmentId}
                missing={missing} disabled={Boolean(busy)} ensureDraft={ensureDraft} onAdded={addPhoto} onRemoved={removePhoto}
                onBusyChange={setSendingPhotos} />}
              <div className={styles.actions}>
                <Button size="large" disabled={waiting} onClick={async () => { setBusy('save'); setError(''); setNotice(''); try { await saveDraft(); setNotice('Bản nháp đã được lưu trên hệ thống.') } catch (failure) { setError(errorText(failure)) } finally { setBusy('') } }} loading={busy === 'save'}>Lưu nháp</Button>
                <Button type="primary" size="large" icon={<ArrowRightOutlined />} loading={busy === 'submit'} disabled={waiting} onClick={submitAssessment}>Nộp phiếu kiểm định</Button>
              </div>
            </div>
          ))}

          {step === 1 && hasAssessment && <SellRequestForm key={assessmentId} assessmentId={assessmentId} defaultPhone={phone}
            renderFields={renderFields} onRestart={() => requestWorkspace('')} onBack={() => focusStep(0)} onTrack={() => focusStep(2)}
            onSubmitted={({ id }) => focusStep(2, id)} />}
        </div>
        <VehicleAside answers={answers} fields={fields} assessment={assessment} />
      </div>
    </>
  )
}

export default function LiveSellCarPage() {
  const user = useAuthStore(state => state.user)
  const mode = useThemeStore(state => state.mode)
  const owner = user?._id || user?.id
  const theme = {
    token: mode === 'dark'
      ? { colorPrimary: '#60a5fa', colorBgContainer: '#0d1526', colorBgElevated: '#17233b', colorBorder: '#72839e', borderRadius: 8 }
      : { colorPrimary: '#1d4ed8', colorInfo: '#1d4ed8', colorBorder: '#7b899e', borderRadius: 8 },
    components: { Button: { primaryColor: mode === 'dark' ? '#0b1f3a' : '#fff' } },
  }
  return (
    <ConfigProvider theme={theme}>
      <div className={`${styles.shell} ${live.page}`}>
        <header className={`${styles.masthead} ${live.masthead}`}>
          <div className={styles.introCopy}>
            <h1>Bán xe cho showroom</h1>
            <p>Tự kiểm định, gửi hồ sơ và nhận giá tham khảo sau khi nhân viên TrustCar thẩm định.</p>
          </div>
          <div className={styles.showroomPhoto}><img src={showroomPhoto} alt="Xe tại showroom TrustCar" width="1240" height="744" fetchPriority="high" /></div>
        </header>
        {owner ? <LiveSellCarFlow key={owner} owner={owner} phone={user?.phone} /> : <Alert showIcon type="error" title="Không xác định được tài khoản đang dùng." />}
      </div>
    </ConfigProvider>
  )
}
