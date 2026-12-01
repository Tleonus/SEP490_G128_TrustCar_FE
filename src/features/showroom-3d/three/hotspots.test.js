import { beforeAll, describe, expect, it } from 'vitest'
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera } from 'three'
import { addHotspots, faceHotspots } from './hotspots'

// vitest chạy không có DOM: chấm vẽ bằng canvas 2D, ở đây chỉ cần một canvas giả
beforeAll(() => {
  const ctx = { beginPath() {}, arc() {}, fill() {}, set fillStyle(_) {} }
  globalThis.document ??= { createElement: () => ({ getContext: () => ctx, width: 0, height: 0 }) }
})

/** Xe hộp dài 4 m (trục x, đầu xe +x), cao 1.6 m, rộng 1.8 m, có "gương" nhô ra 0.25 m mỗi bên. */
function boxCar() {
  const wrap = new Group()
  const body = new Mesh(new BoxGeometry(4, 1.6, 1.8), new MeshBasicMaterial())
  body.position.y = 0.8
  const mirror = new Mesh(new BoxGeometry(0.2, 0.15, 2.3), new MeshBasicMaterial())
  mirror.position.set(0.6, 1.2, 0)
  wrap.add(body, mirror)
  return wrap
}

const spots = { driver: '/a.webp', passenger: '/b.webp', trunk: '/c.webp' }

describe('hotspots', () => {
  it('puts the door dots on the door surface, not on the mirror-wide bounding box', () => {
    const group = addHotspots(boxCar(), spots)
    const driver = group.children.find((s) => s.userData.spot.key === 'driver')
    const passenger = group.children.find((s) => s.userData.spot.key === 'passenger')
    expect(driver.position.z).toBeCloseTo(-0.95, 2) // mặt cửa -0.9, nổi ra 5 cm (gương ở -1.15)
    expect(passenger.position.z).toBeCloseTo(0.95, 2)
    expect(driver.userData.spot).toEqual({ key: 'driver', photo: '/a.webp', label: 'Ghế lái' })
  })

  it('puts the trunk dot on the rear face', () => {
    const group = addHotspots(boxCar(), spots)
    const trunk = group.children.find((s) => s.userData.spot.key === 'trunk')
    expect(trunk.position.x).toBeCloseTo(-2.05, 2)
  })

  it('hides the dots on the far side of the car', () => {
    const wrap = boxCar()
    const group = addHotspots(wrap, spots)
    const camera = new PerspectiveCamera()
    camera.position.set(0.5, 1.5, -6) // đứng phía bên lái
    wrap.updateMatrixWorld(true)
    faceHotspots(group, camera)
    const shown = Object.fromEntries(group.children.map((s) => [s.userData.spot.key, s.visible]))
    expect(shown).toEqual({ driver: true, passenger: false, trunk: false })
  })

  it('adds no dot when the car has no interior photos', () => {
    expect(addHotspots(boxCar(), null).children).toHaveLength(0)
  })
})
