import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ConfigProvider, Dropdown, theme } from 'antd'
import {
  CalendarOutlined,
  ClockCircleOutlined,
  CustomerServiceOutlined,
  DownOutlined,
  HistoryOutlined,
  HomeOutlined,
  InboxOutlined,
  KeyOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  ReadOutlined,
  SafetyCertificateOutlined,
  ShoppingCartOutlined,
  TeamOutlined,
  ToolOutlined,
  WalletOutlined,
} from '@ant-design/icons'
import { useInspectionSession } from '../features/inspection/hooks/useInspectionAccess'
import Icon from '../features/vehicle-intake/components/VehicleIntakeIcon'
import { useAuthStore } from '../store/useAuthStore'
import { ADMIN_PATHS } from '../router/paths'
import { ADMIN_AREA_ROLES, DESK_ROLES, ROLES, ROLE_LABELS, SELL_REQUEST_ROLES } from '../constants/roles'
import { isDeliveryOnly, rolesOf } from '../utils/roles'
import logo from '../assets/logo-transparent.png'
import styles from './AdminLayout.module.css'

const SIDEBAR_STORAGE_KEY = 'trustcar_admin_sidebar_hidden'
const GROUPS_STORAGE_KEY = 'trustcar_admin_collapsed_groups'

function readStoredBool(key, fallback = false) {
  try {
    const val = localStorage.getItem(key)
    return val === null ? fallback : val === 'true'
  } catch {
    return fallback
  }
}

