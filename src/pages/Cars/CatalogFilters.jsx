import { useId, useState } from 'react'
import { Select } from 'antd'
import { DownOutlined, FilterOutlined } from '@ant-design/icons'
import {
  BODY_TYPE_LABEL, FUEL_TYPE_LABEL, PRICE_RANGES, TRANSMISSION_LABEL, labelOf,
} from '../../utils/constants'
import { readFilterForm, splitFilterValues } from './catalogQuery'
import styles from './CarsPage.module.css'

function MultiFilter({ name, label, initial, options, loading, optionLabel = (value) => value }) {
  const id = useId()
  const [values, setValues] = useState(() => splitFilterValues(initial))
  const missing = values.filter((value) => !options.some((option) => option.value === value))

  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <Select
        id={id}
        mode="multiple"
        value={values}
        onChange={setValues}
        options={[...options, ...missing.map((value) => ({ value, label: optionLabel(value) }))]}
        placeholder="Tất cả"
        showSearch={{ optionFilterProp: 'label' }}
        maxTagCount={2}
        loading={loading}
        notFoundContent="Không có lựa chọn"
      />
      <input type="hidden" name={name} value={values.join(',')} />
    </div>
  )
}

function NumericField({ name, label, error, ...inputProps }) {
  const id = useId()
  const message = error?.field === name ? error.message : undefined
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        type="number"
        min="0"
        aria-invalid={message ? true : undefined}
        aria-describedby={message ? `${id}-error` : undefined}
        {...inputProps}
      />
      {message && <span id={`${id}-error`} role="alert" className={styles.fieldError}>{message}</span>}
    </div>
  )
}

function enumOptions(values, labels) {
  return (values ?? Object.keys(labels)).map((value) => ({ value, label: labelOf(labels, value) }))
}

function toMillions(value) {
  return value === '' ? '' : String(Number(value) / 1_000_000)
}

