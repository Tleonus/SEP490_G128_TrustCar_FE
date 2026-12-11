import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import MainLayout from '../layouts/MainLayout'
import AdminLayout from '../layouts/AdminLayout'
import AdminRoute from './AdminRoute'
import AdminLanding from './AdminLanding'
import AdminOnlyRoute from './AdminOnlyRoute'
import StaffRoute from './StaffRoute'
import CertificateAccess from '../features/cpo-certificates/components/CertificateAccess'
import InspectionAccess from '../features/inspection/components/InspectionAccess'
import HomePage from '../pages/Home/HomePage'
import CarsPage from '../pages/Cars/CarsPage'
import CarDetailPage from '../pages/CarDetail/CarDetailPage'
import LoginPage from '../pages/Login/LoginPage'
import RegisterPage from '../pages/Register/RegisterPage'
import ForgotPasswordPage from '../pages/ForgotPassword/ForgotPasswordPage'
import ResetPasswordPage from '../pages/ResetPassword/ResetPasswordPage'
import ChangePasswordPage from '../pages/ChangePassword/ChangePasswordPage'
import CompleteProfilePage from '../pages/CompleteProfile/CompleteProfilePage'
import ContactPage from '../pages/Contact/ContactPage'
import NotFoundPage from '../pages/NotFound/NotFoundPage'
import AdminCarsPage from '../pages/Admin/AdminCarsPage'
import EditCarPage from '../pages/Admin/EditCarPage'
import { LoadingState } from '../components/common/StateBlock'
import PrivateRoute from './PrivateRoute'
import LegacyRedirect from './LegacyRedirect'
import { ADMIN_PATHS, SELL_CAR_PATH } from './paths'

const AdminVehicleIntakePage = lazy(() => import('../pages/Admin/AdminVehicleIntakePage.jsx'))
const AdminBaseSettingsPage = lazy(() => import('../pages/Admin/AdminBaseSettingsPage.jsx'))
const SalesCrmPage = lazy(() => import('../features/sales-crm/pages/SalesCrmPage.jsx'))
const ComparePage = lazy(() => import('../features/vehicle-compare/pages/ComparePage.jsx'))
const SavedCarsPage = lazy(() => import('../features/saved-cars/pages/SavedCarsPage.jsx'))
const CpoCertificatesPage = lazy(() => import('../features/cpo-certificates/pages/CpoCertificatesPage.jsx'))
const CpoCertificateDetailPage = lazy(() => import('../features/cpo-certificates/pages/CpoCertificateDetailPage.jsx'))
const InspectionQueuePage = lazy(() => import('../features/inspection/pages/InspectionQueuePage.jsx'))
const InspectionDetailPage = lazy(() => import('../features/inspection/pages/InspectionDetailPage.jsx'))
const InspectionTemplatesPage = lazy(() => import('../features/inspection/pages/InspectionTemplatesPage.jsx'))
// KAN-35: tổng quan điều hành (KPI, doanh thu, hoạt động gần đây)
const AdminDashboardPage = lazy(() => import('../features/admin-dashboard/pages/AdminDashboardPage.jsx'))
const MyVisitsPage = lazy(() => import('../features/test-drive-booking/pages/MyVisitsPage.jsx'))
const StaffVisitsPage = lazy(() => import('../features/test-drive-booking/pages/StaffVisitsPage.jsx'))
// KAN-25: hồ sơ cá nhân và cài đặt
const ProfilePage = lazy(() => import('../features/user-profile-settings/pages/ProfilePage.jsx'))
// KAN-40: nhật ký hoạt động hệ thống (chỉ ADMIN)
const AuditLogsPage = lazy(() => import('../features/audit-logs/pages/AuditLogsPage.jsx'))
// KAN-93: quản lý nhân sự & gán nhiều vai trò (chỉ ADMIN)
const UserManagementPage = lazy(() => import('../features/user-management/pages/UserManagementPage.jsx'))
// KAN-61: trang tính trả góp (công khai)
const InstallmentPage = lazy(() => import('../features/installment-calculator/pages/InstallmentPage.jsx'))
const AdminLoanSettingsPage = lazy(() => import('../features/installment-calculator/admin/AdminLoanSettingsPage.jsx'))
// Showroom 3D toàn màn hình (tải lười three.js, không có header/footer)
const Showroom3DPage = lazy(() => import('../features/showroom-3d/pages/Showroom3DPage.jsx'))
// KAN-99: thanh toán tiền cọc qua VNPay
const VnpayReturnPage = lazy(() => import('../features/deposits/pages/VnpayReturnPage.jsx'))
const DepositSuccessPage = lazy(() => import('../features/deposits/pages/DepositSuccessPage.jsx'))
const DepositCancelPage = lazy(() => import('../features/deposits/pages/DepositCancelPage.jsx'))
// KAN-22: đặt cọc giữ xe (trang riêng cho xe RESERVED, lịch sử của khách, quản lý cho nhân viên)
const CarDepositPage = lazy(() => import('../features/deposits/pages/CarDepositPage.jsx'))
const MyDepositsPage = lazy(() => import('../features/deposits/pages/MyDepositsPage.jsx'))
const AdminDepositsPage = lazy(() => import('../features/deposits/pages/AdminDepositsPage.jsx'))
// KAN-96: dịch vụ showroom (công khai + wizard đặt lịch + CRUD admin)
const ServicesPage = lazy(() => import('../features/services/pages/ServicesPage.jsx'))
const VerifyPage = lazy(() => import('../features/vehicle-history/pages/VerifyPage.jsx'))
const ServiceBookingPage = lazy(() => import('../features/services/pages/ServiceBookingPage.jsx'))
const AdminServicesPage = lazy(() => import('../features/services/pages/AdminServicesPage.jsx'))
// Blog / Tin tức công khai (/tin-tuc) và trang quản trị (/admin/tin-tuc)
const PublicBlogPage = lazy(() => import('../features/blog/pages/PublicBlogPage.jsx'))
const BlogDetailPage = lazy(() => import('../features/blog/pages/BlogDetailPage.jsx'))
const AdminBlogPage = lazy(() => import('../features/blog/pages/AdminBlogPage.jsx'))
const LiveSellCarPage = lazy(() => import('../features/sell-car/LiveSellCarPage.jsx'))
const SellRequestsPage = lazy(() => import('../features/sell-car/SellRequestsPage.jsx'))
// Hộp thư chat tư vấn trực tuyến khách hàng <-> nhân viên showroom
const AdminLiveChatPage = lazy(() => import('../features/live-chat/pages/AdminLiveChatPage.jsx'))
const MyLiveChatPage = lazy(() => import('../features/live-chat/pages/MyLiveChatPage.jsx'))

