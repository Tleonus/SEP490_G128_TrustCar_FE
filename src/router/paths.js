export const SELL_CAR_PATH = '/ban-xe'

export const ADMIN_PATHS = {
  // KAN-35: trang tổng quan hợp nhất. /admin/dashboard cũ chuyển hướng về đây.
  overview: '/admin/overview',
  inventory: '/admin/inventory',
  vehicleIntake: '/admin/vehicle-intake',
  editCar: (id) => `/admin/cars/${id}/edit`,
  inspection: '/admin/inspection',
  inspectionTemplates: '/admin/inspection/templates',
  inspectionDashboard: '/admin/inspection-dashboard',
  sales: '/admin/sales',
  sellRequests: '/admin/yeu-cau-ban',
  sellRequest: (code) => `/admin/yeu-cau-ban/${encodeURIComponent(code)}`,
  // Đơn khách mua xe (MANAGER + SALES_STAFF)
  purchases: '/admin/don-mua',
  purchase: (id) => `/admin/don-mua/${encodeURIComponent(id)}`,
  // Hộp thư chat tư vấn trực tuyến khách hàng <-> showroom (MANAGER + SALES_STAFF)
  liveChat: '/admin/tu-van',
  // KAN-22: quản lý lượt đặt cọc giữ xe (MANAGER + SALES_STAFF; hoàn cọc chỉ MANAGER)
  deposits: '/admin/deposits',
  baseSettings: '/admin/base-settings',
  cpoCertificates: '/admin/chung-nhan',
  // KAN-40: nhật ký hoạt động hệ thống (chỉ MANAGER)
  auditLogs: '/admin/nhat-ky',
  // KAN-93: quản lý nhân sự & gán nhiều vai trò (chỉ MANAGER)
  userManagement: '/admin/nguoi-dung',
  // KAN-96: dịch vụ showroom (CRUD + xem lịch)
  services: '/admin/dich-vu',
  // Quản lý Blog / Tin tức & đồng bộ API xe cũ
  blog: '/admin/tin-tuc',
  // Lãi suất các ngân hàng cho trang tính trả góp (chỉ MANAGER)
  loanSettings: '/admin/lai-suat-tra-gop',
}

