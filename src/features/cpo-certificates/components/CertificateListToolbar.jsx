import { useEffect, useState } from 'react'
import { Button, Input, Select } from 'antd'
import { ClearOutlined, SearchOutlined } from '@ant-design/icons'
import { useDebounce } from '../../../hooks/useDebounce'
import { CERT_SORT_OPTIONS, CERT_STATUS_FILTER_OPTIONS, DEFAULT_CERT_SORT } from '../constants/cpoCertificateConstants'
import styles from '../styles/CpoCertificatesPage.module.css'
import workspace from '../../../components/common/CpoWorkspace.module.css'

/**
 * Tìm kiếm (mã CPO, mã xe, hãng, dòng), lọc trạng thái + ngày cấp, sắp xếp.
 * Mọi giá trị đọc/ghi qua URL bởi trang cha (onChange nhận khoá URL: q, status, from, to, sort).
 *
 * @param {{ query: ReturnType<import('../utils/certificateListParams').parseCertificateListParams>, onChange: (changes: object) => void }} props
 */
export default function CertificateListToolbar({ query, onChange }) {
  const [keyword, setKeyword] = useState(query.search)
  const debounced = useDebounce(keyword, 400)

  // Đồng bộ ô tìm kiếm khi URL đổi từ bên ngoài (nút Back, Xoá bộ lọc).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setKeyword(query.search)
  }, [query.search])

  useEffect(() => {
    if (debounced.trim() !== query.search) onChange({ q: debounced.trim() })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced])

  const hasFilters = Boolean(query.search || query.status || query.issuedFrom || query.issuedTo || query.sort !== DEFAULT_CERT_SORT)

  return (
    <div className={styles.toolbar}>
      <div className={styles.quickFilters}>
        <div className={workspace.field}>
          <label htmlFor="certificate-search">Tìm chứng nhận</label>
          <Input id="certificate-search" placeholder="Mã CPO, mã xe hoặc tên xe" prefix={<SearchOutlined />}
            value={keyword} onChange={(event) => setKeyword(event.target.value)} allowClear maxLength={100} />
        </div>
        <div className={workspace.field}>
          <label htmlFor="certificate-status">Trạng thái xe</label>
          <Select id="certificate-status" placeholder="Tất cả" value={query.status || undefined}
            onChange={(value) => onChange({ status: value })} options={CERT_STATUS_FILTER_OPTIONS} allowClear />
        </div>
      </div>
      <details className={styles.extraFilters}>
        <summary>Ngày cấp và sắp xếp</summary>
        <div className={styles.dateFilters}>
          <div className={workspace.field}>
            <label htmlFor="certificate-date-from">Từ ngày</label>
            <Input id="certificate-date-from" type="date" value={query.issuedFrom} max={query.issuedTo || undefined}
              onChange={(event) => onChange({ from: event.target.value })} />
          </div>
          <div className={workspace.field}>
            <label htmlFor="certificate-date-to">Đến ngày</label>
            <Input id="certificate-date-to" type="date" value={query.issuedTo} min={query.issuedFrom || undefined}
              onChange={(event) => onChange({ to: event.target.value })} />
          </div>
          <div className={workspace.field}>
            <label htmlFor="certificate-sort">Sắp xếp</label>
            <Select id="certificate-sort" value={query.sort} onChange={(value) => onChange({ sort: value })} options={CERT_SORT_OPTIONS} />
          </div>
        </div>
      </details>
      {hasFilters && <Button icon={<ClearOutlined />} className={styles.clearFilters} onClick={() => {
        setKeyword('')
        onChange({ q: '', status: '', from: '', to: '', sort: DEFAULT_CERT_SORT })
      }}>Xóa bộ lọc</Button>}
    </div>
  )
}
