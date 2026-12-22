import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Layout } from '../data/hallLayout'
import type { SectionId } from '../data/catalog'

/* Interactive 3D cinema hall, generated from the hall's seat map (the same data the admin
   seat-layout editor produces). Three camera modes, matching the reference videos:
   overview → section → view from a seat. Renders on demand to keep phones cool. */

export type SeatState = 'avail' | 'booked' | 'held' | 'mine'
export type Mode = { kind: 'overview' } | { kind: 'section'; section: SectionId } | { kind: 'seat'; seat: string }

type SeatNode = { id: string; row: string; n: number; section: SectionId; recliner: boolean; x: number; y: number; z: number; mesh: 0 | 1; index: number }

export type HallOptions = {
  layout: Layout
  states: Map<string, SeatState>
  screenImage: string
  screenMode: 'wide' | 'poster'
  tint: string
  onSeatClick: (id: string) => void
  onSectionClick: (s: SectionId) => void
  onHover: (id: string | null) => void
  onFrame: () => void
}

const COLORS = {
  avail: new THREE.Color('#7a2a3f'),
  availPrem: new THREE.Color('#5a1c2b'),
  booked: new THREE.Color('#3a3437'),
  held: new THREE.Color('#8a6a3a'),
  mine: new THREE.Color('#e7c992'),
  hover: new THREE.Color('#b45a72'),
}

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

export class HallScene {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  camera: THREE.PerspectiveCamera
  private controls: OrbitControls
  private seats: SeatNode[] = []
  private byId = new Map<string, SeatNode>()
  private cushions: THREE.InstancedMesh[] = []
  private backs: THREE.InstancedMesh[] = []
  private ray = new THREE.Raycaster()
  private ptr = new THREE.Vector2()
  private hovered: string | null = null
  private states: Map<string, SeatState>
  private dirty = true
  private raf = 0
  private tween: { from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; fovFrom: number; fovTo: number; t0: number; dur: number } | null = null
  private down: { x: number; y: number } | null = null
  mode: Mode = { kind: 'overview' }
  hallDepth = 0
  screenY = 0
  sectionCenters = new Map<SectionId, THREE.Vector3>()
  private ro: ResizeObserver
  private opts: HallOptions
  private screenMat!: THREE.MeshBasicMaterial

