import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { pendingBookingId } from '../../test-drive-booking/utils/resumeBooking'
import TopBar from '../components/TopBar'
import StopNav from '../components/StopNav'
import StopCaption from '../components/StopCaption'
import StopStepper from '../components/StopStepper'
import ShelfBar from '../components/ShelfBar'
import CarPicker from '../components/CarPicker'
import PhotoLightbox from '../components/PhotoLightbox'
import CarSpecPanel from '../components/CarSpecPanel'
import ConsultBox from '../components/ConsultBox'
import BookBar from '../components/BookBar'
import LoadingCover from '../components/LoadingCover'
import { useShowroomCars } from '../hooks/useShowroomCars'
import { useShowroomEngine } from '../hooks/useShowroomEngine'
import { useShowroomMusic } from '../hooks/useShowroomMusic'
import { defaultShelves, placeOnShelf } from '../utils/shelves'
import styles from '../showroom.module.css'

const SAVE_KEY = 'tc-showroom-shelves'

/** Đọc mã xe đã lưu và đổi về xe có mô hình 3D (xe không còn thì bỏ qua). */
function loadSavedShelves(modelCars) {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null')
    if (!raw || !modelCars.length) return {}
    const byCode = (code) => modelCars.find((c) => c.vehicleCode === code) ?? null
    const left = byCode(raw.left)
    const right = byCode(raw.right)
    return { shelves: left || right ? { left, right } : null, studio: byCode(raw.studio) }
  } catch {
    return {}
  }
}

function saveShelves(shelves, studio) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      left: shelves.left?.vehicleCode ?? null,
      right: shelves.right?.vehicleCode ?? null,
      studio: studio?.vehicleCode ?? null,
    }))
  } catch {
    // trình duyệt chặn lưu (chế độ ẩn danh...): bỏ qua
  }
}

/**
 * Showroom 3D toàn màn hình: cuộn qua 3 điểm dừng, xem xe trên 2 kệ xoay (chấm ở cửa / cốp mở ảnh nội thất), tư vấn.
 * @ears .sdd/features/showroom-3d/SPEC.md#REQ-F02
 */
export default function Showroom3DPage() {
  const canvasRef = useRef(null)
  const musicHostRef = useRef(null)
  const music = useShowroomMusic(musicHostRef) // nhạc nền: vào trang thì phát, thoát thì dừng, vào lại phát tiếp
  const location = useLocation()
  // vừa đăng nhập xong quay về (?datlich=<id xe>): mở lại bảng của đúng xe đó, nút đặt lịch trong bảng tự mở hộp thoại
  const pendingId = pendingBookingId(location.search)
  const data = useShowroomCars()
  const [stop, setStop] = useState(0)
  const [panelCar, setPanelCar] = useState(null)
  const [picked, setCurrent] = useState(null)
  const [chosen, setShelves] = useState(null)
  const [pickerFor, setPickerFor] = useState(null)
  const [spot, setSpot] = useState(null) // ảnh nội thất đang xem (bấm chấm trên xe)
  const [loading, setLoading] = useState({ busy: false, progress: 0 })
  const [realism, setRealism] = useState({ state: 'waiting', samples: 0 })
  const { engine, error } = useShowroomEngine(canvasRef, {
    // sang điểm dừng khác: đóng bảng bên phải (chọn xe / thông số) cho khỏi che cảnh mới
    stop: (i) => { setStop(i); setPickerFor(null); setPanelCar(null) },
    // bấm lại đúng xe đang mở thông số thì đóng bảng
    select: (car) => {
      setPanelCar((open) => (open?.vehicleCode === car.vehicleCode ? null : car))
      setCurrent(car)
    },
    deselect: () => setPanelCar(null),
    spot: setSpot,
    loading: setLoading,
    realism: setRealism,
  })

  const modelCodes = useMemo(() => new Set(data.modelCars.map((c) => c.vehicleCode)), [data.modelCars])
  // xe trên 2 kệ (và xe đang chọn để đặt lịch) được nhớ trong trình duyệt (mã xe), F5 vẫn giữ nguyên
  const saved = useMemo(() => loadSavedShelves(data.modelCars), [data.modelCars])
  const shelves = useMemo(() => chosen ?? saved.shelves ?? defaultShelves(data.modelCars), [chosen, saved, data.modelCars])
  const current = picked ?? saved.studio ?? data.modelCars[0] ?? null // xe đang chọn (để đặt lịch)
  useEffect(() => {
    if (data.status === 'ready') saveShelves(shelves, current)
  }, [data.status, shelves, current])
  const ready = Boolean(engine) && data.status !== 'loading'

  // Kệ sảnh luôn theo state React (engine tự bỏ qua khi xe không đổi).
  useEffect(() => {
    if (engine && data.status === 'ready') engine.setShelves(shelves)
  }, [engine, data.status, shelves])

  useEffect(() => {
    document.title = 'Showroom 3D | TRUST CAR'
  }, [])

  useEffect(() => {
    const car = pendingId && data.cars.find((c) => (c._id ?? c.id) === pendingId)
    if (car) setPanelCar(car) // eslint-disable-line react-hooks/set-state-in-effect -- phản ứng một lần với đường dẫn
  }, [pendingId, data.cars])

  const showCar = (car) => {
    setPanelCar(car)
    if (modelCodes.has(car.vehicleCode)) setCurrent(car)
  }
  // bảng chọn xe chỉ hiện khi bảng thông số đóng -> mở bảng chọn thì đóng bảng thông số
  const openPicker = (key) => {
    setPanelCar(null)
    setPickerFor(key)
  }
  const place = (car) => {
    setShelves(placeOnShelf(shelves, pickerFor, car))
    setCurrent(car)
    setPickerFor(null)
  }

  return (
    <div className={styles.page}>
      <canvas ref={canvasRef} className={styles.canvas} tabIndex={0} aria-label="Showroom 3D TRUST CAR" />
      <div ref={musicHostRef} className={styles.musicHost} aria-hidden="true" />
      <TopBar realism={realism} onToggleRealism={() => engine?.toggleRealism()} music={music} />
      <StopNav stop={stop} onGo={(i) => engine?.goTo(i)} />
      <StopCaption stop={stop}>
        {stop <= 1 && data.status === 'ready' && <ShelfBar shelves={shelves} onOpen={showCar} onPick={openPicker} />}
        {data.status === 'ready' && !data.modelCars.length && (
          <p className={styles.empty}>
            Chưa có mô hình xe 3D. <Link to="/xe">Xem danh sách xe</Link>
          </p>
        )}
      </StopCaption>
      {!panelCar && !pickerFor && <StopStepper stop={stop} onGo={(i) => engine?.goTo(i)} />}
      {stop === 2 && !panelCar && <ConsultBox cars={data.cars} onShowCar={showCar} />}
      {pickerFor && !panelCar && (
        <CarPicker shelf={pickerFor} cars={data.cars} modelCodes={modelCodes} current={shelves[pickerFor]}
          onPlace={place} onInfo={setPanelCar} onClose={() => setPickerFor(null)} />
      )}
      <CarSpecPanel car={panelCar} onClose={() => setPanelCar(null)} />
      {!panelCar && !pickerFor && !pendingId && <BookBar car={current} />}
      {spot && (
        <PhotoLightbox photos={[spot.photo]} index={0} title={spot.label} onIndex={() => {}} onClose={() => setSpot(null)} />
      )}
      <LoadingCover ready={ready} loading={loading} error={error || data.error} />
    </div>
  )
}
