import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Pagination, Select, Skeleton } from 'antd'
import { CloseOutlined, SearchOutlined } from '@ant-design/icons'
import { useCars } from '../../hooks/useCars'
import { getFilterOptions, toBrandOption } from '../../services/brandService'
import { BODY_TYPE_LABEL, FUEL_TYPE_LABEL, TRANSMISSION_LABEL, SORT_OPTIONS, PAGE_SIZE, labelOf } from '../../utils/constants'
import { formatMileage, formatPrice } from '../../utils/format'
import { trackEvent } from '../../utils/trackEvent'
import SmartCarSearchBox from '../../components/search/SmartCarSearchBox'
import CarCard from '../../components/car/CarCard'
import CatalogFilters from './CatalogFilters'
import { FILTER_KEYS, buildCatalogRequest, readCatalogFilters, splitFilterValues, writeCatalogParams } from './catalogQuery'
import styles from './CarsPage.module.css'

const EMPTY_BRANDS = []
const numberFormat = new Intl.NumberFormat('vi-VN')

function getActiveFilters(filters, brands) {
  const chip = (key, label, changes = { [key]: '' }) => ({ key, label, changes })
  const group = (key, label, getLabel) => splitFilterValues(filters[key]).map((value, _, values) =>
    chip(`${key}:${value}`, `${label}: ${getLabel(value)}`, {
      [key]: values.filter((item) => item !== value).join(','),
    }),
  )
  const { minPrice, maxPrice, minYear, maxYear, maxMileage, search, color } = filters

  return [
    ...(search ? [chip('search', `Từ khóa: ${search}`)] : []),
    ...group('make', 'Hãng', (value) => brands.find((brand) => brand.value === value)?.label ?? value),
    ...group('model', 'Dòng xe', (value) => value),
    ...group('bodyType', 'Kiểu dáng', (value) => labelOf(BODY_TYPE_LABEL, value)),
    ...group('fuelType', 'Nhiên liệu', (value) => labelOf(FUEL_TYPE_LABEL, value)),
    ...group('transmission', 'Hộp số', (value) => labelOf(TRANSMISSION_LABEL, value)),
    ...(color ? [chip('color', `Màu: ${color}`)] : []),
    ...((minPrice || maxPrice)
      ? [chip('price', `Giá: ${minPrice ? formatPrice(Number(minPrice)) : '0 đ'} - ${maxPrice ? formatPrice(Number(maxPrice)) : 'không giới hạn'}`, { minPrice: '', maxPrice: '' })]
      : []),
    ...((minYear || maxYear)
      ? [chip('year', `Năm: ${minYear || '...'} - ${maxYear || '...'}`, { minYear: '', maxYear: '' })]
      : []),
    ...(maxMileage ? [chip('maxMileage', `Tối đa ${formatMileage(Number(maxMileage))}`)] : []),
  ]
}

function useCatalogOptions() {
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    getFilterOptions({ signal: controller.signal })
      .then((options) => {
        if (controller.signal.aborted) return
        setResult({ attempt, options, brands: (options.brands ?? []).map(toBrandOption) })
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ attempt, error: true })
      })
    return () => controller.abort()
  }, [attempt])

  const current = result?.attempt === attempt ? result : null
  return { ...current, loading: !current, retry: () => setAttempt((count) => count + 1) }
}