  constructor(private el: HTMLElement, opts: HallOptions) {
    this.opts = opts
    this.states = opts.states
    const mobile = matchMedia('(max-width: 767px)').matches
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.75 : 2))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.25
    this.renderer.shadowMap.enabled = !mobile
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.domElement.style.display = 'block'
    this.renderer.domElement.style.touchAction = 'none'
    el.appendChild(this.renderer.domElement)

    this.scene.background = new THREE.Color('#0c0b0d')
    this.scene.fog = new THREE.Fog('#0c0b0d', 40, 95)
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200)

    this.build(opts.layout, mobile)

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.08
    this.controls.enablePan = false
    this.controls.minDistance = 6
    this.controls.maxDistance = 46
    this.controls.minPolarAngle = 0.35
    this.controls.maxPolarAngle = 1.25
    this.controls.addEventListener('change', () => {
      this.dirty = true
    })

    const cv = this.renderer.domElement
    cv.addEventListener('pointerdown', this.onDown)
    cv.addEventListener('pointerup', this.onUp)
    cv.addEventListener('pointermove', this.onMove)
    cv.addEventListener('pointerleave', () => this.setHover(null))

    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(el)
    this.resize()
    this.setMode({ kind: 'overview' }, true)
    this.loop()
  }

  /* ---------------- scene ---------------- */
  private build(layout: Layout, mobile: boolean) {
    const S = this.scene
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
    }

    // rows
    type RI = { r: string; z: number; y: number; prem: boolean; n: number; pitch: number; section: SectionId; depth: number }
    const rows: RI[] = []
    let z = 1.4,
      y = 0
    layout.rows.forEach((row, i) => {
      const prem = row.recliner
      const depth = prem ? 1.7 : 1.15
      if (i >= 3 || layout.rows.every((r) => r.recliner)) y += i === 0 ? 0 : prem ? 0.55 : 0.42
      rows.push({ r: row.letter, z, y, prem, n: row.seats, pitch: prem ? 1.05 : 0.62, section: row.section, depth })
      z += depth
    })
    const HALLW = 15.5
    const HALLD = z + 2
    this.hallDepth = HALLD

    rows.forEach((ri) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(HALLW, ri.y + 0.4, ri.depth), M.carpet)
      m.position.set(0, (ri.y + 0.4) / 2 - 0.4, ri.z + ri.depth / 2 - 0.2)
      m.receiveShadow = true
      S.add(m)
      ;[-1, 1].forEach((sx) => {
        const l = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.025, 0.03), M.lamp)
        l.position.set(sx * (HALLW / 2 - 0.75), ri.y + 0.01, ri.z - 0.21)
        S.add(l)
      })
    })
    const fl = new THREE.Mesh(new THREE.BoxGeometry(HALLW, 0.4, 8), M.carpet)
    fl.position.set(0, -0.2, 0)
    fl.receiveShadow = true
    S.add(fl)

    const wallH = 3.4
    ;[-1, 1].forEach((sx) => {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.3, wallH, HALLD + 4), M.wall)
      w.position.set(sx * (HALLW / 2 + 0.15), wallH / 2 - 0.4, HALLD / 2 - 2)
      w.receiveShadow = true
      S.add(w)
      for (let k = 0; k < 5; k++) {
        const zz = 2 + k * (HALLD / 5)
        const sc = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.7, 0.18), M.lamp)
        sc.position.set(sx * (HALLW / 2 - 0.02), 1.6 + k * 0.3, zz)
        S.add(sc)
        if (!mobile || k % 2 === 0) {
          const pl = new THREE.PointLight('#ffb36b', 2.2, 7, 2)
          pl.position.set(sx * (HALLW / 2 - 0.6), 1.8 + k * 0.3, zz)
          S.add(pl)
        }
      }
    })
    const bw = new THREE.Mesh(new THREE.BoxGeometry(HALLW + 0.6, wallH, 0.3), M.wall)
    bw.position.set(0, wallH / 2 - 0.4, HALLD - 0.5)
    S.add(bw)

    // screen
    const scrW = 13.2,
      scrH = scrW / 2.39
    this.screenY = 1.6 + scrH / 2
    this.screenMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(scrW, scrH), this.screenMat)
    scr.position.set(0, this.screenY, -2.6)
    S.add(scr)
    this.loadScreen(this.opts.screenImage, this.opts.screenMode, this.opts.tint)
    const fr = new THREE.Mesh(new THREE.BoxGeometry(scrW + 0.6, scrH + 0.6, 0.1), new THREE.MeshStandardMaterial({ color: '#050505', roughness: 1 }))
    fr.position.set(0, this.screenY, -2.66)
    S.add(fr)
    const fw = new THREE.Mesh(new THREE.BoxGeometry(HALLW + 0.6, 9, 0.3), new THREE.MeshStandardMaterial({ color: '#0a0909' }))
    fw.position.set(0, 4.1, -2.85)
    S.add(fw)

    const spill = new THREE.SpotLight('#f0b27a', 1.8, 40, 0.9, 0.8, 1.4)
    spill.position.set(0, this.screenY, -2.2)
    spill.target.position.set(0, 0, 10)
    S.add(spill, spill.target)
    S.add(new THREE.HemisphereLight('#4a3a44', '#0b0809', 0.6))
    const key = new THREE.DirectionalLight('#ffe1c2', 0.55)
    key.position.set(-8, 18, -6)
    key.castShadow = !mobile
    key.shadow.mapSize.set(1024, 1024)
    Object.assign(key.shadow.camera, { left: -14, right: 14, top: 20, bottom: -6 })
    key.shadow.bias = -0.0005
    S.add(key)

    // seats
    const seatGeo = rounded(0.5, 0.12, 0.5, 0.06, 0.04),
      backGeo = rounded(0.52, 0.62, 0.12, 0.08, 0.04),
      armGeo = new THREE.BoxGeometry(0.07, 0.12, 0.55)
    const pSeatGeo = rounded(0.82, 0.2, 0.72, 0.1, 0.05),
      pBackGeo = rounded(0.84, 0.78, 0.2, 0.12, 0.05),
      pArmGeo = new THREE.BoxGeometry(0.16, 0.32, 0.8)
    const counts = [0, 0]
    rows.forEach((ri) => {
      for (let c = 1; c <= ri.n; c++) {
        const mesh = ri.prem ? 1 : 0
        const s: SeatNode = { id: ri.r + c, row: ri.r, n: c, section: ri.section, recliner: ri.prem, x: -(c - (ri.n + 1) / 2) * ri.pitch, y: ri.y, z: ri.z + 0.35, mesh, index: counts[mesh]++ }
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
    // armrests
    ;[false, true].forEach((pr) => {
      const list: { x: number; y: number; z: number }[] = []
      rows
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
    // row letters on aisle ends
    rows.forEach((ri) => {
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
        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }))
        p.position.set(sx * (half + 0.02), ri.y + 0.62, ri.z + 0.36)
        p.rotation.y = (sx * Math.PI) / 2
        S.add(p)
      })
    })
    // section centres
    for (const sec of layout.sections) {
      const ss = this.seats.filter((s) => s.section === sec)
      if (!ss.length) continue
      const c = new THREE.Vector3()
      ss.forEach((s) => c.add(new THREE.Vector3(s.x, s.y + 0.5, s.z)))
      c.divideScalar(ss.length)
      this.sectionCenters.set(sec, c)
    }
    this.paint()
  }

  private loadScreen(src: string, mode: 'wide' | 'poster', tint: string) {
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
        // poster art: blurred fill + centred poster, like a title card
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

  /* ---------------- state ---------------- */
  setStates(states: Map<string, SeatState>) {
    this.states = states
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

  /* ---------------- camera ---------------- */
  private shot(mode: Mode) {
    const aspect = this.camera.aspect || 1.5
    const narrow = aspect < 1
    if (mode.kind === 'overview') {
      const target = new THREE.Vector3(0, 0.2, this.hallDepth * 0.42)
      const dir = new THREE.Vector3(-7, 21, this.hallDepth * 0.58 + 9).normalize()
      const k = Math.pow(Math.max(1, 1.5 / aspect), 0.85)
      return { pos: target.clone().add(dir.multiplyScalar(26 * k)), target, fov: 34 }
    }
    if (mode.kind === 'section') {
      const c = this.sectionCenters.get(mode.section) ?? new THREE.Vector3(0, 0, this.hallDepth / 2)
      const k = narrow ? 1.5 : 1
      return { pos: c.clone().add(new THREE.Vector3(-3.6 * k, 6 * k, 7.2 * k)), target: c.clone().add(new THREE.Vector3(0.3, -0.2, -1.2)), fov: 32 }
    }
    const s = this.byId.get(mode.seat)!
    return { pos: new THREE.Vector3(s.x, s.y + (s.recliner ? 1.05 : 1.2), s.z + 0.12), target: new THREE.Vector3(s.x * 0.25, this.screenY * 0.92, -2.6), fov: narrow ? 64 : 50 }
  }

  setMode(mode: Mode, instant = false) {
    this.mode = mode
    const { pos, target, fov } = this.shot(mode)
    this.controls.enabled = mode.kind !== 'seat'
    this.controls.enableRotate = mode.kind !== 'seat'
    this.controls.enableZoom = mode.kind !== 'seat'
    if (instant) {
      this.camera.position.copy(pos)
      this.controls.target.copy(target)
      this.camera.fov = fov
      this.camera.updateProjectionMatrix()
      this.camera.lookAt(target)
      this.dirty = true
      return
    }
    this.tween = { from: this.camera.position.clone(), to: pos, tFrom: this.controls.target.clone(), tTo: target, fovFrom: this.camera.fov, fovTo: fov, t0: performance.now(), dur: 950 }
  }

  zoom(f: number) {
    const dir = this.camera.position.clone().sub(this.controls.target)
    const len = THREE.MathUtils.clamp(dir.length() * f, this.controls.minDistance, this.controls.maxDistance)
    this.camera.position.copy(this.controls.target.clone().add(dir.setLength(len)))
    this.dirty = true
  }
  rotate(rad: number) {
    const dir = this.camera.position.clone().sub(this.controls.target)
    dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), rad)
    this.camera.position.copy(this.controls.target.clone().add(dir))
    this.dirty = true
  }
  reset() {
    this.setMode(this.mode)
  }

  /** world → CSS pixels inside the container; null when behind the camera */
  project(v: THREE.Vector3) {
    const p = v.clone().project(this.camera)
    if (p.z > 1) return null
    const r = this.el.getBoundingClientRect()
    return { x: ((p.x + 1) / 2) * r.width, y: ((1 - p.y) / 2) * r.height }
  }
  seatPos(id: string) {
    const s = this.byId.get(id)
    return s ? new THREE.Vector3(s.x, s.y + 0.9, s.z) : null
  }
  seatInfo(id: string) {
    return this.byId.get(id) ?? null
  }

  /* ---------------- input ---------------- */
  private pick(e: PointerEvent) {
    const r = this.renderer.domElement.getBoundingClientRect()
    this.ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    this.ray.setFromCamera(this.ptr, this.camera)
    const hits = this.ray.intersectObjects([...this.cushions, ...this.backs], false)
    if (!hits.length || hits[0].instanceId === undefined) return null
    const obj = hits[0].object as THREE.InstancedMesh
    const m = this.cushions.includes(obj) ? this.cushions.indexOf(obj) : this.backs.indexOf(obj)
    return this.seats.find((s) => s.mesh === m && s.index === hits[0].instanceId) ?? null
  }
  private onDown = (e: PointerEvent) => {
    this.down = { x: e.clientX, y: e.clientY }
  }
  private onUp = (e: PointerEvent) => {
    if (!this.down) return
    const moved = Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y)
    this.down = null
    if (moved > 6 || this.mode.kind === 'seat') return
    const s = this.pick(e)
    if (!s) return
    if (this.mode.kind === 'overview') this.opts.onSectionClick(s.section)
    else this.opts.onSeatClick(s.id)
  }
  private onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || this.down) return
    const s = this.pick(e)
    const id = s && this.mode.kind !== 'seat' ? s.id : null
    this.renderer.domElement.style.cursor = id ? 'pointer' : this.mode.kind === 'seat' ? 'default' : 'grab'
    this.setHover(this.mode.kind === 'section' ? id : null)
  }
  private setHover(id: string | null) {
    if (id === this.hovered) return
    this.hovered = id
    this.paint()
    this.opts.onHover(id)
  }

  /* ---------------- loop ---------------- */
  private resize() {
    const w = this.el.clientWidth,
      h = this.el.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.renderer.domElement.style.width = w + 'px'
    this.renderer.domElement.style.height = h + 'px'
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    if (!this.tween) this.setMode(this.mode, true)
    this.dirty = true
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop)
    if (this.tween) {
      const tw = this.tween
      const k = Math.min(1, (performance.now() - tw.t0) / tw.dur)
      const e = 1 - Math.pow(1 - k, 4)
      this.camera.position.lerpVectors(tw.from, tw.to, e)
      this.controls.target.lerpVectors(tw.tFrom, tw.tTo, e)
      this.camera.fov = tw.fovFrom + (tw.fovTo - tw.fovFrom) * e
      this.camera.updateProjectionMatrix()
      this.camera.lookAt(this.controls.target)
      if (k >= 1) this.tween = null
      this.dirty = true
    } else if (this.controls.enabled) {
      this.controls.update()
    } else {
      this.camera.lookAt(this.controls.target)
    }
    if (this.dirty) {
      this.dirty = false
      this.renderer.render(this.scene, this.camera)
      this.opts.onFrame()
    }
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    this.controls.dispose()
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
