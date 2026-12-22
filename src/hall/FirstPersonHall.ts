import * as THREE from 'three'
import type { Layout } from '../data/hallLayout'
import type { SectionId } from '../data/catalog'

/* First-person cinema hall — the customer "walks in" as if wearing a VR headset, without one.
   They enter from the door, walk the aisle and the steps, walk along a row, sit in a seat and
   look at the screen from there. They look around by dragging, or by moving the phone (gyroscope).
   Booked seats have people sitting in them. Everything is generated from the hall's seat map. */

export type SeatState = 'avail' | 'booked' | 'held' | 'mine'

export type Where =
  | { kind: 'entrance' }
  | { kind: 'aisle'; section: SectionId }
  | { kind: 'row'; row: string }
  | { kind: 'seated'; seat: string }
  | { kind: 'walking' }

export type HallOptions = {
  layout: Layout
  states: Map<string, SeatState>
  screenImage: string
  screenMode: 'wide' | 'poster'
  tint: string
  /** tap on a seat; return true to walk there and sit */
  onSeatTap: (id: string) => boolean
  onWhere: (w: Where) => void
}

type RowInfo = { r: string; idx: number; z: number; y: number; prem: boolean; n: number; pitch: number; section: SectionId; depth: number }
type SeatNode = { id: string; row: RowInfo; n: number; section: SectionId; recliner: boolean; x: number; y: number; z: number; mesh: 0 | 1; index: number }
type P2 = { x: number; z: number }

const COLORS = {
  avail: new THREE.Color('#7a2a3f'),
  availPrem: new THREE.Color('#5a1c2b'),
  booked: new THREE.Color('#3a3437'),
  held: new THREE.Color('#8a6a3a'),
  mine: new THREE.Color('#e7c992'),
  hover: new THREE.Color('#b45a72'),
}

const EYE_STAND = 1.62
const HALLW = 15.5
const AISLE = HALLW / 2 - 1.1
const FRONT_Z = 0.45
const DOOR_Z = 0.35

let seed = 7
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647

function canvasTex(w: number, h: number, draw: (x: CanvasRenderingContext2D, w: number, h: number) => void, rep?: [number, number]) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!, w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  if (rep) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(rep[0], rep[1])
  }
  t.anisotropy = 4
  return t
}

