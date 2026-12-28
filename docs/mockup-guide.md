# Hướng dẫn mockup giao diện TrustCar

File demo: [`mockup.html`](./mockup.html)

## Mục đích

Mockup gom các màn tiêu biểu của TrustCar thành một bản duyệt giao diện trước khi triển khai hoặc chỉnh sửa UI. Có thể mở trực tiếp `docs/mockup.html` bằng trình duyệt; không cần chạy Vite, kết nối API hay đăng nhập.

1. Chọn một màn ở thanh điều hướng bên trái.
2. Chuyển Desktop/Mobile để xem bố cục; bật Wireframe khi muốn tập trung vào cấu trúc thay vì màu và ảnh.
3. Mở phần mô tả của màn để xem mục tiêu, thành phần và hành vi dự kiến.
4. Chọn **In màn này** hoặc **In toàn bộ**, rồi chọn **Save as PDF/Lưu thành PDF** trong hộp thoại in. Trong demo, `Ctrl+P` cũng mở bản in của màn hiện tại.

Mockup dùng dữ liệu giả và ảnh xe sẵn có trong repo để minh họa bố cục. Đây là đề xuất mẫu giao diện, không phải đặc tả nghiệp vụ đầy đủ, dữ liệu sản phẩm thật, hay cam kết về nội dung cuối cùng.

## Danh sách màn hình

| Mã | Màn hình / route | Vai trò | Mục tiêu và thành phần chính | Hành động / trạng thái tiêu biểu |
| --- | --- | --- | --- | --- |
| UI-01 | Trang chủ `/` | Mọi người | Hero giới thiệu xe CPO, tìm xe nhanh, xe nổi bật và quy trình mua xe. | Tìm xe, mở chi tiết một xe. |
| UI-02 | Danh sách xe `/xe` | Mọi người | Tìm kiếm theo tên/kiểu dáng/mã, lọc hãng và giá, sắp xếp, lưới xe. | Áp dụng/xóa lọc; có kết quả hoặc không có xe phù hợp. |
| UI-03 | Chi tiết xe `/xe/:stockCode` | Mọi người | Ảnh, thông số, chứng nhận CPO, giá và liên hệ. | Lưu xe, so sánh, đặt lái thử; xe đang mở bán. |
| UI-04 | So sánh xe `/so-sanh` | Mọi người | Bảng thông số song song và điểm khác biệt. | Đổi/bỏ xe, xem chi tiết xe được chọn. |
| UI-05 | Đặt lịch lái thử — nội dung modal từ UI-03 | Khách đăng nhập | Ngày/khung giờ, thông tin liên hệ và xác nhận; trình bày thành trang riêng để chụp tài liệu. | Chọn ngày/giờ còn chỗ; xác nhận để xem màn thành công mẫu. |
| UI-06 | Lịch hẹn của tôi `/lich-hen` | Khách đăng nhập | Thời gian, xe đã hẹn và thông tin cuộc hẹn. | Xem/đổi/hủy lịch; chờ xác nhận hoặc đã xác nhận. |
| UI-07 | Xe đã lưu `/xe-da-luu` | Khách, khách đăng nhập | Danh sách yêu thích và thông tin giá. | Mở xe, bỏ lưu; có xe đã lưu hoặc danh sách trống. |
| UI-08 | Tính trả góp `/installment` | Mọi người | Giá xe, tiền trả trước, thời hạn và kết quả ước tính. | Thay đổi đầu vào; cập nhật khoản trả dự kiến. |
| UI-09 | Dịch vụ `/dich-vu` | Mọi người | Dịch vụ showroom và điểm bắt đầu đặt lịch. | Xem dịch vụ, bắt đầu yêu cầu đặt lịch. |
| UI-10 | Tài khoản `/dang-nhap`, `/dang-ky`, `/quen-mat-khau` | Khách, nhân viên | Biểu mẫu đăng nhập, đăng ký và khôi phục mật khẩu. | Chuyển chế độ; đăng nhập demo tới hồ sơ hoặc xem thông báo gửi hướng dẫn mẫu. |
| UI-11 | Hồ sơ `/profile` | Khách đăng nhập | Thông tin cá nhân và cài đặt hồ sơ. | Chỉnh sửa/lưu; thông báo lưu thông tin mẫu. |
| UI-12 | Tổng quan `/admin/overview` | ADMIN, SALES_STAFF | KPI, tồn kho, hoạt động gần đây và lối tắt. | Mở kho, tiếp nhận hoặc kiểm định xe. |
| UI-13 | Kho xe `/admin/inventory` | ADMIN, SALES_STAFF | Tìm/lọc kho xe, trạng thái và mã xe. | Lọc trạng thái, tiếp nhận mới, mở hồ sơ xe. |
| UI-14 | Tiếp nhận xe `/admin/vehicle-intake` | ADMIN, SALES_STAFF | Biểu mẫu thông tin xe và hồ sơ ban đầu. | Lưu tiếp nhận; dữ liệu thiếu hoặc hợp lệ. |
| UI-15 | Hồ sơ kiểm định `/admin/inspection/:carId` | ADMIN, SALES_STAFF | Tóm tắt xe, tiến độ và checklist chi tiết; mẫu hồ sơ đã hoàn tất, chờ duyệt. | Xem kết quả và gửi lại hồ sơ demo; checklist của trạng thái này chỉ đọc. |
| UI-16 | Duyệt xe `/admin/approval` | ADMIN | Hàng đợi duyệt kết quả và mở bán. | Xem hồ sơ, duyệt hoặc trả lại; chờ duyệt. |
| UI-17 | Lịch lái thử `/admin/lich-lai-thu` | ADMIN, SALES_STAFF | Bảng cuộc hẹn trong ngày, trạng thái và nhân viên phụ trách. | Nút ngày trước/sau, tạo lịch, đón khách/xác nhận phản hồi bằng thông báo minh họa. |
| UI-18 | Cài đặt quản trị `/admin/base-settings` | ADMIN, SALES_STAFF | Thông tin showroom và thiết lập vận hành. | Chỉnh sửa/lưu cấu hình; thông báo lưu mẫu. |