export default function CarsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const resultsRef = useRef(null)
  const filters = useMemo(() => readCatalogFilters(searchParams), [searchParams])
  const { options, brands = EMPTY_BRANDS, loading: optionsLoading, error: optionsError, retry: retryOptions } =
    useCatalogOptions()
  const {
    items = [], total = 0, page = filters.page, limit = PAGE_SIZE,
    totalPages = Math.ceil(total / limit), loading, error, retry,
  } = useCars(buildCatalogRequest(filters))
  const applied = Object.fromEntries(FILTER_KEYS.map((key) => [key, filters[key]]))
  const chips = getActiveFilters(filters, brands)

  // KAN-97 tracks changes to the applied criteria without tracking pagination.
  const filterSignature = JSON.stringify({ ...filters, page: undefined })
  const previousSignature = useRef(filterSignature)
  useEffect(() => {
    if (filterSignature === previousSignature.current) return
    previousSignature.current = filterSignature
    const timer = setTimeout(() => {
      trackEvent('FILTER_APPLY', { metadata: { filters: filterSignature.slice(0, 500) } })
    }, 800)
    return () => clearTimeout(timer)
  }, [filterSignature])

  function writeParams(values) {
    setSearchParams(writeCatalogParams(searchParams, values))
  }

  function updateFilters(changes) {
    writeParams({ ...filters, page: 1, ...changes })
  }

  function applySmartSearch(params) {
    if (Object.keys(params).every((key) => key === 'search') && !params.search) {
      updateFilters({ search: '' })
      return
    }
    writeParams({ ...params, sort: filters.sort })
  }

  function showPage(next) {
    updateFilters({ page: next })
    resultsRef.current?.focus()
  }

  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.header}>
        <h1>Kho xe TrustCar</h1>
        <p>Tìm theo tên xe, mã xe hoặc ngân sách của bạn.</p>
      </header>

      <SmartCarSearchBox
        variant="catalog"
        brands={brands}
        initialKeyword={searchParams.get('search') || ''}
        onApplySearch={applySmartSearch}
      />

      <div className={styles.layout}>
        <CatalogFilters
          key={JSON.stringify(applied)}
          applied={applied}
          options={options}
          brands={brands}
          loading={optionsLoading}
          error={optionsError}
          onRetry={retryOptions}
          onApply={(values) => {
            updateFilters(values)
            resultsRef.current?.focus()
          }}
        />

        <section className={styles.results} aria-labelledby="catalog-results">
          <div className={styles.toolbar}>
            <div>
              <h2 id="catalog-results" ref={resultsRef} tabIndex={-1}>Kết quả tìm xe</h2>
              <p className={styles.resultCount} role="status">
                {loading ? 'Đang tải danh sách xe…' : error ? 'Tải danh sách thất bại' : `${numberFormat.format(total)} xe phù hợp`}
              </p>
            </div>
            <div className={styles.sortField}>
              <label htmlFor="catalog-sort">Sắp xếp</label>
              <Select id="catalog-sort" value={filters.sort} options={SORT_OPTIONS} onChange={(sort) => updateFilters({ sort })} />
            </div>
          </div>

          {chips.length > 0 && (
            <div className={styles.chips}>
              {chips.map(({ key, label, changes }) => (
                <button key={key} type="button" className={styles.chip} onClick={() => updateFilters(changes)} aria-label={`Bỏ lọc ${label}`}>
                  <span>{label}</span><CloseOutlined aria-hidden="true" />
                </button>
              ))}
              <button type="button" className={styles.textButton} onClick={() => writeParams({ sort: filters.sort })}>Xóa tất cả bộ lọc</button>
            </div>
          )}

          <div aria-busy={loading}>
            {loading ? (
              <div className={styles.grid} aria-hidden="true">
                {Array.from({ length: 3 }, (_, index) => (
                  <div className={styles.skeletonCard} key={index}>
                    <div className={styles.skeletonImage} />
                    <Skeleton title paragraph={{ rows: 2 }} />
                  </div>
                ))}
              </div>
            ) : error || items.length === 0 ? (
              <div className={styles.state}>
                <SearchOutlined className={styles.stateIcon} aria-hidden="true" />
                <h3>{error ? 'Không thể tải kho xe' : total > 0 ? 'Trang này không có xe' : 'Không tìm thấy xe phù hợp'}</h3>
                <p>{error || (total > 0 ? 'Quay về trang đầu để xem các xe phù hợp.' : chips.length ? 'Hãy thử bỏ bớt bộ lọc hoặc đổi từ khóa.' : 'Hiện kho xe chưa có xe đang bán.')}</p>
                {error && <button type="button" className={styles.primaryButton} onClick={retry}>Thử lại</button>}
                {!error && total > 0 && <button type="button" className={styles.primaryButton} onClick={() => showPage(1)}>Về trang đầu</button>}
              </div>
            ) : (
              <>
                <div className={styles.grid}>
                  {items.map((car) => <CarCard key={car.vehicleCode || car._id} car={car} />)}
                </div>
                {totalPages > 1 && (
                  <nav className={styles.pagination} aria-label="Trang kết quả tìm xe">
                    <Pagination current={page} pageSize={limit} total={total} onChange={showPage} showSizeChanger={false} showLessItems />
                  </nav>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