function readStoredGroups() {
  try {
    const raw = localStorage.getItem(GROUPS_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

// Đã rà soát & gộp các mục trùng luồng để thanh điều hướng gọn gàng (giữ nguyên toàn bộ route cũ):
// - "Nhập xe vào kho" gộp trong "Quản lý kho xe" (đã có nút + Nhập xe & Thẩm định)
// - "Mẫu kiểm định" gộp trong "Kiểm định xe" (có nút mở Mẫu kiểm định ngay đầu trang)
// - "Lãi suất trả góp" gộp trong "Cấu hình showroom" (có thanh chuyển tab đầu trang)

/**
 * Tách bạch nghiệp vụ giữa 3 vai trò nội bộ. Mỗi mục menu khai báo những vai trò
 * được phép thấy nó; backend vẫn là nơi kiểm quyền cuối cùng (đây chỉ là UI).
 *
 *  - desk       : nhân viên bán hàng + quản trị — kho xe, CRM, cọc, lịch hẹn, nội dung
 *  - inspection : kiểm định viên + quản trị — hàng chờ, biên bản, chứng nhận CPO
 *  - shared     : cả 3 đều xem được (chứng nhận CPO ở mức đọc)
 *  - sellRequest: như shared, thêm nhân viên giao nhận (hồ sơ bán xe)
 *  - admin      : chỉ quản lý
 */
const NAV_ROLES = {
  desk: DESK_ROLES,
  inspection: [ROLES.MANAGER, ROLES.INSPECTOR_STAFF],
  shared: ADMIN_AREA_ROLES,
  sellRequest: SELL_REQUEST_ROLES,
  admin: [ROLES.MANAGER],
}

const NAV_GROUPS = [
  {
    key: 'executive',
    title: 'Điều hành & Phân tích',
    items: [
      {
        to: ADMIN_PATHS.overview,
        label: 'Tổng quan kinh doanh',
        shortLabel: 'Tổng quan',
        icon: 'chart',
        groupLabel: 'ĐIỀU HÀNH',
        roles: NAV_ROLES.desk,
      },
    ],
  },
  {
    key: 'inventory-cpo',
    title: 'Kho xe & Chuẩn CPO',
    items: [
      {
        to: ADMIN_PATHS.inventory,
        matchPaths: [ADMIN_PATHS.inventory, ADMIN_PATHS.vehicleIntake, '/admin/cars'],
        label: 'Quản lý kho xe',
        shortLabel: 'Kho xe',
        icon: 'car',
        groupLabel: 'KHO & CPO',
        roles: NAV_ROLES.desk,
      },
      {
        to: ADMIN_PATHS.inspection,
        matchPaths: [ADMIN_PATHS.inspection, ADMIN_PATHS.inspectionTemplates],
        label: 'Kiểm định xe',
        shortLabel: 'Kiểm định',
        icon: 'shield',
        groupLabel: 'KHO & CPO',
        roles: NAV_ROLES.inspection,
      },
      {
        to: ADMIN_PATHS.cpoCertificates,
        label: 'Chứng nhận CPO',
        shortLabel: 'Chứng nhận',
        iconNode: <SafetyCertificateOutlined />,
        groupLabel: 'KHO & CPO',
        roles: NAV_ROLES.shared,
      },
    ],
  },
  {
    key: 'commercial',
    title: 'Kinh doanh & Nội dung',
    items: [
      {
        to: ADMIN_PATHS.sales,
        label: 'Quản lý bán hàng',
        shortLabel: 'Bán hàng',
        icon: 'sales',
        groupLabel: 'KINH DOANH',
        roles: NAV_ROLES.desk,
      },
      {
        to: ADMIN_PATHS.purchases,
        label: 'Đơn mua xe',
        shortLabel: 'Đơn mua',
        iconNode: <ShoppingCartOutlined />,
        groupLabel: 'KINH DOANH',
        roles: NAV_ROLES.desk,
      },
      {
        to: ADMIN_PATHS.sellRequests,
        label: 'Yêu cầu bán xe',
        shortLabel: 'Yêu cầu bán',
        iconNode: <InboxOutlined />,
        groupLabel: 'KINH DOANH',
        roles: NAV_ROLES.sellRequest,
      },
      {
        to: ADMIN_PATHS.liveChat,
        label: 'Chat tư vấn trực tuyến',
        shortLabel: 'Chat tư vấn',
        iconNode: <CustomerServiceOutlined />,
        groupLabel: 'KINH DOANH',
        roles: NAV_ROLES.desk,
      },
      {
        to: ADMIN_PATHS.deposits,
        label: 'Quản lý đặt cọc',
        shortLabel: 'Đặt cọc',
        iconNode: <WalletOutlined />,
        groupLabel: 'KINH DOANH',
        roles: NAV_ROLES.desk,
      },
      {
        to: '/admin/lich-lai-thu',
        label: 'Lịch lái thử',
        shortLabel: 'Lịch lái thử',
        iconNode: <CalendarOutlined />,
        groupLabel: 'KINH DOANH',
        roles: NAV_ROLES.desk,
      },
      {
        to: ADMIN_PATHS.services,
        label: 'Dịch vụ showroom',
        shortLabel: 'Dịch vụ',
        iconNode: <ToolOutlined />,
        groupLabel: 'DỊCH VỤ',
        roles: NAV_ROLES.desk,
      },
      {
        to: ADMIN_PATHS.blog,
        label: 'Quản lý Blog & Tin tức',
        shortLabel: 'Tin tức',
        iconNode: <ReadOutlined />,
        groupLabel: 'NỘI DUNG',
        roles: NAV_ROLES.desk,
      },
    ],
  },
  {
    key: 'system',
    title: 'Hệ thống & Bảo mật',
    items: [
      {
        to: ADMIN_PATHS.baseSettings,
        matchPaths: [ADMIN_PATHS.baseSettings, ADMIN_PATHS.loanSettings],
        label: 'Cấu hình showroom',
        shortLabel: 'Cấu hình',
        icon: 'settings',
        groupLabel: 'HỆ THỐNG',
        roles: NAV_ROLES.admin,
      },
      {
        to: ADMIN_PATHS.userManagement,
        label: 'Quản lý người dùng',
        shortLabel: 'Nhân sự',
        iconNode: <TeamOutlined />,
        groupLabel: 'HỆ THỐNG',
        roles: NAV_ROLES.admin,
      },
      {
        to: ADMIN_PATHS.auditLogs,
        label: 'Nhật ký hoạt động',
        shortLabel: 'Nhật ký',
        iconNode: <HistoryOutlined />,
        groupLabel: 'BẢO MẬT',
        roles: NAV_ROLES.admin,
      },
    ],
  },
]

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items)

function itemMatchesPath(item, pathname) {
  const candidates = item.matchPaths || [item.to]
  return candidates.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

function resolveCurrentPage(pathname) {
  return ALL_NAV_ITEMS.find((item) => itemMatchesPath(item, pathname)) || null
}

const ADMIN_ANTD_THEME = {
  algorithm: theme.defaultAlgorithm,
  token: {
    colorPrimary: '#13315c',
    colorInfo: '#13315c',
    colorSuccess: '#0f766e',
    colorWarning: '#b45309',
    colorError: '#b91c1c',
    colorText: '#0f2137',
    colorTextSecondary: '#475569',
    colorBorder: '#d5e0ee',
    colorBorderSecondary: '#e5edf7',
    colorBgContainer: '#ffffff',
    colorBgLayout: '#f1f5fb',
    borderRadius: 10,
    borderRadiusLG: 14,
    fontFamily: "'Plus Jakarta Sans', 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    fontSize: 14,
    controlHeight: 40,
    controlHeightLG: 44,
    controlHeightSM: 32,
  },
  components: {
    Button: {
      fontWeight: 600,
      primaryColor: '#ffffff',
      primaryShadow: '0 3px 0 #061121, 0 8px 16px rgba(11, 31, 58, 0.26)',
    },
    Table: {
      headerBg: '#f6f9fd',
      headerColor: '#475569',
      headerSplitColor: 'transparent',
      rowHoverBg: '#f2f7ff',
      borderColor: '#e8eef7',
      cellPaddingBlock: 14,
      cellPaddingInline: 16,
    },
    Card: {
      headerFontSize: 16,
      paddingLG: 22,
    },
    Tabs: {
      itemSelectedColor: '#1d4ed8',
      inkBarColor: '#1d4ed8',
      itemHoverColor: '#1e40af',
      titleFontSize: 14,
    },
    Modal: {
      borderRadiusLG: 16,
    },
  },
}

function formatRealtimeClock(date) {
  const pad = (n) => String(n).padStart(2, '0')
  const hours = pad(date.getHours())
  const minutes = pad(date.getMinutes())
  const day = pad(date.getDate())
  const month = pad(date.getMonth() + 1)
  const year = date.getFullYear()
  return `${hours}:${minutes} ${day}/${month}/${year}`
}

export default function AdminLayout() {
  const user = useAuthStore((state) => state.user)
  const inspectionAccess = useInspectionSession(user)
  const logout = useAuthStore((state) => state.logout)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [now, setNow] = useState(() => new Date())
  const [sidebarHidden, setSidebarHidden] = useState(() => readStoredBool(SIDEBAR_STORAGE_KEY, false))
  const [collapsedGroups, setCollapsedGroups] = useState(() => readStoredGroups())

  // Khu quản trị luôn dùng giao diện sáng chuẩn Studio; ép data-theme="light" trên <html>
  // để mọi Modal/Drawer/Popover render qua Portal ra ngoài .app-shell không bị dính chữ trắng của dark mode.
  useEffect(() => {
    const html = document.documentElement
    const previousTheme = html.getAttribute('data-theme')
    html.setAttribute('data-theme', 'light')
    return () => {
      if (previousTheme) html.setAttribute('data-theme', previousTheme)
    }
  }, [])

  // Đồng hồ thời gian thực trên thanh Topbar
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  function toggleSidebar() {
    setSidebarHidden((prev) => {
      const next = !prev
      try { localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next)) } catch { /* ignore */ }
      return next
    })
  }

  function toggleGroup(groupKey) {
    setCollapsedGroups((prev) => {
      const next = { ...prev, [groupKey]: !prev[groupKey] }
      try { localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(next)) } catch { /* ignore */ }
      return next
    })
  }

  const currentPage = resolveCurrentPage(pathname)
  const displayName = user?.fullName || user?.email || 'Tài khoản quản lý'
  const userRoles = rolesOf(user)
  const isAdmin = userRoles.includes(ROLES.MANAGER)
  // Hiển thị đủ vai trò của tài khoản kiêm nhiệm, không chỉ vai trò chính.
  const roleLabel = userRoles.map((role) => ROLE_LABELS[role]).filter(Boolean).join(' · ')
    || 'Nhân viên'
  const isInspectionCrew = userRoles.includes(ROLES.INSPECTOR_STAFF) && !userRoles.includes(ROLES.SALES_STAFF)
  const workspaceEyebrow = isAdmin
    ? 'MANAGER WORKSPACE'
    : isInspectionCrew ? 'INSPECTION WORKSPACE' : isDeliveryOnly(user) ? 'DELIVERY WORKSPACE' : 'SALES WORKSPACE'
  const initials = displayName.trim().split(/\s+/).slice(-2).map((part) => part[0]).join('').toUpperCase()

  async function handleLogout() {
    await logout()
    navigate('/', { replace: true })
  }

  const accountItems = [
    { key: 'home', label: <Link to="/">Về trang chủ khách</Link>, icon: <HomeOutlined /> },
    { key: 'password', label: <Link to="/doi-mat-khau">Đổi mật khẩu</Link>, icon: <KeyOutlined /> },
    { type: 'divider' },
    { key: 'logout', label: 'Đăng xuất', icon: <LogoutOutlined />, danger: true, onClick: handleLogout },
  ]

  return (
    <ConfigProvider theme={ADMIN_ANTD_THEME}>
      <div className={`${styles['app-shell']} ${sidebarHidden ? styles['sidebar-hidden'] : ''}`}>
        <aside className={styles.sidebar} aria-hidden={sidebarHidden}>
          <div className={styles['sidebar-top']}>
            <button
              type="button"
              className={styles['sidebar-close-btn']}
              onClick={toggleSidebar}
              title="Ẩn thanh điều hướng"
              aria-label="Ẩn thanh điều hướng"
            >
              <MenuFoldOutlined />
            </button>
            <Link to={ADMIN_PATHS.overview} className={styles['brand-lockup']} aria-label="TrustCar - Tổng quan">
              <img src={logo} alt="TrustCar" className={styles['brand-logo']} />
            </Link>
            <div className={styles['workspace-badge']}>
              <span className={styles['workspace-dot']} aria-hidden="true" />
              <span>TRUSTCAR STUDIO · CPO</span>
            </div>
          </div>

          <nav className={styles['main-nav']} aria-label="Điều hướng quản lý">
            {NAV_GROUPS.map((group) => {
              const visibleItems = group.items.filter((item) => {
                // 1) Vai trò quyết định mục menu có thuộc không gian làm việc này không.
                if (item.roles && !item.roles.some((role) => userRoles.includes(role))) return false
                // 2) Quyền chi tiết (từ /auth/me) quyết định có được mở hay không.
                if (item.to === ADMIN_PATHS.inspection) return inspectionAccess.read
                if (item.to === ADMIN_PATHS.cpoCertificates) return inspectionAccess.certificates
                return true
              })
              if (visibleItems.length === 0) return null
              const isCollapsed = Boolean(collapsedGroups[group.key])
              const hasActiveItem = visibleItems.some((item) => itemMatchesPath(item, pathname))

              return (
                <div key={group.key} className={styles['nav-group']}>
                  <button
                    type="button"
                    className={`${styles['workspace-label-btn']} ${hasActiveItem && isCollapsed ? styles['group-has-active'] : ''}`}
                    onClick={() => toggleGroup(group.key)}
                    aria-expanded={!isCollapsed}
                  >
                    <span className={styles['workspace-label-text']}>{group.title}</span>
                    <span className={styles['group-meta']}>
                      {isCollapsed && <span className={styles['group-count']}>{visibleItems.length}</span>}
                      <DownOutlined
                        className={`${styles['group-chevron']} ${isCollapsed ? styles['group-chevron-collapsed'] : ''}`}
                        aria-hidden="true"
                      />
                    </span>
                  </button>

                  {!isCollapsed && (
                    <div className={styles['nav-group-items']}>
                      {visibleItems.map((item) => {
                        const isItemActive = itemMatchesPath(item, pathname)
                        return (
                          <NavLink
                            key={item.to}
                            to={item.to}
                            title={item.label}
                            aria-label={item.label}
                            className={() => (isItemActive ? styles.active : undefined)}
                          >
                            <span className={styles['nav-icon']} aria-hidden="true">
                              {item.iconNode ?? <Icon name={item.icon} size={18} />}
                            </span>
                            <span className={styles['nav-label']}>{item.label}</span>
                          </NavLink>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </nav>

          <div className={styles['sidebar-bottom']}>
            <Link to="/lien-he" className={styles['help-card']}>
              <div className={styles['help-icon']}><Icon name="info" size={17} /></div>
              <div>
                <strong>Trung tâm hỗ trợ</strong>
                <span>Quy trình &amp; kỹ thuật CPO</span>
              </div>
              <Icon name="chevron" size={16} />
            </Link>
            <div className={styles['profile-row']}>
              <div className={styles.avatar}>{initials}</div>
              <div className={styles['profile-copy']}>
                <strong>{displayName}</strong>
                <span>{roleLabel}</span>
              </div>
            </div>
          </div>
        </aside>

        <div className={styles['main-content']}>
          <header className={styles.topbar}>
            <div className={styles.breadcrumbs}>
              <button
                type="button"
                className={styles['sidebar-toggle-btn']}
                onClick={toggleSidebar}
                title={sidebarHidden ? 'Hiện thanh điều hướng' : 'Ẩn thanh điều hướng'}
                aria-label={sidebarHidden ? 'Hiện thanh điều hướng' : 'Ẩn thanh điều hướng'}
                aria-expanded={!sidebarHidden}
              >
                {sidebarHidden ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              </button>

              <div className={styles['topbar-icon']} aria-hidden="true">
                {currentPage?.iconNode ?? <Icon name={currentPage?.icon || 'chart'} size={20} />}
              </div>
              <div className={styles['breadcrumb-copy']}>
                <div className={styles['breadcrumb-eyebrow']}>
                  <span className={styles['live-dot']} aria-hidden="true" />
                  <span>{workspaceEyebrow}</span>
                  <span className={styles['breadcrumb-sep']} aria-hidden="true">·</span>
                  <span>{currentPage?.groupLabel || 'HỆ THỐNG CPO'}</span>
                </div>
                <strong className={styles['breadcrumb-title']}>
                  Trung tâm quản trị showroom TrustCar
                </strong>
              </div>
            </div>

            <div className={styles['topbar-actions']}>
              <div className={styles['clock-widget']} aria-label="Thời gian cập nhật hệ thống">
                <span className={styles['clock-label']}>
                  <ClockCircleOutlined aria-hidden="true" /> Cập nhật
                </span>
                <time className={styles['clock-time']} dateTime={now.toISOString()}>
                  {formatRealtimeClock(now)}
                </time>
              </div>
              <Link to="/" className={styles['storefront-link']} title="Về trang chủ khách hàng" aria-label="Về trang chủ">
                <HomeOutlined aria-hidden="true" />
                <span>Trang chủ</span>
              </Link>
              <Dropdown menu={{ items: accountItems }} trigger={['click']} placement="bottomRight">
                <button type="button" className={styles['account-button']} aria-label="Mở menu tài khoản">
                  <span className={styles.avatar}>{initials}</span>
                  <span className={styles['account-meta']}>
                    <span className={styles['account-name']}>{displayName}</span>
                    <span className={styles['account-sub']}>{roleLabel}</span>
                  </span>
                  <span className={styles['account-chevron']} aria-hidden="true">
                    <Icon name="chevron" size={13} />
                  </span>
                </button>
              </Dropdown>
            </div>
          </header>

          <main id="management-content" className={styles.content} key={pathname}>
            <Outlet context={inspectionAccess} />
          </main>
        </div>
      </div>
    </ConfigProvider>
  )
}
