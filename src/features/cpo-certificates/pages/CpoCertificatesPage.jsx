import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button, Empty, Grid, Pagination, Skeleton } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import CertificateListToolbar from '../components/CertificateListToolbar'
import CertificateListResults from '../components/CertificateListResults'
import CertificateQrModal from '../components/CertificateQrModal'
import CertificateErrorState from '../components/CertificateErrorState'
import { useCertificateList } from '../hooks/useCertificateQueries'
import { applyCertificateListChanges, parseCertificateListParams } from '../utils/certificateListParams'
import styles from '../styles/CpoCertificatesPage.module.css'
import workspace from '../../../components/common/CpoWorkspace.module.css'

export default function CpoCertificatesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const query = useMemo(() => parseCertificateListParams(searchParams), [searchParams])
  const { data, loading, error, reload } = useCertificateList(query)
  const { md } = Grid.useBreakpoint()
  const [qrTarget, setQrTarget] = useState(null)

  const updateParams = (changes) => setSearchParams(applyCertificateListChanges(searchParams, changes))
  const filtered = Boolean(query.search || query.status || query.issuedFrom || query.issuedTo)

  return (
    <div className={workspace.page}>
      <header className={workspace.header}>
        <div>
          <h1 className={workspace.title}>Chứng nhận CPO</h1>
          <p className={workspace.description}>Tra cứu báo cáo, tải PDF và in tem xác minh.</p>
        </div>
        {!error && <Button icon={<ReloadOutlined />} onClick={reload} loading={loading}>Tải lại</Button>}
      </header>

      <section className={`${workspace.surface} ${styles.listSurface}`} aria-label="Danh sách chứng nhận" aria-busy={loading}>
        <CertificateListToolbar query={query} onChange={updateParams} />
        {!error && (
          <p className={`${workspace.count} ${styles.count}`} role="status">
            {loading ? 'Đang tải…' : `${data?.total ?? 0} chứng nhận`}
          </p>
        )}

        {loading && (
          <div className={workspace.skeleton} aria-label="Đang tải danh sách chứng nhận">
            {[0, 1, 2].map((key) => <Skeleton key={key} active paragraph={{ rows: 1 }} />)}
          </div>
        )}
        {!loading && error && <CertificateErrorState error={error} onRetry={reload} />}
        {!loading && !error && data?.items.length === 0 && (
          <Empty className={workspace.empty} image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={filtered ? 'Không có chứng nhận khớp bộ lọc.' : 'Chưa có chứng nhận CPO nào được cấp.'} />
        )}
        {!loading && !error && data?.items.length > 0 && (
          <>
            <CertificateListResults items={data.items} onShowQr={setQrTarget} />
            {data.total > data.limit && (
              <div className={workspace.pagination}>
                <Pagination current={data.page} pageSize={data.limit} total={data.total} showSizeChanger={false}
                  size={md ? 'default' : 'small'} onChange={(page) => updateParams({ page })} />
              </div>
            )}
          </>
        )}
      </section>

      <CertificateQrModal certificate={qrTarget} onClose={() => setQrTarget(null)} />
    </div>
  )
}