export default function CatalogFilters({ applied, options, brands, loading, error, onRetry, onApply }) {
  const formId = useId()
  const [expanded, setExpanded] = useState(false)
  const [formError, setFormError] = useState(null)
  const [minPrice, setMinPrice] = useState(() => toMillions(applied.minPrice))
  const [maxPrice, setMaxPrice] = useState(() => toMillions(applied.maxPrice))
  const budgetIndex = PRICE_RANGES.findIndex(({ min, max }) =>
    (min ? toMillions(min) : '') === minPrice && (max ? toMillions(max) : '') === maxPrice,
  )
  const hasFilters = Object.values(applied).some(Boolean)

  function handleSubmit(event) {
    event.preventDefault()
    const { error: validationError, values } = readFilterForm(new FormData(event.currentTarget))
    setFormError(validationError ?? null)
    if (validationError) {
      event.currentTarget.elements.namedItem(validationError.field)?.focus()
      return
    }
    setExpanded(false)
    onApply(values)
  }

  function setBudget(index) {
    const range = PRICE_RANGES[index]
    setMinPrice(range?.min ? toMillions(range.min) : '')
    setMaxPrice(range?.max ? toMillions(range.max) : '')
    setFormError(null)
  }

  return (
    <aside className={styles.filters} aria-label="Bộ lọc xe">
      <h2 className={styles.filterHeading}><FilterOutlined aria-hidden="true" /> Bộ lọc xe</h2>
      <button
        type="button"
        className={styles.mobileFilterToggle}
        aria-expanded={expanded}
        aria-controls={formId}
        onClick={() => setExpanded(!expanded)}
      >
        <FilterOutlined aria-hidden="true" /> Bộ lọc xe {hasFilters && <span className={styles.appliedMark}>Đang áp dụng</span>}
        <DownOutlined className={styles.disclosureIcon} aria-hidden="true" />
      </button>

      <form
        id={formId}
        className={styles.filterForm}
        data-expanded={expanded}
        onSubmit={handleSubmit}
        onChange={() => formError && setFormError(null)}
      >
        {error && (
          <div role="status" className={styles.optionsError}>
            <p>Chưa tải được tùy chọn từ kho xe.</p>
            <button type="button" className={styles.textButton} onClick={onRetry}>Tải lại tùy chọn</button>
          </div>
        )}
        <fieldset className={styles.filterSection}>
          <legend>Thông tin xe</legend>
          <MultiFilter name="make" label="Hãng xe" initial={applied.make} options={brands} loading={loading} />
          <div className={styles.field}>
            <label htmlFor={`${formId}-model`}>Dòng xe</label>
            <input
              id={`${formId}-model`}
              name="model"
              defaultValue={applied.model}
              placeholder="VD: Camry, Civic"
              aria-describedby={`${formId}-model-hint`}
            />
            <span id={`${formId}-model-hint`} className={styles.fieldHint}>Nhập đúng tên dòng xe, cách nhau bằng dấu phẩy.</span>
          </div>
          <MultiFilter
            name="bodyType" label="Kiểu dáng" initial={applied.bodyType}
            options={enumOptions(options?.bodyTypes, BODY_TYPE_LABEL)}
            optionLabel={(value) => labelOf(BODY_TYPE_LABEL, value)} loading={loading}
          />
          <MultiFilter
            name="fuelType" label="Nhiên liệu" initial={applied.fuelType}
            options={enumOptions(options?.fuelTypes, FUEL_TYPE_LABEL)}
            optionLabel={(value) => labelOf(FUEL_TYPE_LABEL, value)} loading={loading}
          />
          <MultiFilter
            name="transmission" label="Hộp số" initial={applied.transmission}
            options={enumOptions(options?.transmissions, TRANSMISSION_LABEL)}
            optionLabel={(value) => labelOf(TRANSMISSION_LABEL, value)} loading={loading}
          />
          <div className={styles.field}>
            <label htmlFor={`${formId}-color`}>Màu ngoại thất</label>
            <input id={`${formId}-color`} name="color" defaultValue={applied.color} placeholder="VD: Trắng" maxLength={100} />
          </div>
        </fieldset>

        <fieldset className={styles.filterSection}>
          <legend>Giá, năm và số km</legend>
          <div className={styles.field}>
            <label htmlFor={`${formId}-budget`}>Khoảng giá gợi ý</label>
            <select id={`${formId}-budget`} value={budgetIndex < 0 ? '' : budgetIndex} onChange={(event) => setBudget(event.target.value)}>
              <option value="">Tùy chỉnh</option>
              {PRICE_RANGES.map(({ label }, index) => <option key={label} value={index}>{label}</option>)}
            </select>
          </div>
          <div className={styles.rangeRow}>
            <NumericField
              name="minPrice" label="Giá từ (triệu đ)" value={minPrice}
              onChange={(event) => setMinPrice(event.target.value)}
              error={formError} step="any" max={Number.MAX_SAFE_INTEGER / 1_000_000}
            />
            <NumericField
              name="maxPrice" label="Giá đến (triệu đ)" value={maxPrice}
              onChange={(event) => setMaxPrice(event.target.value)}
              error={formError} step="any" max={Number.MAX_SAFE_INTEGER / 1_000_000}
            />
          </div>
          <div className={styles.rangeRow}>
            <NumericField
              name="minYear" label="Năm từ" defaultValue={applied.minYear} error={formError}
              max="9999" placeholder={String(options?.yearRange?.minYear ?? '')}
            />
            <NumericField
              name="maxYear" label="Năm đến" defaultValue={applied.maxYear} error={formError}
              max="9999" placeholder={String(options?.yearRange?.maxYear ?? '')}
            />
          </div>
          <NumericField name="maxMileage" label="Số km tối đa" defaultValue={applied.maxMileage} error={formError} max={Number.MAX_SAFE_INTEGER} />
        </fieldset>

        <button type="submit" className={styles.primaryButton}>Áp dụng bộ lọc</button>
      </form>
    </aside>
  )
}
