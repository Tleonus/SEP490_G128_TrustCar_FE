import { Button, Table, Tag, Tooltip } from 'antd'
import VisitStatusTag from './VisitStatusTag'
import { formatVnDateTime } from '../utils/vnTime'
import { canStaffChange, hasUnavailableCar, isCarCancelled, nextTodo, staffActions } from '../utils/visitRules'
import { rescheduledText } from '../utils/rescheduleRules'
import { assigneeText } from '../utils/staffing'
import { CAR_STATUS_LABEL, LATE_CANCEL_LABEL, STAFF_ACTION_LABEL, STAFF_CANCELLATION_TEXT } from '../constants/testDriveConstants'
import FeedbackSummary from '../../test-drive-feedback/components/FeedbackSummary'
import styles from '../styles/StaffVisits.module.css'

/** Chiều cao thanh trên cùng của trang quản trị (AdminLayout --admin-topbar-height). */
const STICKY_TOP = 56

/** Tên xe; xe đã bị xoá khỏi kho (lịch cũ còn trỏ tới) thì `null`. */
const carTitle = (car) => (car ? [car.make, car.model, car.variant].filter(Boolean).join(' ') || car.vehicleCode || null : null)

/** Trạng thái + một việc cần làm tiếp (kèm câu hướng dẫn) + kết quả / lý do hủy. */
function StatusCell({ visit }) {
  const moved = rescheduledText(visit)
  const todo = nextTodo(visit)
  const cancelled = visit.status === 'CANCELLED' ? STAFF_CANCELLATION_TEXT[visit.cancellationType] : null
  return (
    <div className={styles.stacked}>
      <span className={styles.strong}>{visit.visitCode}</span>
      <span><VisitStatusTag status={visit.status} />{visit.isLateCancellation && <Tag color="orange">{LATE_CANCEL_LABEL}</Tag>}</span>
      {todo && (
        <Tooltip title={todo.hint}>
          <span className={styles.todo}>
            <Tag color={todo.color}>{todo.label}</Tag>
            <span className={styles.sub}>{todo.hint}</span>
          </span>
        </Tooltip>
      )}
      {moved && <span className={styles.sub}>{moved}</span>}
      {cancelled && <span className={styles.sub}>{cancelled}{visit.cancellationReason ? `: ${visit.cancellationReason}` : ''}</span>}
      {visit.status === 'CANCELLED' && visit.cancellationNote && (
        <span className={styles.sub}>Ghi chú nội bộ: {visit.cancellationNote}</span>
      )}
      {visit.outcome && <FeedbackSummary outcome={visit.outcome} />}
    </div>
  )
}

/** Người phụ trách và người đã xác nhận (cột riêng). */
function StaffCell({ visit }) {
  if (visit.type === 'SERVICE') return <span className={styles.sub}>—</span>
  const none = !visit.assignedTo
  return (
    <div className={styles.stacked}>
      <span className={none ? styles.warnText : undefined}>{assigneeText(visit)}</span>
      {visit.confirmedBy && <span className={styles.sub}>Xác nhận: {visit.confirmedBy.fullName}</span>}
    </div>
  )
}

/** Màu nền dòng: xe không còn bán / thiếu nhân viên (đỏ) > quá giờ (cam) > cần xác nhận (xanh) > gọi nhắc (vàng). */
const rowClass = (visit) => {
  const todo = nextTodo(visit)?.key
  if (hasUnavailableCar(visit) || todo === 'STAFF') return styles.alertRow
  if (todo === 'OUTCOME' || todo === 'EXPIRED') return styles.outcomeRow
  if (todo === 'CONFIRM') return styles.newRow
  if (todo === 'REMIND') return styles.reminderRow
  return ''
}

function CustomerCell({ visit }) {
  const { customer } = visit
  return (
    <div className={styles.stacked}>
      <span className={styles.strong}>{customer.fullName ?? '(không rõ)'}</span>
      {customer.phone && <a href={`tel:${customer.phone}`}>{customer.phone}</a>}
      {customer.email && <span className={styles.sub}>{customer.email}</span>}
    </div>
  )
}