export default function AppRouter() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/xe" element={<CarsPage />} />
        <Route path="/xe/:stockCode" element={<CarDetailPage />} />
        {/* KAN-22: trang đặt cọc riêng. Cần vì /public/cars/:id chỉ trả xe AVAILABLE,
            nên khi xe RESERVED trang chi tiết không tải được còn trang này thì có. */}
        <Route
          path="/xe/:carKey/dat-coc"
          element={<Suspense fallback={<LoadingState />}><CarDepositPage /></Suspense>}
        />
        <Route
          path="/dat-coc-cua-toi"
          element={
            <PrivateRoute>
              <Suspense fallback={<LoadingState />}><MyDepositsPage /></Suspense>
            </PrivateRoute>
          }
        />
        <Route
          path="/xe-da-luu"
          element={
            <Suspense fallback={<LoadingState />}>
              <SavedCarsPage />
            </Suspense>
          }
        />
        <Route path="/installment" element={<Suspense fallback={<LoadingState />}><InstallmentPage /></Suspense>} />
        {/* KAN-99: 3 landing page khi khách quay lại từ VNPay */}
        <Route path="/dat-coc/vnpay-return" element={<Suspense fallback={<LoadingState />}><VnpayReturnPage /></Suspense>} />
        <Route path="/dat-coc/:id/thanh-cong" element={<Suspense fallback={<LoadingState />}><DepositSuccessPage /></Suspense>} />
        <Route path="/dat-coc/:id/da-huy" element={<Suspense fallback={<LoadingState />}><DepositCancelPage /></Suspense>} />
        <Route path="/dat-coc/:id/that-bai" element={<Suspense fallback={<LoadingState />}><DepositCancelPage /></Suspense>} />
        <Route path="/dat-coc/that-bai" element={<Suspense fallback={<LoadingState />}><DepositCancelPage /></Suspense>} />
        <Route path="/lien-he" element={<ContactPage />} />
        {/* Trang hộp thư chat tư vấn trực tuyến phía khách hàng (chỉ khi đã đăng nhập) */}
        <Route
          path="/tu-van-cua-toi"
          element={
            <PrivateRoute>
              <Suspense fallback={<LoadingState />}><MyLiveChatPage /></Suspense>
            </PrivateRoute>
          }
        />
        <Route path={SELL_CAR_PATH} element={<PrivateRoute><Suspense fallback={<LoadingState />}><LiveSellCarPage /></Suspense></PrivateRoute>} />
        {/* Blog / Tin tức công khai: ưu đãi showroom + tin xe cũ tổng hợp API */}
        <Route path="/tin-tuc" element={<Suspense fallback={<LoadingState />}><PublicBlogPage /></Suspense>} />
        <Route path="/tin-tuc/:slug" element={<Suspense fallback={<LoadingState />}><BlogDetailPage /></Suspense>} />
        {/* KAN-96: dịch vụ showroom công khai + wizard đặt lịch (yêu cầu đăng nhập) */}
        <Route path="/dich-vu" element={<Suspense fallback={<LoadingState />}><ServicesPage /></Suspense>} />
        <Route
          path="/dich-vu/dat/:serviceId"
          element={
            <PrivateRoute>
              <Suspense fallback={<LoadingState />}><ServiceBookingPage /></Suspense>
            </PrivateRoute>
          }
        />
        {/* KAN-98: trang xác thực chứng nhận khi khách quét mã QR trên báo cáo lịch sử xe */}
        <Route path="/verify/:hash" element={<Suspense fallback={<LoadingState />}><VerifyPage /></Suspense>} />
        <Route path="/dang-nhap" element={<LoginPage />} />
        <Route path="/dang-ky" element={<RegisterPage />} />
        <Route path="/quen-mat-khau" element={<ForgotPasswordPage />} />
        <Route path="/dat-lai-mat-khau" element={<ResetPasswordPage />} />
        {/* Link trong email đặt lại mật khẩu của BE dùng /reset-password */}
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/doi-mat-khau" element={<PrivateRoute><ChangePasswordPage /></PrivateRoute>} />
        <Route path="/hoan-tat-ho-so" element={<PrivateRoute><CompleteProfilePage /></PrivateRoute>} />
        {/* So sánh xe: công khai, khách chưa đăng nhập, khách hàng, nhân viên và admin đều dùng được */}
        <Route
          path="/so-sanh"
          element={
            <Suspense fallback={<LoadingState />}>
              <ComparePage />
            </Suspense>
          }
        />
        <Route
          path="/lich-hen"
          element={
            <PrivateRoute>
              <Suspense fallback={<LoadingState />}>
                <MyVisitsPage />
              </Suspense>
            </PrivateRoute>
          }
        />
        <Route
          path="/profile"
          element={<PrivateRoute><Suspense fallback={<LoadingState />}><ProfilePage /></Suspense></PrivateRoute>}
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route path="/showroom-3d" element={<Suspense fallback={<LoadingState />}><Showroom3DPage /></Suspense>} />
      <Route path="/quan-ly/nhap-xe" element={<LegacyRedirect to={ADMIN_PATHS.vehicleIntake} />} />
      <Route
        path="/admin"
        element={
          <AdminRoute>
            <AdminLayout />
          </AdminRoute>
        }
      >
        {/* Trang đích theo vai trò: kiểm định viên vào hàng chờ, còn lại vào tổng quan. */}
        <Route index element={<AdminLanding />} />
        {/* KAN-35: trang tổng quan hợp nhất cho nhân viên showroom. */}
        <Route path="overview" element={<StaffRoute><Suspense fallback={<LoadingState />}><AdminDashboardPage /></Suspense></StaffRoute>} />
        {/* Đường dẫn cũ của KAN-35: giữ để link đã chia sẻ không chết. */}
        <Route path="dashboard" element={<LegacyRedirect to={ADMIN_PATHS.overview} />} />
        <Route path="inventory" element={<StaffRoute><AdminCarsPage /></StaffRoute>} />
        <Route path="cars/:id/edit" element={<StaffRoute><EditCarPage /></StaffRoute>} />
        {/* Quản lý bán hàng & chốt đơn (KAN-18): ADMIN, SALES_STAFF */}
        <Route path="sales" element={<StaffRoute><Suspense fallback={<LoadingState />}><SalesCrmPage /></Suspense></StaffRoute>} />
        <Route path="yeu-cau-ban" element={<StaffRoute><Suspense fallback={<LoadingState />}><SellRequestsPage /></Suspense></StaffRoute>} />
        <Route path="yeu-cau-ban/:requestCode" element={<StaffRoute><Suspense fallback={<LoadingState />}><SellRequestsPage /></Suspense></StaffRoute>} />
        {/* Hộp thư chat tư vấn trực tuyến (real-time Socket.IO): ADMIN, SALES_STAFF */}
        <Route path="tu-van" element={<StaffRoute><Suspense fallback={<LoadingState />}><AdminLiveChatPage /></Suspense></StaffRoute>} />
        {/* KAN-22: quản lý đặt cọc. BE cho ADMIN + SALES_STAFF đọc/xác nhận;
            riêng hoàn cọc là ADMIN — nút đó AdminDepositsPage tự ẩn theo roleName. */}
        <Route path="deposits" element={<StaffRoute><Suspense fallback={<LoadingState />}><AdminDepositsPage /></Suspense></StaffRoute>} />
        <Route path="vehicle-intake" element={<StaffRoute><Suspense fallback={<LoadingState />}><AdminVehicleIntakePage /></Suspense></StaffRoute>} />
        <Route path="base-settings" element={<Suspense fallback={<LoadingState />}><AdminBaseSettingsPage /></Suspense>} />
        <Route path="inspection-dashboard" element={<Navigate to={ADMIN_PATHS.cpoCertificates} replace />} />
        {/* Kiểm định xe và soạn mẫu: chỉ kiểm định viên (guard theo quyền inspection:read). */}
        <Route
          path="inspection"
          element={<InspectionAccess><Suspense fallback={<LoadingState />}><InspectionQueuePage /></Suspense></InspectionAccess>}
        />
        <Route
          path="inspection/:carId"
          element={<InspectionAccess><Suspense fallback={<LoadingState />}><InspectionDetailPage /></Suspense></InspectionAccess>}
        />
        <Route
          path="inspection/records/:inspectionId"
          element={<InspectionAccess><Suspense fallback={<LoadingState />}><InspectionDetailPage /></Suspense></InspectionAccess>}
        />
        <Route
          path="inspection/templates"
          element={<InspectionAccess><Suspense fallback={<LoadingState />}><InspectionTemplatesPage /></Suspense></InspectionAccess>}
        />
        <Route path="approval" element={<Navigate to={ADMIN_PATHS.cpoCertificates} replace />} />
        {/* Nhật ký hoạt động (KAN-40): chỉ ADMIN. Backend vẫn kiểm quyền cuối cùng. */}
        <Route
          path="nhat-ky"
          element={
            <AdminOnlyRoute>
              <Suspense fallback={<LoadingState />}><AuditLogsPage /></Suspense>
            </AdminOnlyRoute>
          }
        />
        {/* Lãi suất trả góp (ngân hàng, lãi ưu đãi/thả nổi): chỉ ADMIN; BE PUT /settings/loan cũng chỉ ADMIN. */}
        <Route
          path="lai-suat-tra-gop"
          element={
            <AdminOnlyRoute>
              <Suspense fallback={<LoadingState />}><AdminLoanSettingsPage /></Suspense>
            </AdminOnlyRoute>
          }
        />
        {/* Quản lý người dùng & gán nhiều vai trò (KAN-93): chỉ ADMIN. */}
        <Route
          path="nguoi-dung"
          element={
            <AdminOnlyRoute>
              <Suspense fallback={<LoadingState />}><UserManagementPage /></Suspense>
            </AdminOnlyRoute>
          }
        />
        <Route path="kho-xe" element={<LegacyRedirect to={ADMIN_PATHS.inventory} />} />
        {/* Ba vai trò nội bộ xem chứng nhận khi có quyền đọc kiểm định. */}
        <Route
          path="chung-nhan"
          element={<CertificateAccess><Suspense fallback={<LoadingState />}><CpoCertificatesPage /></Suspense></CertificateAccess>}
        />
        <Route
          path="chung-nhan/:carId"
          element={<CertificateAccess><Suspense fallback={<LoadingState />}><CpoCertificateDetailPage /></Suspense></CertificateAccess>}
        />
        {/* Lịch lái thử: AdminRoute chỉ cho ADMIN, SALES_STAFF; BE kiểm quyền appointment:* */}
        <Route
          path="lich-lai-thu"
          element={<StaffRoute><Suspense fallback={<LoadingState />}><StaffVisitsPage /></Suspense></StaffRoute>}
        />
        {/* KAN-96: CRUD dịch vụ showroom. Trong AdminRoute (ADMIN + SALES_STAFF đọc được).
            Backend tự kiểm quyền service:write cho POST/PUT/DELETE, SALES_STAFF chỉ đọc. */}
        <Route
          path="dich-vu"
          element={<StaffRoute><Suspense fallback={<LoadingState />}><AdminServicesPage /></Suspense></StaffRoute>}
        />
        {/* Quản lý Blog / Tin tức & đồng bộ API xe cũ (ADMIN + SALES_STAFF) */}
        <Route
          path="tin-tuc"
          element={<StaffRoute><Suspense fallback={<LoadingState />}><AdminBlogPage /></Suspense></StaffRoute>}
        />
        {/* Route admin không tồn tại: hiện 404 trong AdminLayout thay vì vùng nội dung trống */}
        <Route
          path="*"
          element={<NotFoundPage homePath={ADMIN_PATHS.overview} homeLabel="Về trang tổng quan" suggestions={[]} />}
        />
      </Route>
    </Routes>
  )
}