function rounded(wd: number, ht: number, dp: number, r: number, bev: number) {
  const s = new THREE.Shape()
  const x = -wd / 2,
    y = -ht / 2
  s.moveTo(x + r, y)
  s.lineTo(x + wd - r, y)
  s.quadraticCurveTo(x + wd, y, x + wd, y + r)
  s.lineTo(x + wd, y + ht - r)
  s.quadraticCurveTo(x + wd, y + ht, x + wd - r, y + ht)
  s.lineTo(x + r, y + ht)
  s.quadraticCurveTo(x, y + ht, x, y + ht - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  const g = new THREE.ExtrudeGeometry(s, { depth: dp, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 5 })
  g.translate(0, 0, -dp / 2)
  return g
}

const smooth = (t: number) => t * t * (3 - 2 * t)
const angDiff = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

export class FirstPersonHall {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera: THREE.PerspectiveCamera
  private rows: RowInfo[] = []
  private seats: SeatNode[] = []
  private byId = new Map<string, SeatNode>()
  private cushions: THREE.InstancedMesh[] = []
  private backs: THREE.InstancedMesh[] = []
  private people: THREE.InstancedMesh[] = []
  private peopleSeats: string[] = []
  private states: Map<string, SeatState>
  private ray = new THREE.Raycaster()
  private hovered: string | null = null
  private screenMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
  private screenY = 0
  private raf = 0
  private dirty = true
  private ro: ResizeObserver
  private mobile: boolean

  // body + head
  private pos = new THREE.Vector3()
  private baseYaw = 0
  private basePitch = 0
  private dragYaw = 0
  private dragPitch = 0
  private here: P2 & { row: number | null } = { x: AISLE, z: DOOR_Z, row: null }
  where: Where = { kind: 'entrance' }

  // motion
  private walk: {
    pts: { x: number; z: number; d: number }[]
    len: number
    t0: number
    dur: number
    endYaw: number
    endPitch: number
    focus: THREE.Vector3
    sit: SeatNode | null
    after: Where
    startYaw: number
    startPitch: number
  } | null = null
  private sitAnim: { from: THREE.Vector3; to: THREE.Vector3; yaw0: number; yaw1: number; p0: number; p1: number; t0: number; dur: number; after: Where } | null = null

  // input
  private down: { x: number; y: number; yaw: number; pitch: number; moved: boolean } | null = null
  private gyro: { on: boolean; yaw0: number; pitch0: number; yaw: number; pitch: number; has: boolean } = { on: false, yaw0: 0, pitch0: 0, yaw: 0, pitch: 0, has: false }

  constructor(private el: HTMLElement, private opts: HallOptions) {
    this.states = opts.states
    this.mobile = matchMedia('(max-width: 767px)').matches
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.mobile ? 1.75 : 2))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.55
    this.renderer.shadowMap.enabled = !this.mobile
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    const cv = this.renderer.domElement
    cv.style.display = 'block'
    cv.style.touchAction = 'none'
    cv.style.cursor = 'grab'
    el.appendChild(cv)

    this.scene.background = new THREE.Color('#0c0b0d')
    this.scene.fog = new THREE.Fog('#0c0b0d', 30, 70)
    this.camera = new THREE.PerspectiveCamera(this.mobile ? 72 : 62, 1, 0.05, 120)
    this.camera.rotation.order = 'YXZ'

    this.build(opts.layout)

    cv.addEventListener('pointerdown', this.onDown)
    window.addEventListener('pointermove', this.onMove)
    window.addEventListener('pointerup', this.onUp)
    cv.addEventListener('pointermove', this.onHover)
    cv.addEventListener('pointerleave', () => this.setHover(null))
    window.addEventListener('keydown', this.onKey)

    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(el)
    this.resize()
    this.enter()
    this.loop()
  }

  /* =============================== scene =============================== */
  private build(layout: Layout) {
    const S = this.scene
    const mobile = this.mobile
    const carpet = canvasTex(
      512,
      512,
      (x, w, h) => {
        x.fillStyle = '#1d1719'
        x.fillRect(0, 0, w, h)
        for (let i = 0; i < 22000; i++) {
          x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.12)'
          x.fillRect(rnd() * w, rnd() * h, 1.5, 1.5)
        }
        x.strokeStyle = 'rgba(120,70,80,0.10)'
        x.lineWidth = 2
        for (let i = 0; i < w; i += 64) {
          x.beginPath()
          x.moveTo(i, 0)
          x.lineTo(i + 32, h)
          x.stroke()
        }
      },
      [10, 10],
    )
    const velvet = canvasTex(
      256,
      256,
      (x, w, h) => {
        x.fillStyle = '#fff'
        x.fillRect(0, 0, w, h)
        for (let i = 0; i < 8000; i++) {
          x.fillStyle = `rgba(0,0,0,${rnd() * 0.08})`
          x.fillRect(rnd() * w, rnd() * h, 2, 2)
        }
      },
      [2, 2],
    )
    const panel = canvasTex(
      512,
      256,
      (x, w, h) => {
        x.fillStyle = '#211b1e'
        x.fillRect(0, 0, w, h)
        for (let i = 0; i < w; i += 32) {
          x.fillStyle = '#2a2226'
          x.fillRect(i, 0, 26, h)
          x.fillStyle = 'rgba(0,0,0,0.35)'
          x.fillRect(i + 26, 0, 6, h)
        }
      },
      [6, 1],
    )
    const M = {
      carpet: new THREE.MeshStandardMaterial({ map: carpet, roughness: 1 }),
      wall: new THREE.MeshStandardMaterial({ map: panel, roughness: 0.9 }),
      arm: new THREE.MeshStandardMaterial({ color: '#141113', roughness: 0.6, metalness: 0.2 }),
      lamp: new THREE.MeshBasicMaterial({ color: '#ffcf8a' }),
      dark: new THREE.MeshStandardMaterial({ color: '#0a0909', roughness: 1 }),
      ceiling: new THREE.MeshStandardMaterial({ color: '#100d0f', roughness: 1 }),
    }

    // ---- rows (stadium seating) ----
    let z = 1.4,
      y = 0
    layout.rows.forEach((row, i) => {
      const prem = row.recliner
      const depth = prem ? 1.7 : 1.15
      if (i > 0 && (i >= 3 || layout.rows.every((r) => r.recliner))) y += prem ? 0.55 : 0.42
      this.rows.push({ r: row.letter, idx: i, z, y, prem, n: row.seats, pitch: prem ? 1.05 : 0.62, section: row.section, depth })
      z += depth
    })
    const HALLD = z + 2
    const topY = this.rows[this.rows.length - 1].y

    this.rows.forEach((ri) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(HALLW, ri.y + 0.4, ri.depth), M.carpet)
      m.position.set(0, (ri.y + 0.4) / 2 - 0.4, ri.z + ri.depth / 2 - 0.2)
      m.receiveShadow = true
      S.add(m)
      // step nosing lights in both aisles
      ;[-1, 1].forEach((sx) => {
        const l = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.025, 0.03), M.lamp)
        l.position.set(sx * AISLE, ri.y + 0.015, ri.z - 0.21)
        S.add(l)
      })
    })
    const fl = new THREE.Mesh(new THREE.BoxGeometry(HALLW, 0.4, 8), M.carpet)
    fl.position.set(0, -0.2, -2.6)
    fl.receiveShadow = true
    S.add(fl)

    // ---- walls, with a door on the right near the front ----
    const wallH = topY + 4.2
    const wallY = wallH / 2 - 0.4
    const wallLen = HALLD + 6
    const wallZc = HALLD / 2 - 3
    // left wall
    const lw = new THREE.Mesh(new THREE.BoxGeometry(0.3, wallH, wallLen), M.wall)
    lw.position.set(-(HALLW / 2 + 0.15), wallY, wallZc)
    lw.receiveShadow = true
    S.add(lw)
    // right wall split around the door (z = DOOR_Z ± 0.8, height 2.4)
    const dz0 = DOOR_Z - 0.8,
      dz1 = DOOR_Z + 0.8,
      wz0 = wallZc - wallLen / 2,
      wz1 = wallZc + wallLen / 2
    const seg = (a: number, b: number, h: number, yc: number) => {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.3, h, b - a), M.wall)
      w.position.set(HALLW / 2 + 0.15, yc, (a + b) / 2)
      w.receiveShadow = true
      S.add(w)
    }
    seg(wz0, dz0, wallH, wallY)
    seg(dz1, wz1, wallH, wallY)
    const lintelH = wallH - 0.4 - 2.4
    seg(dz0, dz1, lintelH, 2.4 + lintelH / 2)
    // door frame glow + corridor beyond
    const frame = new THREE.MeshBasicMaterial({ color: '#d6b987' })
    ;[
      [0.04, 2.4, 0.04, dz0, 1.2],
      [0.04, 2.4, 0.04, dz1, 1.2],
    ].forEach(([w, h, d, zz, yy]) => {
      const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frame)
      f.position.set(HALLW / 2 - 0.01, yy, zz)
      S.add(f)
    })
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 1.6), frame)
    top.position.set(HALLW / 2 - 0.01, 2.4, DOOR_Z)
    S.add(top)
    const corridor = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 4), new THREE.MeshStandardMaterial({ color: '#5a3e33', roughness: 1, side: THREE.BackSide }))
    corridor.position.set(HALLW / 2 + 2.3, 1.1, DOOR_Z)
    S.add(corridor)
    const cl = new THREE.PointLight('#ffc28a', 6, 6, 2)
    cl.position.set(HALLW / 2 + 1.6, 2.2, DOOR_Z)
    S.add(cl)

    // sconces
    ;[-1, 1].forEach((sx) => {
      for (let k = 0; k < 5; k++) {
        const zz = 2.4 + k * (HALLD / 5.2)
        if (sx > 0 && Math.abs(zz - DOOR_Z) < 1.2) continue
        const fy = this.floorY(zz)
        const sc = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.7, 0.18), M.lamp)
        sc.position.set(sx * (HALLW / 2 - 0.02), fy + 2.1, zz)
        S.add(sc)
        if (!mobile || k % 2 === 0) {
          const pl = new THREE.PointLight('#ffb36b', 2.4, 7, 2)
          pl.position.set(sx * (HALLW / 2 - 0.6), fy + 2.2, zz)
          S.add(pl)
        }
      }
    })
    const bw = new THREE.Mesh(new THREE.BoxGeometry(HALLW + 0.6, wallH, 0.3), M.wall)
    bw.position.set(0, wallY, HALLD - 0.5)
    S.add(bw)
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(HALLW + 0.6, 0.2, wallLen), M.ceiling)
    ceil.position.set(0, wallH - 0.4, wallZc)
    S.add(ceil)
    // ceiling downlights
    for (let i = 0; i < 6; i++)
      for (const sx of [-4, 0, 4]) {
        const d = new THREE.Mesh(new THREE.CircleGeometry(0.07, 12), M.lamp)
        d.rotation.x = Math.PI / 2
        d.position.set(sx, wallH - 0.51, 1 + i * (HALLD / 6))
        S.add(d)
      }

    // ---- screen ----
    const scrW = 13.2,
      scrH = scrW / 2.39
    this.screenY = 1.7 + scrH / 2
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(scrW, scrH), this.screenMat)
    scr.position.set(0, this.screenY, -5.4)
    S.add(scr)
    this.loadScreen()
    const fr = new THREE.Mesh(new THREE.BoxGeometry(scrW + 0.6, scrH + 0.6, 0.1), new THREE.MeshStandardMaterial({ color: '#050505', roughness: 1 }))
    fr.position.set(0, this.screenY, -5.46)
    S.add(fr)
    const fw = new THREE.Mesh(new THREE.BoxGeometry(HALLW + 0.6, wallH + 1, 0.3), M.dark)
    fw.position.set(0, wallH / 2 - 0.4, -5.65)
    S.add(fw)
    // stage lip
    const stage = new THREE.Mesh(new THREE.BoxGeometry(HALLW, 0.5, 1), M.dark)
    stage.position.set(0, 0.05, -5)
    S.add(stage)

    const spill = new THREE.SpotLight('#f0b27a', 2.2, 50, 0.9, 0.8, 1.2)
    spill.position.set(0, this.screenY, -5)
    spill.target.position.set(0, 0, 10)
    S.add(spill, spill.target)
    S.add(new THREE.HemisphereLight('#6a5560', '#1a1214', 1.35))
    // house lights: soft warm pools from the ceiling so the room reads at eye level
    const nL = mobile ? 3 : 6
    for (let i = 0; i < nL; i++) {
      const zz = 1 + (i + 0.5) * (HALLD / nL)
      const hl = new THREE.PointLight('#ffd2a1', 9, 16, 2)
      hl.position.set(i % 2 ? -3 : 3, this.floorY(zz) + 3.6, zz)
      S.add(hl)
    }
    const key = new THREE.DirectionalLight('#ffe1c2', 0.45)
    key.position.set(-8, 18, -6)
    key.castShadow = !mobile
    key.shadow.mapSize.set(1024, 1024)
    Object.assign(key.shadow.camera, { left: -14, right: 14, top: 22, bottom: -8 })
    key.shadow.bias = -0.0005
    S.add(key)

    // ---- seats ----
    const seatGeo = rounded(0.5, 0.12, 0.5, 0.06, 0.04),
      backGeo = rounded(0.52, 0.62, 0.12, 0.08, 0.04),
      armGeo = new THREE.BoxGeometry(0.07, 0.12, 0.55)
    const pSeatGeo = rounded(0.82, 0.2, 0.72, 0.1, 0.05),
      pBackGeo = rounded(0.84, 0.78, 0.2, 0.12, 0.05),
      pArmGeo = new THREE.BoxGeometry(0.16, 0.32, 0.8)
    const counts = [0, 0]
    this.rows.forEach((ri) => {
      for (let c = 1; c <= ri.n; c++) {
        const mesh = ri.prem ? 1 : 0
        const s: SeatNode = { id: ri.r + c, row: ri, n: c, section: ri.section, recliner: ri.prem, x: -(c - (ri.n + 1) / 2) * ri.pitch, y: ri.y, z: ri.z + 0.35, mesh, index: counts[mesh]++ }
        this.seats.push(s)
        this.byId.set(s.id, s)
      }
    })
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: velvet, roughness: 0.82 })
    const dummy = new THREE.Object3D()
    ;[0, 1].forEach((m) => {
      const n = counts[m]
      const cu = new THREE.InstancedMesh(m ? pSeatGeo : seatGeo, mat, Math.max(n, 1))
      const bk = new THREE.InstancedMesh(m ? pBackGeo : backGeo, mat, Math.max(n, 1))
      cu.count = bk.count = n
      this.seats
        .filter((s) => s.mesh === m)
        .forEach((s) => {
          const sh = m ? 0.42 : 0.44
          dummy.rotation.set(-Math.PI / 2, 0, 0)
          dummy.position.set(s.x, s.y + sh, s.z)
          dummy.updateMatrix()
          cu.setMatrixAt(s.index, dummy.matrix)
          dummy.rotation.set(-0.16, 0, 0)
          dummy.position.set(s.x, s.y + sh + (m ? 0.42 : 0.36), s.z + (m ? 0.42 : 0.3))
          dummy.updateMatrix()
          bk.setMatrixAt(s.index, dummy.matrix)
        })
      cu.castShadow = bk.castShadow = cu.receiveShadow = bk.receiveShadow = true
      this.cushions[m] = cu
      this.backs[m] = bk
      S.add(cu, bk)
    })
    ;[false, true].forEach((pr) => {
      const list: { x: number; y: number; z: number }[] = []
      this.rows
        .filter((r) => r.prem === pr)
        .forEach((ri) => {
          for (let c = 0; c <= ri.n; c++) list.push({ x: -(c + 0.5 - (ri.n + 1) / 2) * ri.pitch, y: ri.y, z: ri.z + 0.35 })
        })
      if (!list.length) return
      const m = new THREE.InstancedMesh(pr ? pArmGeo : armGeo, M.arm, list.length)
      list.forEach((a, i) => {
        dummy.rotation.set(0, 0, 0)
        dummy.position.set(a.x, a.y + (pr ? 0.6 : 0.62), a.z + 0.05)
        dummy.updateMatrix()
        m.setMatrixAt(i, dummy.matrix)
      })
      m.castShadow = true
      S.add(m)
    })
    // row letters on the aisle ends + seat numbers on the backs facing the walkway
    this.rows.forEach((ri) => {
      const tex = canvasTex(128, 128, (x, w, h) => {
        x.fillStyle = '#120f11'
        x.fillRect(0, 0, w, h)
        x.fillStyle = '#d6b987'
        x.font = '600 82px Inter, Arial'
        x.textAlign = 'center'
        x.textBaseline = 'middle'
        x.fillText(ri.r, w / 2, h / 2 + 4)
      })
      const half = ((ri.n + 1) / 2) * ri.pitch
      ;[-1, 1].forEach((sx) => {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.18), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }))
        p.position.set(sx * (half + 0.03), ri.y + 0.66, ri.z + 0.36)
        p.rotation.y = (sx * Math.PI) / 2
        S.add(p)
      })
    })

    this.buildPeople()
    this.paint()
  }

  /** Seated audience in booked seats */
  private buildPeople() {
    this.people.forEach((m) => {
      this.scene.remove(m)
      m.geometry.dispose()
    })
    const booked = this.seats.filter((s) => this.states.get(s.id) === 'booked')
    this.peopleSeats = booked.map((s) => s.id)
    const n = Math.max(booked.length, 1)
    const torso = new THREE.CapsuleGeometry(0.17, 0.32, 4, 10)
    const head = new THREE.SphereGeometry(0.105, 14, 12)
    const shoulders = new THREE.CapsuleGeometry(0.09, 0.3, 4, 8)
    shoulders.rotateZ(Math.PI / 2)
    const cloth = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 })
    const skin = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7 })
    const mT = new THREE.InstancedMesh(torso, cloth, n)
    const mS = new THREE.InstancedMesh(shoulders, cloth, n)
    const mH = new THREE.InstancedMesh(head, skin, n)
    mT.count = mS.count = mH.count = booked.length
    const clothes = ['#2b2f3a', '#3b2a2a', '#1f2a24', '#4a4036', '#2a2230', '#5a4632', '#353535', '#6b5a48', '#23303b', '#512f36']
    const hair = ['#1a1412', '#2a1d16', '#3b2a20', '#151515', '#4a3526', '#6b6460']
    const d = new THREE.Object3D()
    const c = new THREE.Color()
    let r = 11
    const rr = () => (r = (r * 16807) % 2147483647) / 2147483647
    booked.forEach((s, i) => {
      const k = 0.9 + rr() * 0.18
      const child = rr() < 0.08
      const sc = child ? 0.75 : k
      const lean = (rr() - 0.5) * 0.12
      const bx = s.x + (rr() - 0.5) * 0.06
      const seatTop = s.y + (s.recliner ? 0.52 : 0.5)
      d.rotation.set(-0.12, 0, lean)
      d.scale.setScalar(sc)
      d.position.set(bx, seatTop + 0.3 * sc, s.z + 0.12)
      d.updateMatrix()
      mT.setMatrixAt(i, d.matrix)
      d.position.set(bx, seatTop + 0.52 * sc, s.z + 0.15)
      d.updateMatrix()
      mS.setMatrixAt(i, d.matrix)
      d.rotation.set(-0.1 + (rr() - 0.5) * 0.2, (rr() - 0.5) * 0.5, lean)
      d.position.set(bx + lean * 0.3, seatTop + 0.78 * sc, s.z + 0.1)
      d.updateMatrix()
      mH.setMatrixAt(i, d.matrix)
      c.set(clothes[Math.floor(rr() * clothes.length)])
      mT.setColorAt(i, c)
      mS.setColorAt(i, c)
      c.set(hair[Math.floor(rr() * hair.length)])
      mH.setColorAt(i, c)
    })
    ;[mT, mS, mH].forEach((m) => {
      m.castShadow = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
      this.scene.add(m)
    })
    this.people = [mT, mS, mH]
    this.dirty = true
  }

  private loadScreen() {
    const { screenImage: src, screenMode: mode, tint } = this.opts
    const img = new Image()
    img.onload = () => {
      const W = 1434,
        H = 600
      const c = document.createElement('canvas')
      c.width = W
      c.height = H
      const x = c.getContext('2d')!
      if (mode === 'wide') {
        const s = Math.max(W / img.width, H / img.height)
        x.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s)
      } else {
        x.fillStyle = tint
        x.fillRect(0, 0, W, H)
        x.filter = 'blur(40px) brightness(0.7)'
        const s = W / img.width
        x.drawImage(img, 0, (H - img.height * s) / 2, W, img.height * s)
        x.filter = 'none'
        const ph = H * 0.86,
          pw = ph * (img.width / img.height)
        x.drawImage(img, (W - pw) / 2, (H - ph) / 2, pw, ph)
      }
      const t = new THREE.CanvasTexture(c)
      t.colorSpace = THREE.SRGBColorSpace
      this.screenMat.map = t
      this.screenMat.needsUpdate = true
      this.dirty = true
    }
    img.src = src
  }

  /* =============================== state =============================== */
  setStates(states: Map<string, SeatState>) {
    const bookedChanged = this.seats.some((s) => (states.get(s.id) === 'booked') !== (this.states.get(s.id) === 'booked'))
    this.states = states
    if (bookedChanged) this.buildPeople()
    this.paint()
  }

  private paint() {
    const tmp = new THREE.Color()
    for (const s of this.seats) {
      const st = this.states.get(s.id) ?? 'avail'
      if (s.id === this.hovered && st === 'avail') tmp.copy(COLORS.hover)
      else if (st === 'avail') tmp.copy(s.recliner ? COLORS.availPrem : COLORS.avail)
      else tmp.copy(COLORS[st])
      this.cushions[s.mesh].setColorAt(s.index, tmp)
      this.backs[s.mesh].setColorAt(s.index, tmp)
    }
    this.cushions.concat(this.backs).forEach((m) => m.instanceColor && (m.instanceColor.needsUpdate = true))
    this.dirty = true
  }

  seatInfo(id: string) {
    return this.byId.get(id) ?? null
  }

  /* =============================== geometry helpers =============================== */
  /** walking surface height at depth z (stadium tiers, smoothed at the step edges) */
  floorY(z: number) {
    const rows = this.rows
    if (!rows.length || z < rows[0].z - 0.35) return 0
    let y = 0
    for (let i = 0; i < rows.length; i++) {
      const edge = rows[i].z - 0.2
      const prev = i === 0 ? 0 : rows[i - 1].y
      if (z >= edge + 0.15) y = rows[i].y
      else if (z > edge - 0.15) {
        y = prev + (rows[i].y - prev) * smooth((z - (edge - 0.15)) / 0.3)
        break
      } else break
    }
    return y
  }
  private walkZ(row: RowInfo) {
    return row.z - 0.12
  }
  private seatedEye(s: SeatNode) {
    return new THREE.Vector3(s.x, s.y + (s.recliner ? 1.02 : 1.14), s.z + 0.1)
  }
  private lookAtAngles(from: THREE.Vector3, to: THREE.Vector3) {
    const d = to.clone().sub(from)
    return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(THREE.MathUtils.clamp(d.y / d.length(), -1, 1)) }
  }
  private screenTarget(x: number) {
    return new THREE.Vector3(x * 0.15, this.screenY * 0.9, -5.4)
  }

  /* =============================== navigation =============================== */
  private plan(to: P2 & { row: number | null }) {
    const from = this.here
    const pts: P2[] = [{ x: from.x, z: from.z }]
    const side = to.x >= 0 ? 1 : -1
    const ax = side * AISLE
    if (from.row !== null && to.row === from.row) {
      pts.push({ x: to.x, z: to.z })
    } else {
      if (from.row !== null) {
        // step out of the current row to the aisle on the target side
        pts.push({ x: ax, z: from.z })
      } else if (Math.sign(from.x || 1) !== side) {
        // cross the hall at the front, below the screen
        if (from.z > FRONT_Z + 0.05) pts.push({ x: from.x, z: FRONT_Z })
        pts.push({ x: ax, z: FRONT_Z })
      } else if (Math.abs(from.x - ax) > 0.05) {
        pts.push({ x: ax, z: from.z })
      }
      pts.push({ x: ax, z: to.z })
      pts.push({ x: to.x, z: to.z })
    }
    // de-dup + cumulative distance
    const out: { x: number; z: number; d: number }[] = []
    for (const p of pts) {
      const last = out[out.length - 1]
      if (last && Math.hypot(p.x - last.x, p.z - last.z) < 0.02) continue
      out.push({ ...p, d: last ? last.d + Math.hypot(p.x - last.x, p.z - last.z) : 0 })
    }
    return out
  }

  private startWalk(to: P2 & { row: number | null }, endLook: THREE.Vector3 | null, sit: SeatNode | null, after: Where) {
    if (this.walk || this.sitAnim) return false
    const pts = this.plan(to)
    const len = pts[pts.length - 1].d
    const endPos = new THREE.Vector3(to.x, this.floorY(to.z) + EYE_STAND, to.z)
    const look = endLook ?? endPos.clone().add(new THREE.Vector3(0, 0, -1))
    const a = this.lookAtAngles(sit ? this.seatedEye(sit) : endPos, look)
    this.walk = {
      pts,
      len,
      t0: performance.now(),
      dur: len < 0.05 ? 350 : THREE.MathUtils.clamp((len / 1.7) * 1000, 900, 5200),
      endYaw: a.yaw,
      endPitch: a.pitch,
      focus: sit ? new THREE.Vector3(sit.x, sit.y + 0.8, sit.z) : look.clone(),
      sit,
      after,
      startYaw: this.camera.rotation.y,
      startPitch: this.camera.rotation.x,
    }
    this.dragYaw = this.dragPitch = 0
    this.here = { x: to.x, z: to.z, row: to.row }
    this.setWhere({ kind: 'walking' })
    return true
  }

  private posAt(dist: number) {
    const pts = this.walk!.pts
    for (let i = 1; i < pts.length; i++) {
      if (dist <= pts[i].d || i === pts.length - 1) {
        const a = pts[i - 1],
          b = pts[i]
        const k = b.d === a.d ? 1 : THREE.MathUtils.clamp((dist - a.d) / (b.d - a.d), 0, 1)
        return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }
      }
    }
    return pts[0]
  }

  /** walk in through the door when the scene opens */
  private enter() {
    this.here = { x: HALLW / 2 + 1.6, z: DOOR_Z, row: null }
    this.pos.set(this.here.x, EYE_STAND, DOOR_Z)
    this.camera.position.copy(this.pos)
    this.camera.rotation.set(0, Math.PI / 2, 0)
    const look = new THREE.Vector3(-1, 1.4, 7)
    this.startWalk({ x: AISLE - 0.2, z: DOOR_Z, row: null }, look, null, { kind: 'entrance' })
    this.walk!.dur = 2600
  }

  goEntrance() {
    const look = new THREE.Vector3(-1, 1.4, 7)
    this.startWalk({ x: AISLE - 0.2, z: DOOR_Z, row: null }, look, null, { kind: 'entrance' })
  }

  /** stand in the aisle beside a section, looking across its rows */
  goSection(sec: SectionId) {
    const rows = this.rows.filter((r) => r.section === sec)
    if (!rows.length) return
    const mid = rows[Math.floor(rows.length / 2)]
    const side = this.here.x >= 0 ? 1 : -1
    const z = this.walkZ(mid)
    const look = new THREE.Vector3(0, mid.y + 0.4, mid.z + 0.6)
    this.startWalk({ x: side * AISLE, z, row: null }, look, null, { kind: 'aisle', section: sec })
  }

  /** walk along the rows to a seat and sit down */
  goSeat(id: string) {
    const s = this.byId.get(id)
    if (!s) return
    if (this.where.kind === 'seated' && this.where.seat === id) return
    if (this.where.kind === 'seated') {
      // stand up first, then walk
      const cur = this.byId.get(this.where.seat)!
      this.standUp(() => this.goSeat(id), cur)
      return
    }
    this.startWalk({ x: s.x, z: this.walkZ(s.row), row: s.row.idx }, this.screenTarget(s.x), s, { kind: 'seated', seat: s.id })
  }

  standUp(then?: () => void, seat?: SeatNode) {
    const s = seat ?? (this.where.kind === 'seated' ? this.byId.get(this.where.seat) : null)
    if (!s || this.walk || this.sitAnim) return
    const to = new THREE.Vector3(s.x, s.row.y + EYE_STAND, this.walkZ(s.row))
    const a = this.lookAtAngles(to, this.screenTarget(s.x))
    this.sitAnim = { from: this.camera.position.clone(), to, yaw0: this.camera.rotation.y, yaw1: a.yaw, p0: this.camera.rotation.x, p1: a.pitch - 0.1, t0: performance.now(), dur: 650, after: { kind: 'row', row: s.row.r } }
    this.here = { x: s.x, z: this.walkZ(s.row), row: s.row.idx }
    this.afterSit = then ?? null
    this.setWhere({ kind: 'walking' })
  }
  private afterSit: (() => void) | null = null

  /** turn the head left/right (radians, + = left), smoothly */
  turn(delta: number) {
    if (this.walk || this.sitAnim) return
    this.turnAnim = { from: this.dragYaw, to: this.dragYaw + delta, t0: performance.now(), dur: 420 }
  }
  private turnAnim: { from: number; to: number; t0: number; dur: number } | null = null

  /** nearest free seat in the same row; side 'right'/'left' as seen facing the screen */
  neighbour(id: string, side: 'right' | 'left'): string | null {
    const s = this.byId.get(id)
    if (!s) return null
    const step = side === 'right' ? -1 : 1 // seat 1 is on the right
    for (let n = s.n + step; n >= 1 && n <= s.row.n; n += step) {
      const cand = s.row.r + n
      const st = this.states.get(cand) ?? 'avail'
      if (st === 'avail' || st === 'mine') return cand
    }
    return null
  }

  /** slide sideways from the current seat to another seat in the same row, staying seated */
  shiftSeat(id: string) {
    const to = this.byId.get(id)
    if (!to || this.walk || this.sitAnim) return
    if (this.where.kind !== 'seated') return this.goSeat(id)
    const from = this.byId.get(this.where.seat)!
    if (from.row !== to.row) return this.goSeat(id)
    const eye = this.seatedEye(to)
    const a = this.lookAtAngles(eye, this.screenTarget(to.x))
    const dur = THREE.MathUtils.clamp(Math.abs(to.x - from.x) * 520, 500, 1600)
    this.sitAnim = { from: this.camera.position.clone(), to: eye, yaw0: this.camera.rotation.y, yaw1: a.yaw, p0: this.camera.rotation.x, p1: a.pitch, t0: performance.now(), dur, after: { kind: 'seated', seat: id } }
    this.here = { x: to.x, z: this.walkZ(to.row), row: to.row.idx }
    this.setWhere({ kind: 'walking' })
  }

  private setWhere(w: Where) {
    this.where = w
    this.opts.onWhere(w)
  }

  /* =============================== look: drag + gyroscope =============================== */
  /** Must be called from a user gesture (iOS asks for permission). */
  async enableGyro(): Promise<boolean> {
    const DOE = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined
    if (!DOE) return false
    try {
      if (typeof DOE.requestPermission === 'function') {
        const r = await DOE.requestPermission()
        if (r !== 'granted') return false
      }
    } catch {
      return false
    }
    window.addEventListener('deviceorientation', this.onOrient)
    this.gyro.on = true
    this.gyro.has = false
    return true
  }
  disableGyro() {
    window.removeEventListener('deviceorientation', this.onOrient)
    this.gyro.on = false
  }
  get gyroOn() {
    return this.gyro.on
  }

  private q = new THREE.Quaternion()
  private onOrient = (e: DeviceOrientationEvent) => {
    if (e.alpha === null || e.beta === null || e.gamma === null) return
    const deg = THREE.MathUtils.degToRad
    const euler = new THREE.Euler(deg(e.beta), deg(e.alpha), -deg(e.gamma), 'YXZ')
    this.q.setFromEuler(euler)
    this.q.multiply(new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5))) // camera looks out the back of the device
    const orient = deg((screen.orientation?.angle as number) ?? 0)
    this.q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -orient))
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(this.q)
    const yaw = Math.atan2(-f.x, -f.z)
    const pitch = Math.asin(THREE.MathUtils.clamp(f.y, -1, 1))
    if (!this.gyro.has) {
      this.gyro.yaw0 = yaw
      this.gyro.pitch0 = pitch
      this.gyro.has = true
    }
    this.gyro.yaw = yaw
    this.gyro.pitch = pitch
    this.dirty = true
  }
  private rezeroGyro() {
    this.gyro.yaw0 = this.gyro.yaw
    this.gyro.pitch0 = this.gyro.pitch
  }

  private onKey = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
    if (e.key === 'ArrowLeft') this.turn(0.5)
    else if (e.key === 'ArrowRight') this.turn(-0.5)
  }
  private onDown = (e: PointerEvent) => {
    this.down = { x: e.clientX, y: e.clientY, yaw: this.dragYaw, pitch: this.dragPitch, moved: false }
    this.renderer.domElement.style.cursor = 'grabbing'
  }
  private onMove = (e: PointerEvent) => {
    if (!this.down || this.walk || this.sitAnim) return
    const dx = e.clientX - this.down.x,
      dy = e.clientY - this.down.y
    if (Math.hypot(dx, dy) > 6) this.down.moved = true
    const k = (this.camera.fov / this.el.clientHeight) * (Math.PI / 180) * 1.1
    this.dragYaw = this.down.yaw + dx * k
    this.dragPitch = THREE.MathUtils.clamp(this.down.pitch + dy * k, -1.0, 1.0)
    this.dirty = true
  }
  private onUp = (e: PointerEvent) => {
    if (!this.down) return
    const tap = !this.down.moved
    this.down = null
    this.renderer.domElement.style.cursor = 'grab'
    if (!tap || this.walk || this.sitAnim) return
    const s = this.pickAt(e.clientX, e.clientY)
    if (s && this.opts.onSeatTap(s)) this.goSeat(s)
  }
  private onHover = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || this.down || this.walk) return
    const id = this.pickAt(e.clientX, e.clientY)
    const st = id ? this.states.get(id) ?? 'avail' : null
    this.renderer.domElement.style.cursor = id && (st === 'avail' || st === 'mine') ? 'pointer' : 'grab'
    this.setHover(id && st === 'avail' ? id : null)
  }
  private setHover(id: string | null) {
    if (id === this.hovered) return
    this.hovered = id
    this.paint()
  }
  private pickAt(cx: number, cy: number): string | null {
    const r = this.renderer.domElement.getBoundingClientRect()
    if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return null
    this.ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), this.camera)
    const hits = this.ray.intersectObjects([...this.cushions, ...this.backs, ...this.people], false)
    const h = hits[0]
    if (!h || h.instanceId === undefined) return null
    const obj = h.object as THREE.InstancedMesh
    if (this.people.includes(obj)) return this.peopleSeats[h.instanceId] ?? null
    const m = this.cushions.includes(obj) ? this.cushions.indexOf(obj) : this.backs.indexOf(obj)
    return this.seats.find((s) => s.mesh === m && s.index === h.instanceId)?.id ?? null
  }

  /* =============================== loop =============================== */
  private resize() {
    const w = this.el.clientWidth,
      h = this.el.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.renderer.domElement.style.width = w + 'px'
    this.renderer.domElement.style.height = h + 'px'
    this.camera.aspect = w / h
    this.camera.fov = w / h < 1 ? 78 : this.mobile ? 72 : 62
    this.camera.updateProjectionMatrix()
    this.dirty = true
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop)
    const now = performance.now()
    if (this.walk) {
      const w = this.walk
      const k = Math.min(1, (now - w.t0) / w.dur)
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2 // ease in-out
      const dist = e * w.len
      const p = this.posAt(dist)
      const ahead = this.posAt(Math.min(w.len, dist + 0.6))
      const bob = Math.sin((dist / 0.72) * Math.PI * 2) * 0.022 * Math.min(1, k * 6, (1 - k) * 6)
      this.camera.position.set(p.x, this.floorY(p.z) + EYE_STAND + bob, p.z)
      // look where you walk, then turn towards the target near the end
      const dx = ahead.x - p.x,
        dz = ahead.z - p.z
      const moving = Math.hypot(dx, dz) > 0.02
      const pathYaw = moving ? Math.atan2(-dx, -dz) : w.endYaw
      // keep an eye on where you're heading (the seats), not only on your feet
      const fYaw = Math.atan2(-(w.focus.x - p.x), -(w.focus.z - p.z))
      const travelYaw = pathYaw + angDiff(pathYaw, fYaw) * 0.6
      const slope = moving ? (this.floorY(ahead.z) - this.floorY(p.z)) / Math.max(0.2, Math.hypot(dx, dz)) : 0
      const travelPitch = THREE.MathUtils.clamp(slope * 0.25 - 0.1, -0.3, 0.15)
      const startBlend = smooth(Math.min(1, k * 4))
      const endBlend = smooth(THREE.MathUtils.clamp((k - 0.72) / 0.28, 0, 1))
      let yaw = w.startYaw + angDiff(w.startYaw, travelYaw) * startBlend
      yaw = yaw + angDiff(yaw, w.endYaw) * endBlend
      let pitch = w.startPitch + (travelPitch - w.startPitch) * startBlend
      pitch = pitch + ((w.sit ? 0 : w.endPitch) - pitch) * endBlend
      this.camera.rotation.set(pitch, yaw, 0)
      if (k >= 1) {
        this.walk = null
        if (w.sit) {
          const to = this.seatedEye(w.sit)
          const a = this.lookAtAngles(to, this.screenTarget(w.sit.x))
          this.sitAnim = { from: this.camera.position.clone(), to, yaw0: yaw, yaw1: a.yaw, p0: pitch, p1: a.pitch, t0: now, dur: 750, after: w.after }
        } else {
          this.baseYaw = w.endYaw
          this.basePitch = w.endPitch
          this.rezeroGyro()
          this.setWhere(w.after)
        }
      }
      this.dirty = true
    } else if (this.sitAnim) {
      const a = this.sitAnim
      const k = Math.min(1, (now - a.t0) / a.dur)
      const e = smooth(k)
      this.camera.position.lerpVectors(a.from, a.to, e)
      // a small dip as you lower into the seat
      if (a.to.y < a.from.y) this.camera.position.y -= Math.sin(k * Math.PI) * 0.04
      else if (Math.abs(a.to.y - a.from.y) < 0.01) this.camera.position.y += Math.sin(k * Math.PI) * 0.06
      this.camera.rotation.set(a.p0 + (a.p1 - a.p0) * e, a.yaw0 + angDiff(a.yaw0, a.yaw1) * e, 0)
      if (k >= 1) {
        this.sitAnim = null
        this.baseYaw = a.yaw1
        this.basePitch = a.p1
        this.dragYaw = this.dragPitch = 0
        this.rezeroGyro()
        this.setWhere(a.after)
        const then = this.afterSit
        this.afterSit = null
        then?.()
      }
      this.dirty = true
    } else {
      if (this.turnAnim) {
        const k = Math.min(1, (now - this.turnAnim.t0) / this.turnAnim.dur)
        this.dragYaw = this.turnAnim.from + (this.turnAnim.to - this.turnAnim.from) * smooth(k)
        if (k >= 1) this.turnAnim = null
      }
      // free look
      const gy = this.gyro.on && this.gyro.has ? angDiff(this.gyro.yaw0, this.gyro.yaw) : 0
      const gp = this.gyro.on && this.gyro.has ? this.gyro.pitch - this.gyro.pitch0 : 0
      const pitch = THREE.MathUtils.clamp(this.basePitch + this.dragPitch + gp, -1.1, 1.1)
      const yaw = this.baseYaw + this.dragYaw + gy
      if (Math.abs(this.camera.rotation.x - pitch) > 1e-4 || Math.abs(this.camera.rotation.y - yaw) > 1e-4) {
        // light smoothing keeps the gyroscope steady
        const f = this.gyro.on ? 0.35 : 1
        this.camera.rotation.set(this.camera.rotation.x + (pitch - this.camera.rotation.x) * f, this.camera.rotation.y + angDiff(this.camera.rotation.y, yaw) * f, 0)
        this.dirty = true
      }
    }
    if (this.dirty) {
      this.dirty = false
      this.renderer.render(this.scene, this.camera)
    }
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    this.disableGyro()
    window.removeEventListener('pointermove', this.onMove)
    window.removeEventListener('pointerup', this.onUp)
    window.removeEventListener('keydown', this.onKey)
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.geometry) m.geometry.dispose()
      const mat = m.material as THREE.Material | THREE.Material[] | undefined
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
      else mat?.dispose()
    })
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