/** Mỗi xe một dòng: tên + trạng thái hiện tại của xe (đỏ khi không còn bán). */
function CarsCell({ visit }) {
  return (
    <div className={styles.stacked}>
      {visit.appointments.map((item) => {
        const title = carTitle(item.car)
        if (!title) return <span key={item._id} className={styles.warnText}>Xe đã bị xoá khỏi kho</span>
        const status = item.car.status
        const gone = isCarCancelled(visit, item) || (status && status !== 'AVAILABLE')
        return (
          <span key={item._id} className={styles.carLine}>
            <span className={isCarCancelled(visit, item) ? styles.struck : undefined}>{title}</span>
            {status && <Tag color={gone ? 'red' : 'green'}>{CAR_STATUS_LABEL[status] ?? status}</Tag>}
          </span>
        )
      })}
    </div>
  )
}

/**
 * Bảng lượt cho nhân viên. Nút thao tác chỉ hiện đúng các bước hợp lệ theo bảng chuyển trạng thái (BE vẫn kiểm lại).
 * Chỉ một thanh cuộn: cả trang cuộn, tiêu đề cột dính dưới thanh trên cùng (bảng không có thanh cuộn dọc riêng).
 *
 * @ears .sdd/features/test-drive-booking/SPEC.md#REQ-F13
 * @ears .sdd/features/test-drive-booking/SPEC.md#REQ-F15
 * @ears .sdd/features/test-drive-booking/SPEC.md#REQ-F30
 * @ears .sdd/features/test-drive-booking/SPEC.md#REQ-F32
 * @param {object[]} items
 * @param {(visit: object, status: string) => void} onAction  `status` là trạng thái đích, 'RESCHEDULE' (đổi lịch hộ)
 *   hoặc 'ASSIGN' (đổi người phụ trách)
 */
export default function StaffVisitTable({ items, onAction }) {
  const columns = [
    { title: 'Mã / trạng thái', key: 'code', width: 230, render: (_, visit) => <StatusCell visit={visit} /> },
    { title: 'Giờ hẹn', key: 'when', width: 110, render: (_, visit) => formatVnDateTime(visit.scheduledAt) },
    { title: 'Người phụ trách', key: 'staff', width: 170, render: (_, visit) => <StaffCell visit={visit} /> },
    { title: 'Khách hàng', key: 'customer', width: 200, render: (_, visit) => <CustomerCell visit={visit} /> },
    { title: 'Xe', key: 'cars', width: 210, render: (_, visit) => <CarsCell visit={visit} /> },
    {
      title: 'Ghi chú khách',
      key: 'note',
      width: 170,
      render: (_, visit) => (visit.notes ? <span className={styles.sub}>{visit.notes}</span> : null),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 230,
      fixed: 'right', // nút luôn thấy được, kể cả khi bảng phải cuộn ngang
      render: (_, visit) => (
        <div className={styles.actions}>
          {canStaffChange(visit) && (
            <Button size="small" onClick={() => onAction(visit, 'RESCHEDULE')}>{STAFF_ACTION_LABEL.RESCHEDULE}</Button>
          )}
          {canStaffChange(visit) && visit.type !== 'SERVICE' && (
            <Button size="small" danger={visit.needsStaff} onClick={() => onAction(visit, 'ASSIGN')}>{STAFF_ACTION_LABEL.ASSIGN}</Button>
          )}
          {staffActions(visit).map((status) => (
            <Button
              key={status}
              size="small"
              type={status === 'CONFIRMED' ? 'primary' : 'default'}
              danger={status === 'CANCELLED'}
              onClick={() => onAction(visit, status)}
            >
              {STAFF_ACTION_LABEL[status]}
            </Button>
          ))}
        </div>
      ),
    },
  ]

  return (
    <div className={styles.tableWrap}>
      <Table
        columns={columns}
        dataSource={items}
        rowKey="visitId"
        pagination={false}
        scroll={{ x: 1300 }}
        sticky={{ offsetHeader: STICKY_TOP }}
        rowClassName={rowClass}
      />
    </div>
  )
}
