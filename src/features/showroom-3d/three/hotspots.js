import { Box3, CanvasTexture, Group, Raycaster, SRGBColorSpace, Sprite, SpriteMaterial, Vector3 } from 'three'

// Chấm bấm trên xe ở dàn xe: cửa lái, cửa phụ, 2 cửa sau, cốp. Bấm chấm -> mở ảnh nội thất tương ứng.
// Xe trong khung `car_<mã>` (carStage): đầu xe hướng +X, cửa lái (bên trái xe) ở phía -Z, sàn ở y = 0.
// @ears .sdd/features/showroom-3d/SPEC.md#REQ-F21

export const SPOT_LABEL = {
  driver: 'Ghế lái',
  passenger: 'Ghế phụ',
  rearLeft: 'Hàng ghế sau',
  rearRight: 'Hàng ghế sau',
  trunk: 'Khoang hành lý',
}

// vị trí theo tỉ lệ khung xe: x (dọc xe, -0.5 đuôi .. 0.5 đầu), y (cao, ngang tay nắm cửa), side (-1 bên lái, 1 bên phụ, 0 cốp)
const PLACES = {
  driver: { x: 0.08, y: 0.47, side: -1 },
  passenger: { x: 0.08, y: 0.47, side: 1 },
  rearLeft: { x: -0.15, y: 0.47, side: -1 },
  rearRight: { x: -0.15, y: 0.47, side: 1 },
  trunk: { x: -0.5, y: 0.58, side: 0 },
}
const LIFT = 0.05 // chấm nổi khỏi mặt tôn 5 cm

/**
 * Điểm đặt chấm: bắn tia từ ngoài vào thân xe ở đúng độ cao tay nắm, chấm nằm sát mặt cửa / cốp
 * (không theo hộp bao vì hộp bao gồm cả gương chiếu hậu). Trả về { position, normal } trong khung xe.
 */
function placeOnBody(meshes, box, p) {
  const size = box.getSize(new Vector3())
  const center = box.getCenter(new Vector3())
  const y = box.min.y + p.y * size.y
  const dir = p.side ? new Vector3(0, 0, -p.side) : new Vector3(1, 0, 0)
  const origin = p.side
    ? new Vector3(center.x + p.x * size.x, y, center.z + p.side * (size.z + 1))
    : new Vector3(box.min.x - 1, y, center.z)
  const hit = new Raycaster(origin, dir).intersectObjects(meshes, false)[0]
  const surface = hit ? hit.point : origin.clone().addScaledVector(dir, p.side ? size.z / 2 + 1 : 1)
  return { position: surface.addScaledVector(dir, -LIFT), normal: dir.clone().negate() }
}

let dotTexture = null
function texture() {
  if (dotTexture) return dotTexture
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  g.fillStyle = 'rgba(255,255,255,0.25)'
  g.beginPath()
  g.arc(64, 64, 60, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#ffffff'
  g.beginPath()
  g.arc(64, 64, 34, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#1d4ed8'
  g.beginPath()
  g.arc(64, 64, 18, 0, Math.PI * 2)
  g.fill()
  dotTexture = new CanvasTexture(c)
  dotTexture.colorSpace = SRGBColorSpace
  return dotTexture
}

/**
 * Gắn các chấm vào khung xe `wrap` (chưa đặt vào cảnh). `spots` = { driver: url, ... } (chỉ chấm có ảnh).
 * Trả về nhóm chấm (con của `wrap`, xoay cùng kệ).
 */
export function addHotspots(wrap, spots) {
  const group = new Group()
  group.name = 'hotspots'
  if (!spots) return group
  wrap.updateMatrixWorld(true)
  const box = new Box3().setFromObject(wrap)
  const meshes = []
  wrap.traverse((o) => { if (o.isMesh) meshes.push(o) })
  const material = new SpriteMaterial({ map: texture(), transparent: true, depthWrite: false })
  for (const [key, photo] of Object.entries(spots)) {
    const p = PLACES[key]
    if (!p) continue
    const { position, normal } = placeOnBody(meshes, box, p)
    const s = new Sprite(material)
    s.position.copy(position)
    s.scale.setScalar(0.2)
    s.renderOrder = 10
    // hướng ra ngoài mặt xe (mảng số: clone() của three chép userData qua JSON)
    s.userData.spot = { key, photo, label: SPOT_LABEL[key] }
    s.userData.normal = normal.toArray()
    group.add(s)
  }
  wrap.add(group)
  return group
}

const tmpNormal = new Vector3()
const tmpPos = new Vector3()

/**
 * Chỉ hiện chấm ở mặt xe quay về phía camera: chấm phía bên kia xe không lộ ra xuyên qua kính thành vệt tối,
 * và không bấm được. Gọi mỗi khung hình khi chấm đang bật.
 */
export function faceHotspots(group, camera) {
  for (const s of group.children) {
    const n = s.userData.normal
    if (!n) continue
    tmpNormal.fromArray(n).transformDirection(group.matrixWorld)
    s.getWorldPosition(tmpPos)
    s.visible = tmpNormal.dot(tmpPos.sub(camera.position).negate()) > 0
  }
}
