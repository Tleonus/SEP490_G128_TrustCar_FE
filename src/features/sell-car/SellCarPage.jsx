import { useEffect, useRef, useState } from 'react'
import { Alert, Button, ConfigProvider, Select, Skeleton } from 'antd'
import {
  CarOutlined, CheckOutlined, DownOutlined, ExperimentOutlined, ReloadOutlined, SafetyCertificateOutlined,
} from '@ant-design/icons'
import showroomPhoto from './showroom.webp'
import { useAuthStore } from '../../store/useAuthStore'
import { useThemeStore } from '../../store/useThemeStore'
import { formatMileage } from '../../utils/format'
import { AssessmentForm, CustomerResult } from './Assessment'
import SellContact from './SellContact'
import Valuation from './Valuation'
import { Photo, Section, StatusTag, Timestamp } from './SellCarCommon'
import {
  assess, canValue, emptyWorkspace, estimatePrice, getValuationInputs, normalizeContact,
  policy, sampleDraft, sampleExtras, scenarios, validVehicleValue, vehicleFields,
} from './sellCarMock'
import { readWorkspace, saveWorkspace, sendReference, submitSellRequest } from './sellCarRepository'
import styles from './SellCar.module.css'

const stepLabels = ['Tự đánh giá xe', 'Xem giá tham khảo', 'Liên hệ showroom']
const scenarioOptions = Object.entries(scenarios).map(([value, label]) => ({ value, label }))
const lightTheme = {
  token: { colorPrimary: '#1d4ed8', colorInfo: '#1d4ed8', colorBorder: '#7b899e', borderRadius: 8 },
  components: { Button: { primaryColor: '#fff' } },
}
const darkTheme = {
  token: {
    colorPrimary: '#60a5fa',
    colorInfo: '#60a5fa',
    colorBgContainer: '#0d1526',
    colorBgElevated: '#17233b',
    colorBorder: '#72839e',
    borderRadius: 8,
  },
  components: { Button: { primaryColor: '#0b1f3a' } },
}
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function Steps({ step, assessment, price, receipt, onSelect, navRef }) {
  return (
    <nav className={styles.steps} ref={navRef} aria-label="Các bước bán xe">
      <ol>
        {stepLabels.map((label, index) => {
          const done = [assessment, price, receipt][index] && step !== index
          const available = [true, canValue(assessment), Boolean(assessment)][index]
          return (
            <li key={label}>
              <button type="button" aria-current={step === index ? 'step' : undefined}
                disabled={!available} onClick={() => onSelect(index)}>
                <span className={styles.stepNumber} data-done={Boolean(done)}>
                  {done ? <CheckOutlined aria-label="Đã xong" /> : index + 1}
                </span>
                <span>{label}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function Sidebar({ workspace, step, editing, scenario, onScenario, onSample, disabled }) {
  const { assessment, draft, savedAt } = workspace
  const current = (editing ? draft : assessment?.draft) ?? draft
  const { make, model, year, mileage } = current.vehicle
  const photo = current.photos.front
  const hasVehicle = Boolean(make?.trim() || model?.trim())
  const description = [year, mileage ? formatMileage(mileage) : null].filter(Boolean).join(' · ')

  return (
    <aside className={styles.sidebar} aria-label="Tóm tắt hồ sơ">
      <section className={styles.vehicleCard}>
        {photo && <div className={styles.vehiclePreview}><Photo photo={photo} label="Ảnh đầu xe trong hồ sơ" /></div>}
        <div className={styles.vehicleDetails}>
          <div className={styles.vehicleHeading}>
            {!photo && <span className={styles.sectionIcon} aria-hidden="true"><CarOutlined /></span>}
            <div>
              <h2>{hasVehicle ? [make, model].filter(Boolean).join(' ') : 'Hồ sơ xe của bạn'}</h2>
              <p>{description || 'Thông tin xe sẽ hiện khi bạn điền phiếu.'}</p>
            </div>
          </div>
          <div className={styles.vehicleMeta}>
            {!editing && assessment ? <StatusTag status={assessment.result.status} /> : <span className={styles.draftStatus}>Bản nháp</span>}
            {savedAt && <span>Đã lưu <Timestamp value={savedAt} /></span>}
          </div>
        </div>
        <div className={styles.sideNote}>
          <SafetyCertificateOutlined aria-hidden="true" />
          <p>Showroom kiểm tra xe trực tiếp trước khi xác nhận điều kiện và giá chào mua.</p>
        </div>
      </section>
      <details className={styles.demoTools}>
        <summary><ExperimentOutlined aria-hidden="true" /> Dữ liệu thử nghiệm <DownOutlined className={styles.demoChevron} aria-hidden="true" /></summary>
        <div>
          {step < 2 && <Button disabled={disabled} onClick={onSample} block>{step === 0 ? 'Điền hồ sơ mẫu' : 'Điền bổ sung mẫu'}</Button>}
          <label htmlFor="sell-scenario">Tình huống mô phỏng</label>
          <Select id="sell-scenario" value={scenario} options={scenarioOptions} onChange={onScenario} disabled={disabled} />
        </div>
      </details>
    </aside>
  )
}

function SellCarFlow({ owner, customer, initial }) {
  const [workspace, setWorkspace] = useState(() => ({ ...emptyWorkspace(), ...initial }))
  const [step, setStep] = useState(() => initial?.receipt || initial?.sendInterrupted ? 2 : 0)
  const [editing, setEditing] = useState(() => !initial?.assessment || Boolean(initial?.draftPending))
  const [scenario, setScenario] = useState('standard')
  const [busy, setBusy] = useState('')
  const [computing, setComputing] = useState(false)
  const [formErrors, setFormErrors] = useState({})
  const [draftSaved, setDraftSaved] = useState(false)
  const [contactErrors, setContactErrors] = useState({})
  const [priceAttempted, setPriceAttempted] = useState(false)
  const [storageError, setStorageError] = useState('')
  const content = useRef(null)
  const stepNavigation = useRef(null)
  const operation = useRef(false)
  const pricing = useRef(false)
  const { draft, assessment, valuation, contact, receipt } = workspace
  const price = valuation.result?.status === 'available' ? valuation.result : null

  function update(patch) {
    setWorkspace((current) => ({ ...current, ...patch }))
  }

  async function save(patch) {
    await saveWorkspace(owner, patch)
    update(patch)
  }

  function show(next) {
    setStep(next)
    requestAnimationFrame(() => {
      content.current?.focus({ preventScroll: true })
      stepNavigation.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
    })
  }

  function selectStep(next) {
    if (next !== step) show(next)
  }

  function changeDraft(next) {
    update({ draft: next })
    setDraftSaved(false)
    if (Object.keys(formErrors).length) setFormErrors({})
  }

  async function persistAssessment(submit) {
    if (operation.current || pricing.current) return
    const errors = Object.fromEntries(vehicleFields
      .filter((field) => String(draft.vehicle[field.id] ?? '').trim() && !validVehicleValue(field, draft.vehicle[field.id]))
      .map((field) => [field.id, field.min == null ? `Kiểm tra lại ${field.label.toLowerCase()}.` : `Nhập số nguyên từ ${field.min} đến ${field.max}.`]))
    setFormErrors(errors)
    if (Object.keys(errors).length) {
      document.getElementById(`sell-${Object.keys(errors)[0]}`)?.focus()
      return
    }
    const vehicle = Object.fromEntries(Object.entries(draft.vehicle).map(([key, value]) => [key, value.trim()]))
    const snapshot = { ...draft, vehicle }
    const savedAt = new Date().toISOString()
    operation.current = true
    setBusy(submit ? 'assessment' : 'draft')
    setStorageError('')
    try {
      if (submit) {
        await save({
          savedAt, draft: snapshot, draftPending: false,
          assessment: { id: crypto.randomUUID(), draft: snapshot, result: assess(snapshot), revision: policy.revision, submittedAt: savedAt },
          valuation: { extras: { variant: vehicle.variant, location: vehicle.location }, result: null },
          receipt: null,
          sendInterrupted: false,
        })
        setPriceAttempted(false)
        setContactErrors({})
        setEditing(false)
        show(0)
      } else {
        await save({ savedAt, draft: snapshot, draftPending: Boolean(assessment) })
        setDraftSaved(true)
      }
    } catch {
      setStorageError('Không thể lưu phiếu trên trình duyệt. Thông tin đang nhập vẫn được giữ, bạn có thể thử lại.')
    } finally {
      operation.current = false
      setBusy('')
    }
  }

  async function computePrice() {
    if (operation.current || pricing.current || !canValue(assessment)) return
    setPriceAttempted(true)
    const { vehicle, missing } = getValuationInputs(assessment, valuation.extras)
    if (missing.length > 0) return
    pricing.current = true
    setComputing(true)
    show(1)
    setStorageError('')
    const retry = valuation.result?.status === 'sourceError'
    try {
      await save({ valuation: { extras: valuation.extras, result: null } })
      await delay(1100)
      const result = estimatePrice(vehicle, scenario, retry, new Date().toISOString())
      await save({ valuation: { extras: valuation.extras, result } })
    } catch {
      setStorageError('Không thể lưu lượt định giá trên trình duyệt. Bạn có thể thử lại hoặc liên hệ showroom.')
    } finally {
      pricing.current = false
      setComputing(false)
    }
  }

  async function send(event) {
    event.preventDefault()
    if (operation.current || !assessment || receipt || !policy.acceptsRequests || scenario === 'intakeClosed') return
    const { phone, desiredPrice, errors } = normalizeContact(contact)
    setContactErrors(errors)
    if (errors.phone || errors.desiredPrice) {
      document.getElementById(errors.phone ? 'sell-phone' : 'sell-desired-price')?.focus()
      return
    }
    operation.current = true
    setBusy('send')
    setStorageError('')
    try {
      const reference = await sendReference(owner, assessment.id, phone, desiredPrice)
      // Save the form before submitting so a reload can retry the same reference.
      await saveWorkspace(owner, { contact, sendInterrupted: true })
      const confirmed = await submitSellRequest(reference, {
        assessment, customer, phone, desiredPrice, price, extras: valuation.extras,
      }, scenario === 'submitInterrupted')
      await save({ receipt: confirmed, sendInterrupted: false })
      show(2)
    } catch {
      update({ sendInterrupted: true })
    } finally {
      operation.current = false
      setBusy('')
    }
  }

  function changeValuation(id, value) {
    update({ valuation: { extras: { ...valuation.extras, [id]: value }, result: null } })
  }

  function useSample() {
    if (step === 0) {
      changeDraft(sampleDraft())
      setEditing(true)
      show(0)
    } else {
      update({ valuation: { extras: { ...valuation.extras, ...sampleExtras }, result: null } })
    }
  }

  function changeScenario(next) {
    setScenario(next)
    if (next === 'sourceError' || next === 'noMarketData' || valuation.result?.status !== 'available') {
      update({ valuation: { ...valuation, result: null } })
    }
  }

  return (
    <>
      <Steps step={step} assessment={assessment} price={price} receipt={receipt} onSelect={selectStep} navRef={stepNavigation} />
      <div className={styles.workspace}>
        <div key={step} className={`${styles.stack} ${styles.stage}`} ref={content} tabIndex={-1}>
          {storageError && <Alert showIcon type="error" title={storageError} />}
          {step === 0 && (editing || !assessment ? (
            <AssessmentForm
              draft={draft} errors={formErrors} saving={busy === 'draft'} saved={draftSaved} submitting={busy === 'assessment'}
              onDraftChange={changeDraft} onSave={() => persistAssessment(false)}
              onSubmit={(event) => { event.preventDefault(); persistAssessment(true) }}
              onCancel={assessment ? () => { setEditing(false); show(0) } : null}
            />
          ) : (
            <CustomerResult assessment={assessment} onValue={() => show(1)} onContact={() => show(2)}
              onEdit={() => { setEditing(true); show(0) }} editDisabled={computing || Boolean(busy)} />
          ))}
          {step === 1 && canValue(assessment) && (
            <Valuation assessment={assessment} valuation={valuation} attempted={priceAttempted} computing={computing}
              onChange={changeValuation} onCompute={computePrice} onBack={() => { setEditing(false); show(0) }} onContact={() => show(2)} />
          )}
          {step === 2 && assessment && (
            <SellContact scenario={scenario} contact={contact} errors={contactErrors} sending={busy === 'send'} receipt={receipt}
              sendError={workspace.sendInterrupted} hasPrice={Boolean(price)} onSend={send}
              onChange={(id, value) => {
                update({ contact: { ...contact, [id]: value } })
                setContactErrors({ ...contactErrors, [id]: '' })
              }}
              onBack={() => { setEditing(false); show(0) }} />
          )}
        </div>
        <Sidebar workspace={workspace} step={step} editing={editing && step === 0} scenario={scenario}
          disabled={computing || Boolean(busy)} onSample={useSample} onScenario={changeScenario} />
      </div>
    </>
  )
}

function SellCarWorkspace({ owner, customer }) {
  const [load, setLoad] = useState({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    readWorkspace(owner).then(
      (data) => { if (active) setLoad({ status: 'ready', data }) },
      () => { if (active) setLoad({ status: 'error' }) },
    )
    return () => { active = false }
  }, [owner, attempt])

  if (load.status === 'loading') return <Section title="Đang mở hồ sơ"><Skeleton active /></Section>
  if (load.status === 'error') {
    return (
      <Alert showIcon type="error" title="Không thể mở hồ sơ trên trình duyệt"
        action={<Button icon={<ReloadOutlined />} onClick={() => { setLoad({ status: 'loading' }); setAttempt(attempt + 1) }}>Thử lại</Button>} />
    )
  }
  return <SellCarFlow owner={owner} customer={customer} initial={load.data} />
}

export default function SellCarPage() {
  const user = useAuthStore((state) => state.user)
  const mode = useThemeStore((state) => state.mode)
  const owner = user?._id || user?.id || user?.email
  return (
    <ConfigProvider theme={mode === 'dark' ? darkTheme : lightTheme}>
      <div className={styles.shell}>
        <header className={styles.masthead}>
          <div className={styles.introCopy}>
            <h1>Bán xe cho showroom</h1>
            <p>Tự đánh giá xe, xem giá tham khảo và gửi yêu cầu đến TrustCar.</p>
            <p className={styles.demoNotice}><ExperimentOutlined aria-hidden="true" /> Bản thử nghiệm. Chỉ dùng dữ liệu mẫu.</p>
          </div>
          <div className={styles.showroomPhoto}>
            <img src={showroomPhoto} alt="Mặt tiền và xe trưng bày tại showroom TrustCar" width="1240" height="744" fetchPriority="high" />
          </div>
        </header>
        {owner ? <SellCarWorkspace key={owner} owner={owner} customer={user.fullName || 'Khách hàng'} />
          : <Alert showIcon type="error" title="Không xác định được tài khoản đang dùng." />}
      </div>
    </ConfigProvider>
  )
}