## Luồng tham khảo

- Mua xe: UI-01 → UI-02 → UI-03 → UI-04 (nếu cần so sánh) → UI-05 → UI-06.
- Tiếp nhận và đưa xe lên kho: UI-14 → UI-15 → UI-16 → UI-13. Màn duyệt chỉ dành cho ADMIN; dashboard UI-12 dẫn đến các khu vực vận hành phù hợp quyền.
- Chăm sóc khách hàng: UI-09 để xem dịch vụ; đặt lịch dịch vụ yêu cầu đăng nhập và đi theo route `/dich-vu/dat/:serviceId`.

## Quy ước trình bày

- Giao diện khách hàng dùng thanh điều hướng công khai; khu vực quản trị dùng sidebar/topbar riêng, bám theo hai shell đang có trong ứng dụng.
- Màu cơ sở: navy `#0B1F3A`, xanh TrustCar `#1D4ED8`, nền xanh-xám rất nhạt, trắng cho bề mặt; xanh lá/cam/đỏ dùng cho trạng thái và cảnh báo có nhãn đi kèm.
- Kiểu chữ dự kiến: Bahnschrift cho tiêu đề và Segoe UI cho nội dung. Đây là font cục bộ phổ biến, không cần tải font mạng.
- Khung trình bày tham chiếu: Desktop 1440px, Mobile 390px. Chuyển khung thiết bị trong demo nhằm xem cách dàn trang; không thay thế kiểm thử responsive thực tế.
- Dùng mã UI-01…UI-18 làm caption khi chụp màn hình hoặc ghi chú trao đổi, để định vị ý kiến nhất quán.

## Route và quyền

Các route công khai/đăng nhập và route quản trị được đối chiếu từ `src/router/AppRouter.jsx`. Trong ứng dụng hiện tại, `/admin/overview`, kho xe, tiếp nhận, kiểm định và lịch lái thử được đặt dưới quyền ADMIN/SALES_STAFF; màn duyệt `/admin/approval` là ADMIN-only. UI-05 tái hiện nội dung modal đặt lịch từ chi tiết xe thành trang mẫu riêng để xem và chụp ảnh; đây không phải đề xuất thêm route. UI-15 minh họa hồ sơ chi tiết, chưa bao gồm màn hàng đợi `/admin/inspection`. Quyền cuối cùng vẫn do ứng dụng và backend thực thi; mockup chỉ minh họa cách trình bày.
