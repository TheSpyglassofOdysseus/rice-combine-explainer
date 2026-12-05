// Procedural rice combine harvester (crawler / full-feed type).
// Units: meters. +X = direction of travel, +Y = up, +Z = machine's left side.
// No imports: call buildCombine(THREE) with any three.js build (r150+).
function buildCombine(THREE, opts = {}) {
  const PI = Math.PI;
  const M = {};
  const mat = (name, p) => { const m = new THREE.MeshStandardMaterial(p); m.name = name; M[name] = m; return m; };
  const bodyColor = opts.bodyColor ?? 0xe9e9e4;
  const accentColor = opts.accentColor ?? 0xd84a1b;
  mat('Paint_Body', { color: bodyColor, roughness: 0.42, metalness: 0.15 });
  mat('Paint_Accent', { color: accentColor, roughness: 0.42, metalness: 0.15 });
  // "Shell" materials are the outer skin panels; the viewer fades these for the cutaway view.
  mat('Shell_Body', { color: bodyColor, roughness: 0.42, metalness: 0.15 });
  mat('Shell_Accent', { color: accentColor, roughness: 0.42, metalness: 0.15 });
  mat('Shell_Dark', { color: 0x2b2f33, roughness: 0.6, metalness: 0.4 });
  mat('Metal_Dark', { color: 0x2b2f33, roughness: 0.6, metalness: 0.45 });
  mat('Steel', { color: 0x9aa1a8, roughness: 0.32, metalness: 0.85 });
  mat('Steel_DS', { color: 0xa9b0b6, roughness: 0.35, metalness: 0.8, side: THREE.DoubleSide });
  mat('Inner', { color: 0x6b737b, roughness: 0.55, metalness: 0.5 });
  mat('Inner_DS', { color: 0x6b737b, roughness: 0.55, metalness: 0.5, side: THREE.DoubleSide });
  mat('Rubber', { color: 0x171717, roughness: 0.92, metalness: 0.0 });
  mat('Glass', { color: 0x9cc3d5, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.32, depthWrite: false });
  mat('Seat', { color: 0x1f1f1f, roughness: 0.85 });
  mat('Lens', { color: 0xffffff, emissive: 0xfff1c2, emissiveIntensity: 1.2, roughness: 0.2 });
  mat('Beacon', { color: 0xff9a1a, emissive: 0xff7800, emissiveIntensity: 0.9, roughness: 0.3 });
  mat('Grain', { color: 0xd8b24c, roughness: 0.85 });
  mat('Warning', { color: 0xf0c000, roughness: 0.5 });
  mat('Header_Steel', { color: opts.headerColor ?? 0x34373b, roughness: 0.55, metalness: 0.55 });
  mat('Grille', { color: 0x2a2d30, roughness: 0.8, metalness: 0.3 });
  mat('Canopy', { color: opts.canopyColor ?? 0xb3603a, roughness: 0.85, side: THREE.DoubleSide });
  mat('Op_Shirt', { color: 0x2f6f6a, roughness: 0.9 });
  mat('Op_Pants', { color: 0x8c8375, roughness: 0.9 });
  mat('Op_Skin', { color: 0xa8764f, roughness: 0.8 });
  mat('Op_Hat', { color: 0xd9c48f, roughness: 0.9 });

  const root = new THREE.Group(); root.name = 'RiceCombine';
  const anchors = {};
  const shellMeshes = [];

  // ---------- helpers ----------
  const grp = (name, parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.name = name; g.position.set(x, y, z); parent.add(g); return g; };
  const mesh = (name, geo, m, parent) => {
    const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = true; o.receiveShadow = true; parent.add(o);
    if (m.name.startsWith('Shell_')) shellMeshes.push(o);
    return o;
  };
  const bmm = (name, x0, x1, y0, y1, z0, z1, m, parent) => {
    const o = mesh(name, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m, parent);
    o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return o;
  };
  const cylGeo = (r, h, axis = 'y', seg = 24, rTop = r, open = false) => {
    const g = new THREE.CylinderGeometry(rTop, r, h, seg, 1, open);
    if (axis === 'x') g.rotateZ(-PI / 2); else if (axis === 'z') g.rotateX(PI / 2);
    return g;
  };
  // box spanning two 3D points
  const beamGeo = (p0, p1, t, t2 = t) => {
    const a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1);
    const len = a.distanceTo(b);
    const g = new THREE.BoxGeometry(len, t, t2);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), b.clone().sub(a).normalize());
    g.applyQuaternion(q); const mid = a.clone().add(b).multiplyScalar(0.5); g.translate(mid.x, mid.y, mid.z);
    return g;
  };
  const rodGeo = (p0, p1, r, seg = 10) => {
    const a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1);
    const g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
    const mid = a.clone().add(b).multiplyScalar(0.5); g.translate(mid.x, mid.y, mid.z); return g;
  };
  // merge geometries (position/normal/uv), non-indexed
  const merge = (geos) => {
    const parts = geos.map(g => (g.index ? g.toNonIndexed() : g));
    const out = new THREE.BufferGeometry();
    for (const key of ['position', 'normal', 'uv']) {
      if (!parts.every(p => p.attributes[key])) continue;
      const size = parts[0].attributes[key].itemSize;
      const total = parts.reduce((s, p) => s + p.attributes[key].count, 0);
      const arr = new Float32Array(total * size); let off = 0;
      for (const p of parts) { arr.set(p.attributes[key].array, off); off += p.attributes[key].array.length; }
      out.setAttribute(key, new THREE.BufferAttribute(arr, size));
    }
    return out;
  };
  // helicoid flight (auger blade) along the given axis
  const helicoid = (rIn, rOut, len, turns, axis = 'z', seg = 0) => {
    const n = seg || Math.max(24, Math.round(turns * 28));
    const pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = t * turns * 2 * PI, s = -len / 2 + t * len;
      for (const r of [rIn, rOut]) {
        const u = Math.cos(a) * r, v = Math.sin(a) * r;
        if (axis === 'z') pos.push(u, v, s); else if (axis === 'x') pos.push(s, u, v); else pos.push(u, s, v);
      }
      if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  };

  // =====================================================================
  // UNDERCARRIAGE: rubber crawler tracks
  // =====================================================================
  const under = grp('Undercarriage', root);
  const TR = { xF: 0.72, xR: -1.32, r: 0.27, cy: 0.27, w: 0.44, t: 0.055, gauge: 0.74, lugs: 58 };
  TR.L = TR.xF - TR.xR; TR.P = 2 * TR.L + 2 * PI * TR.r;
  // point on the track loop at arc distance s (0 = rear bottom, moving forward along the ground)
  const trackPoint = (s) => {
    const { xF, xR, r, cy, L } = TR; s = ((s % TR.P) + TR.P) % TR.P;
    if (s < L) return { x: xR + s, y: cy - r, a: 0 };
    s -= L; if (s < PI * r) { const th = -PI / 2 + s / r; return { x: xF + r * Math.cos(th), y: cy + r * Math.sin(th), a: th + PI / 2 }; }
    s -= PI * r; if (s < L) return { x: xF - s, y: cy + r, a: PI };
    s -= L; const th = PI / 2 + s / r; return { x: xR + r * Math.cos(th), y: cy + r * Math.sin(th), a: th + PI / 2 };
  };
  const wheels = [];
  const lugGroups = [];
  for (const [side, zc] of [['L', TR.gauge], ['R', -TR.gauge]]) {
    const tg = grp('Track_' + side, under, 0, 0, zc);
    const s = new THREE.Shape();
    s.absarc(TR.xF, TR.cy, TR.r, -PI / 2, PI / 2, false); s.absarc(TR.xR, TR.cy, TR.r, PI / 2, 3 * PI / 2, false);
    const h = new THREE.Path();
    h.absarc(TR.xF, TR.cy, TR.r - TR.t, -PI / 2, PI / 2, false); h.absarc(TR.xR, TR.cy, TR.r - TR.t, PI / 2, 3 * PI / 2, false);
    s.holes.push(h);
    const beltGeo = new THREE.ExtrudeGeometry(s, { depth: TR.w, bevelEnabled: false, curveSegments: 20 });
    beltGeo.translate(0, 0, -TR.w / 2);
    mesh('TrackBelt_' + side, beltGeo, M.Rubber, tg);
    // lugs (tread bars) — separate meshes so the viewer can run them around the loop
    const lg = grp('TrackLugs_' + side, tg); lugGroups.push(lg);
    const lugGeo = new THREE.BoxGeometry(0.045, 0.032, TR.w * 0.96);
    for (let i = 0; i < TR.lugs; i++) {
      const p = trackPoint((i / TR.lugs) * TR.P);
      const o = mesh(`Lug_${side}_${i}`, lugGeo, M.Rubber, lg);
      o.position.set(p.x + Math.sin(p.a) * 0.016, p.y - Math.cos(p.a) * 0.016, 0); o.rotation.z = p.a;
      o.castShadow = false;
    }
    // drive sprocket (front), idler (rear), road wheels
    const wheelSpecs = [['Sprocket', TR.xF, TR.cy, TR.r - TR.t - 0.005], ['Idler', TR.xR, TR.cy, TR.r - TR.t - 0.005]];
    const nRoad = 4;
    for (let i = 0; i < nRoad; i++) wheelSpecs.push([`RoadWheel${i}`, TR.xR + 0.38 + i * (TR.L - 0.76) / (nRoad - 1), TR.cy - TR.r + TR.t + 0.085, 0.085]);
    for (const [nm, x, y, r] of wheelSpecs) {
      const wg = grp(`${nm}_${side}`, tg, x, y, 0);
      mesh(`${nm}_${side}_Rim`, cylGeo(r, TR.w * 0.62, 'z', 28), M.Metal_Dark, wg);
      mesh(`${nm}_${side}_Hub`, cylGeo(r * 0.45, TR.w * 0.7, 'z', 16), M.Steel, wg);
      // spokes so the rotation reads on camera
      const sp = [];
      for (let k = 0; k < 5; k++) { const a = k * 2 * PI / 5; sp.push(beamGeo([0, 0, TR.w * 0.33], [Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85, TR.w * 0.33], r * 0.16, 0.02)); }
      for (let k = 0; k < 5; k++) { const a = k * 2 * PI / 5; sp.push(beamGeo([0, 0, -TR.w * 0.33], [Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85, -TR.w * 0.33], r * 0.16, 0.02)); }
      mesh(`${nm}_${side}_Spokes`, merge(sp), M.Paint_Accent, wg);
      if (nm === 'Sprocket') {
        const teeth = [];
        for (let k = 0; k < 12; k++) { const a = k * 2 * PI / 12; const g = new THREE.BoxGeometry(0.05, 0.05, TR.w * 0.5); g.rotateZ(a); g.translate(Math.cos(a) * r, Math.sin(a) * r, 0); teeth.push(g); }
        mesh(`Sprocket_${side}_Teeth`, merge(teeth), M.Metal_Dark, wg);
      }
      wheels.push({ obj: wg, r });
    }
    bmm('TrackFrame_' + side, TR.xR + 0.15, TR.xF - 0.15, 0.2, 0.36, -0.08, 0.08, M.Metal_Dark, tg);
    bmm('TrackFender_' + side, TR.xR - 0.05, TR.xF + 0.05, 0.6, 0.63, -TR.w / 2 - 0.02, TR.w / 2 + 0.02, M.Metal_Dark, tg);
  }
  bmm('Chassis', -1.6, 0.98, 0.5, 0.66, -0.98, 0.98, M.Metal_Dark, under);
  anchors.tracks = [-0.3, 0.32, -1.0];

  // =====================================================================
  // HEADER: crop dividers, reel, cutter bar, header auger
  // =====================================================================
  const header = grp('Header', root);
  const HW = 1.13; // half width
  bmm('Header_Pan', 1.72, 2.56, 0.17, 0.21, -HW, HW, M.Header_Steel, header);
  bmm('Header_BackWall', 1.64, 1.72, 0.17, 0.84, -HW, HW, M.Header_Steel, header);
    bmm('Header_TopTube', 1.62, 1.74, 0.82, 0.9, -HW - 0.02, HW + 0.02, M.Metal_Dark, header);
  for (const [nm, z] of [['L', HW], ['R', -HW]]) {
    const sh = new THREE.Shape();
    sh.moveTo(1.64, 0.17); sh.lineTo(2.58, 0.17); sh.lineTo(2.58, 0.36); sh.lineTo(2.0, 0.9); sh.lineTo(1.64, 0.9); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }); g.translate(0, 0, -0.015);
    const o = mesh('Header_Side_' + nm, g, M.Header_Steel, header); o.position.z = z;
    // crop divider: pointed nose that parts the rows
    const cone = new THREE.ConeGeometry(0.075, 0.5, 16); cone.rotateZ(-PI / 2); cone.translate(2.82, 0.24, z);
    mesh('CropDivider_' + nm, cone, M.Paint_Accent, header);
    mesh('CropDividerRod_' + nm, rodGeo([2.9, 0.26, z], [2.15, 0.95, z], 0.012), M.Steel, header);
  }
  anchors.dividers = [2.85, 0.32, HW];
  // cutter bar + knife guards
  bmm('CutterBar', 2.5, 2.6, 0.155, 0.195, -HW + 0.02, HW - 0.02, M.Steel, header);
  const guards = [];
  for (let z = -HW + 0.06; z <= HW - 0.05; z += 0.076) {
    const g = new THREE.ConeGeometry(0.014, 0.14, 4); g.rotateZ(-PI / 2); g.scale(1, 0.6, 1); g.translate(2.66, 0.175, z); guards.push(g);
  }
  mesh('KnifeGuards', merge(guards), M.Metal_Dark, header);
  const knife = grp('Knife', header);
  const secs = [];
  for (let z = -HW + 0.06; z <= HW - 0.05; z += 0.076) {
    const g = new THREE.ConeGeometry(0.036, 0.07, 3); g.rotateZ(-PI / 2); g.scale(1, 0.15, 1); g.translate(2.635, 0.2, z); secs.push(g);
  }
  mesh('KnifeSections', merge(secs), M.Steel, knife);
  anchors.cutter = [2.66, 0.2, -0.55];
  // header auger: flights move crop toward the feeder on the left side
  const hAug = grp('HeaderAuger', header, 1.92, 0.38, 0);
  mesh('HeaderAuger_Tube', cylGeo(0.1, 2.18, 'z', 28), M.Inner, hAug);
  const fl = helicoid(0.1, 0.185, 1.45, 5.2, 'z'); fl.translate(0, 0, -0.33);
  mesh('HeaderAuger_Flights', fl, M.Steel_DS, hAug);
  const fingers = [];
  for (let k = 0; k < 6; k++) { const a = k * PI / 3; fingers.push(rodGeo([0, 0, 0.58], [Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0.58], 0.01)); fingers.push(rodGeo([0, 0, 0.75], [Math.cos(a + 0.5) * 0.22, Math.sin(a + 0.5) * 0.22, 0.75], 0.01)); }
  mesh('HeaderAuger_Fingers', merge(fingers), M.Steel, hAug);
  anchors.headerAuger = [1.92, 0.6, -0.55];
  // reel
  const REEL = { x: 2.33, y: 1.0, r: 0.43 };
  for (const [nm, z] of [['L', HW + 0.05], ['R', -HW - 0.05]]) {
    mesh('ReelArm_' + nm, beamGeo([1.66, 0.86, z], [REEL.x, REEL.y, z], 0.07, 0.05), M.Header_Steel, header);
    mesh('ReelArmRam_' + nm, rodGeo([1.7, 0.45, z], [2.05, 0.94, z], 0.022), M.Steel, header);
  }
  const reel = grp('Reel', header, REEL.x, REEL.y, 0);
  mesh('Reel_Shaft', cylGeo(0.035, 2.36, 'z', 16), M.Steel, reel);
  const spiders = [], bats = [], tines = [];
  for (const z of [-1.02, 0, 1.02]) for (let k = 0; k < 6; k++) { const a = k * PI / 3; spiders.push(beamGeo([0, 0, z], [Math.cos(a) * REEL.r, Math.sin(a) * REEL.r, z], 0.035, 0.02)); }
  for (let k = 0; k < 6; k++) {
    const a = k * PI / 3, bx = Math.cos(a) * REEL.r, by = Math.sin(a) * REEL.r;
    const b = cylGeo(0.022, 2.18, 'z', 10); b.translate(bx, by, 0); bats.push(b);
    for (let z = -1.0; z <= 1.01; z += 0.13) tines.push(rodGeo([bx, by, z], [bx + Math.cos(a) * 0.17, by + Math.sin(a) * 0.17, z], 0.006, 6));
  }
  mesh('Reel_Spiders', merge(spiders), M.Header_Steel, reel);
  mesh('Reel_Bats', merge(bats), M.Steel, reel);
  mesh('Reel_Tines', merge(tines), M.Steel, reel);
  anchors.reel = [REEL.x, REEL.y + 0.62, -0.2];
  // belt drive on the header's right end (pulleys + belt), as on the reference machine
  const drv = [];
  for (const [x, y, r] of [[1.72, 0.62, 0.13], [2.15, 0.45, 0.1], [REEL.x, REEL.y, 0.16]]) {
    const p = new THREE.CylinderGeometry(r, r, 0.05, 24); p.rotateX(PI / 2); p.translate(x, y, -HW - 0.07); drv.push(p);
    const h = new THREE.CylinderGeometry(r * 0.35, r * 0.35, 0.08, 12); h.rotateX(PI / 2); h.translate(x, y, -HW - 0.07); drv.push(h);
  }
  mesh('Header_Pulleys', merge(drv), M.Rubber, header);
  mesh('Header_Belts', merge([beamGeo([1.72, 0.75, -HW - 0.07], [REEL.x, REEL.y + 0.16, -HW - 0.07], 0.02, 0.035), beamGeo([1.72, 0.49, -HW - 0.07], [REEL.x, REEL.y - 0.16, -HW - 0.07], 0.02, 0.035), beamGeo([1.72, 0.49, -HW - 0.07], [2.15, 0.35, -HW - 0.07], 0.02, 0.035)]), M.Rubber, header);

  // =====================================================================
  // FEEDER HOUSE: inclined chain conveyor from header up to the thresher
  // =====================================================================
  const FZ = 0.58; // crop path runs down the machine's left side
  const P0 = new THREE.Vector3(1.78, 0.34, FZ), P1 = new THREE.Vector3(0.5, 1.28, FZ);
  const feeder = grp('FeederHouse', root, (P0.x + P1.x) / 2, (P0.y + P1.y) / 2, FZ);
  const FL = P0.distanceTo(P1); feeder.rotation.z = Math.atan2(P0.y - P1.y, P0.x - P1.x);
  bmm('Feeder_Top', -FL / 2, FL / 2, 0.15, 0.18, -0.28, 0.28, M.Shell_Dark, feeder);
  bmm('Feeder_SideL', -FL / 2, FL / 2, -0.17, 0.18, 0.26, 0.29, M.Shell_Dark, feeder);
  bmm('Feeder_SideR', -FL / 2, FL / 2, -0.17, 0.18, -0.29, -0.26, M.Header_Steel, feeder);
  bmm('Feeder_Floor', -FL / 2, FL / 2, -0.18, -0.15, -0.28, 0.28, M.Inner, feeder);
    const chain = grp('FeederChain', feeder);
  const slats = [];
  for (let x = -FL / 2 + 0.08; x < FL / 2 - 0.05; x += 0.14) { const g = new THREE.BoxGeometry(0.03, 0.05, 0.5); g.translate(x, -0.11, 0); slats.push(g); }
  mesh('FeederChain_Slats', merge(slats), M.Inner, chain);
  mesh('FeederChain_DrumTop', cylGeo(0.07, 0.5, 'z', 16), M.Inner, chain).position.set(-FL / 2 + 0.06, -0.04, 0);
  mesh('FeederChain_DrumBottom', cylGeo(0.07, 0.5, 'z', 16), M.Inner, chain).position.set(FL / 2 - 0.06, -0.04, 0);
  anchors.feeder = [1.15, 1.02, FZ + 0.3];

  // =====================================================================
  // THRESHER: axial-flow drum, concave grate, cleaning fan, sieve
  // =====================================================================
  const thr = grp('Thresher', root);
  const TX0 = -1.56, TX1 = 0.56, TY0 = 0.66, TY1 = 1.86, TZ0 = 0.12, TZ1 = 1.06;
  bmm('Thresher_Outer', TX0, TX1, TY0, TY1, TZ1 - 0.03, TZ1, M.Shell_Body, thr);
  bmm('Thresher_Top', TX0, TX1, TY1 - 0.03, TY1, TZ0, TZ1, M.Shell_Body, thr);
  bmm('Thresher_Front', TX1 - 0.03, TX1, TY0, TY1, TZ0, TZ1, M.Shell_Body, thr);
  bmm('Thresher_Rear', TX0, TX0 + 0.03, 1.46, TY1, TZ0, TZ1, M.Shell_Body, thr);
  bmm('Thresher_Inner', TX0, TX1, TY0, TY1, TZ0, TZ0 + 0.03, M.Paint_Body, thr);
  mesh('Thresher_TopEdge', cylGeo(0.045, TX1 - TX0, 'x', 16), M.Shell_Body, thr).position.set((TX0 + TX1) / 2, TY1 - 0.02, TZ1 - 0.02);
  bmm('Thresher_Stripe', TX0 + 0.05, TX1 - 0.05, 1.56, 1.66, TZ1, TZ1 + 0.008, M.Shell_Accent, thr);
  bmm('Thresher_Stripe2', TX0 + 0.05, TX1 - 0.05, 1.5, 1.52, TZ1, TZ1 + 0.008, M.Shell_Accent, thr);
  for (const x of [-0.85, -0.15]) bmm('Thresher_Seam', x - 0.006, x + 0.006, TY0 + 0.04, 1.45, TZ1, TZ1 + 0.006, M.Shell_Dark, thr);
  const louv = [];
  for (let y = 0.74; y < 1.08; y += 0.055) { const g = new THREE.BoxGeometry(0.42, 0.012, 0.035); g.rotateX(0.5); g.translate(0.22, y, TZ1 + 0.012); louv.push(g); }
  const louvM = mesh('Thresher_FanVents', merge(louv), M.Shell_Dark, thr);
  // threshing drum (axial flow): spiked rotor running front-to-back
  const DR = { x0: -1.38, x1: 0.42, y: 1.3, r: 0.16 };
  const drum = grp('ThreshingDrum', thr, (DR.x0 + DR.x1) / 2, DR.y, FZ);
  const DL = DR.x1 - DR.x0;
  mesh('Drum_Core', cylGeo(DR.r, DL, 'x', 28), M.Inner, drum);
  const nose = new THREE.ConeGeometry(DR.r, 0.18, 24); nose.rotateZ(-PI / 2); nose.translate(DL / 2 + 0.09, 0, 0);
  mesh('Drum_Nose', nose, M.Inner, drum);
  const intake = helicoid(0.05, 0.24, 0.2, 1.0, 'x'); intake.translate(DL / 2 - 0.02, 0, 0);
  mesh('Drum_IntakeFlight', intake, M.Steel_DS, drum);
  const teeth = [];
  for (let row = 0; row < 6; row++) for (let x = -DL / 2 + 0.12; x < DL / 2 - 0.12; x += 0.09) {
    const a = row * PI / 3 + x * 2.2;
    const g = new THREE.CylinderGeometry(0.008, 0.014, 0.11, 6); g.translate(0, DR.r + 0.05, 0); g.rotateX(a); g.translate(x, 0, 0);
    teeth.push(g);
  }
  mesh('Drum_Teeth', merge(teeth), M.Steel, drum);
  anchors.drum = [-0.3, DR.y + 0.34, FZ + 0.45];
  // concave grate beneath the drum
  const conc = [];
  for (let x = DR.x0 + 0.05; x <= DR.x1; x += 0.11) {
    const g = new THREE.TorusGeometry(0.3, 0.011, 6, 24, PI); g.rotateZ(PI); g.rotateY(PI / 2); g.translate(x, DR.y, FZ); conc.push(g);
  }
  for (let a = PI * 1.05; a <= PI * 1.96; a += PI / 9) { const g = cylGeo(0.009, DL, 'x', 6); g.translate((DR.x0 + DR.x1) / 2, DR.y + Math.sin(a) * 0.3, FZ + Math.cos(a) * 0.3); conc.push(g); }
  mesh('Concave', merge(conc), M.Metal_Dark, thr);
  // drum cover (upper half) — part of the inner skin
  const cov = new THREE.CylinderGeometry(0.33, 0.33, DL, 28, 1, true, 0, PI); cov.rotateZ(-PI / 2); cov.rotateX(PI);
  cov.translate((DR.x0 + DR.x1) / 2, DR.y, FZ);
  const covM = new THREE.Mesh(cov, M.Shell_Dark); covM.name = 'Drum_Cover';
  anchors.concave = [-0.8, 1.04, FZ + 0.42];
  // cleaning fan (cross-flow, blows chaff rearward)
  const fan = grp('CleaningFan', thr, 0.3, 0.86, FZ);
  const blades = [];
  for (let k = 0; k < 6; k++) { const a = k * PI / 3; const g = new THREE.BoxGeometry(0.15, 0.012, 0.78); g.translate(0.09, 0, 0); g.rotateZ(a); blades.push(g); }
  mesh('Fan_Blades', merge(blades), M.Steel, fan);
  mesh('Fan_Shaft', cylGeo(0.025, 0.86, 'z', 12), M.Steel, fan);
  const fh = new THREE.CylinderGeometry(0.2, 0.2, 0.84, 24, 1, true, PI * 0.1, PI * 1.25); fh.rotateX(PI / 2); fh.translate(0.3, 0.86, FZ);
  mesh('Fan_Housing', fh, M.Inner_DS, thr);
  anchors.fan = [0.3, 0.86, TZ1 + 0.02];
  // shaking sieve (shoe) with louvers
  const sieve = grp('Sieve', thr);
  bmm('Sieve_FrameL', -1.36, 0.08, 0.86, 0.94, TZ1 - 0.1, TZ1 - 0.08, M.Inner, sieve);
  bmm('Sieve_FrameR', -1.36, 0.08, 0.86, 0.94, TZ0 + 0.06, TZ0 + 0.08, M.Inner, sieve);
  const lv = [];
  for (let x = -1.32; x < 0.06; x += 0.055) { const g = new THREE.BoxGeometry(0.05, 0.006, TZ1 - TZ0 - 0.18); g.rotateZ(0.45); g.translate(x, 0.9, (TZ0 + TZ1) / 2 - 0.01); lv.push(g); }
  mesh('Sieve_Louvers', merge(lv), M.Steel, sieve);
  anchors.sieve = [-1.25, 0.88, TZ1 + 0.02];
  // cross auger collects clean grain and carries it to the elevator
  const xAug = grp('GrainCrossAuger', thr, -0.6, 0.74, (TZ1 - 0.08 - 0.02) / 2);
  const xLen = TZ1 - 0.08 + 0.02;
  mesh('GrainCrossAuger_Tube', cylGeo(0.035, xLen, 'z', 12), M.Steel, xAug);
  mesh('GrainCrossAuger_Flight', helicoid(0.035, 0.075, xLen - 0.04, 7, 'z'), M.Steel_DS, xAug);
  const trough = new THREE.CylinderGeometry(0.09, 0.09, xLen, 16, 1, true, -PI / 2, PI); trough.rotateX(PI / 2); trough.translate(-0.6, 0.74, (TZ1 - 0.08 - 0.02) / 2);
  mesh('GrainCrossAuger_Trough', trough, M.Inner_DS, thr);

  // =====================================================================
  // GRAIN ELEVATOR + GRAIN TANK
  // =====================================================================
  const tank = grp('GrainTank', root);
  const GX0 = -1.56, GX1 = -0.28, GY0 = 0.66, GY1 = 2.16, GZ0 = -1.06, GZ1 = -0.07;
  const elev = grp('GrainElevator', root);
  bmm('Elevator_Housing', -0.69, -0.51, 0.66, 2.32, -0.05, 0.11, M.Shell_Body, elev);
  bmm('Elevator_Head', -0.69, -0.51, 2.18, 2.32, -0.38, -0.05, M.Shell_Body, elev);
  const pad = [];
  for (let y = 0.75; y < 2.25; y += 0.09) { const g = new THREE.BoxGeometry(0.12, 0.012, 0.11); g.translate(-0.6, y, 0.03); pad.push(g); }
  mesh('Elevator_Paddles', merge(pad), M.Inner, elev);
  anchors.elevator = [-0.6, 2.05, 0.12];
  bmm('Tank_Outer', GX0, GX1, GY0, GY1, GZ0, GZ0 + 0.03, M.Shell_Body, tank);
  bmm('Tank_Inner', GX0, GX1, GY0, GY1, GZ1 - 0.03, GZ1, M.Shell_Body, tank);
  bmm('Tank_Rear', GX0, GX0 + 0.03, GY0, GY1, GZ0, GZ1, M.Shell_Body, tank);
  bmm('Tank_Front', GX1 - 0.03, GX1, GY0, GY1, GZ0, GZ1, M.Shell_Body, tank);
  bmm('Tank_Lid', GX0 - 0.02, GX1 + 0.02, GY1, GY1 + 0.04, GZ0 - 0.02, GZ1 + 0.02, M.Shell_Body, tank);
  mesh('Tank_LidEdge', cylGeo(0.04, GX1 - GX0 + 0.04, 'x', 14), M.Shell_Body, tank).position.set((GX0 + GX1) / 2, GY1 + 0.01, GZ0 - 0.01);
  bmm('Tank_Stripe', GX0 + 0.05, GX1 - 0.05, 1.56, 1.66, GZ0 - 0.008, GZ0, M.Shell_Accent, tank);
  bmm('Tank_Stripe2', GX0 + 0.05, GX1 - 0.05, 1.5, 1.52, GZ0 - 0.008, GZ0, M.Shell_Accent, tank);
  bmm('Tank_SightWindowFrame', -1.2, -0.75, 1.0, 1.32, GZ0 - 0.012, GZ0 - 0.002, M.Shell_Dark, tank);
  bmm('Tank_SightWindow', -1.17, -0.78, 1.03, 1.29, GZ0 - 0.016, GZ0 - 0.01, M.Glass, tank);
  // V-hopper floor + bottom auger
  const hopL = new THREE.BoxGeometry(GX1 - GX0 - 0.08, 0.02, 0.55); hopL.rotateX(0.55); hopL.translate((GX0 + GX1) / 2, 0.92, GZ0 + 0.26);
  const hopR = new THREE.BoxGeometry(GX1 - GX0 - 0.08, 0.02, 0.55); hopR.rotateX(-0.55); hopR.translate((GX0 + GX1) / 2, 0.92, GZ1 - 0.26);
  mesh('Tank_Hopper', merge([hopL, hopR]), M.Inner, tank);
  const bAug = grp('TankBottomAuger', tank, (GX0 + GX1) / 2 - 0.06, 0.78, -0.56);
  mesh('TankBottomAuger_Tube', cylGeo(0.03, GX1 - GX0 - 0.1, 'x', 12), M.Steel, bAug);
  mesh('TankBottomAuger_Flight', helicoid(0.03, 0.07, GX1 - GX0 - 0.14, 8, 'x'), M.Steel_DS, bAug);
  // grain fill level (viewer scales this in Y; 0..1)
  const fill = grp('GrainFill', tank, (GX0 + GX1) / 2, 0.86, (GZ0 + GZ1) / 2);
  const fg = new THREE.BoxGeometry(GX1 - GX0 - 0.08, 1, GZ1 - GZ0 - 0.08); fg.translate(0, 0.5, 0);
  mesh('GrainFill_Body', fg, M.Grain, fill).castShadow = false;
  const fillMax = GY1 - 0.86 - 0.08;
  fill.scale.y = fillMax * 0.55;
  anchors.tank = [-0.9, GY1 + 0.12, -0.6];

  // =====================================================================
  // OPEN OPERATOR STATION (seat on the engine deck) + SUN CANOPY
  // =====================================================================
  const cab = grp('OperatorStation', root);
  const CX0 = -0.22, CX1 = 0.98, CZ0 = -1.06, CZ1 = 0.04, CF = 1.06;
  // engine deck under the seat: dark lower body, white top edge
  bmm('EngineBay', CX0, CX1, 0.66, CF - 0.04, CZ0, CZ1, M.Metal_Dark, cab);
  bmm('EngineBay_Cap', CX0, CX1, CF - 0.04, CF, CZ0 - 0.01, CZ1, M.Paint_Body, cab);
  const gr = [];
  for (let y = 0.72; y < 0.93; y += 0.04) { const g = new THREE.BoxGeometry(0.5, 0.014, 0.02); g.translate(0.45, y, CZ0 - 0.008); gr.push(g); }
  mesh('EngineGrille', merge(gr), M.Steel, cab);
  bmm('Deck', CX0 + 0.25, CX1, CF, CF + 0.02, CZ0 + 0.02, CZ1 - 0.04, M.Metal_Dark, cab);
  bmm('Deck_Step', 0.45, 0.95, 0.62, 0.66, CZ0 - 0.18, CZ0 + 0.02, M.Paint_Body, cab);
  mesh('Deck_StepHangers', merge([rodGeo([0.47, 0.64, CZ0 - 0.16], [0.47, 0.96, CZ0 - 0.01], 0.014), rodGeo([0.93, 0.64, CZ0 - 0.16], [0.93, 0.96, CZ0 - 0.01], 0.014)]), M.Metal_Dark, cab);
  // radiator screen panel behind the operator (tall, framed, dark mesh)
  bmm('ScreenPanel_Frame', -0.24, 0.14, 0.74, 2.02, CZ0 - 0.07, CZ0 + 0.02, M.Paint_Body, cab);
  bmm('ScreenPanel_Mesh', -0.19, 0.09, 0.84, 1.94, CZ0 - 0.08, CZ0 - 0.06, M.Grille, cab);
  bmm('ScreenPanel_Bar', -0.19, 0.09, 1.34, 1.38, CZ0 - 0.085, CZ0 - 0.07, M.Paint_Body, cab);
  bmm('ScreenTower', -0.24, 0.14, CF, 2.02, CZ0 + 0.02, -0.2, M.Paint_Body, cab);
  // seat
  bmm('Seat_Cushion', 0.2, 0.62, 1.32, 1.42, -0.8, -0.36, M.Seat, cab);
  bmm('Seat_Back', 0.16, 0.24, 1.38, 1.9, -0.8, -0.36, M.Seat, cab);
  bmm('Seat_Base', 0.28, 0.52, CF, 1.32, -0.68, -0.48, M.Metal_Dark, cab);
  for (const [nm, z] of [['R', -0.82], ['L', -0.34]]) bmm('Seat_Arm_' + nm, 0.3, 0.6, 1.55, 1.59, z - 0.03, z + 0.03, M.Seat, cab);
  // front console (white housing with gauge pod) + side lever box
  bmm('Console_Front', 0.78, 0.98, CF, 1.62, -0.86, -0.2, M.Paint_Body, cab);
  bmm('Console_FrontLower', 0.8, 0.98, CF, 1.3, -0.86, -0.2, M.Metal_Dark, cab);
  mesh('Console_Gauge', cylGeo(0.11, 0.02, 'x', 24), M.Grille, cab).position.set(0.775, 1.5, -0.53);
  mesh('Console_GaugeRim', (() => { const g = new THREE.TorusGeometry(0.11, 0.012, 8, 28); g.rotateY(PI / 2); g.translate(0.77, 1.5, -0.53); return g; })(), M.Steel, cab);
  bmm('Console_Side', 0.3, 0.75, CF, 1.48, -1.02, -0.86, M.Paint_Body, cab);
  mesh('SteerHandle', merge([rodGeo([0.76, 1.55, -0.53], [0.66, 1.7, -0.53], 0.022), rodGeo([0.66, 1.7, -0.68], [0.66, 1.7, -0.38], 0.018)]), M.Metal_Dark, cab);
  for (const [i, x] of [[0, 0.4], [1, 0.52], [2, 0.64]]) mesh('Lever' + i, rodGeo([x, 1.46, -0.94], [x + 0.03, 1.68, -0.94], 0.01), M.Steel, cab);
  mesh('LeverKnobs', merge([0.4, 0.52, 0.64].map(x => { const g = new THREE.SphereGeometry(0.025, 10, 8); g.translate(x + 0.03, 1.69, -0.94); return g; })), M.Paint_Accent, cab);
  // sun canopy on a single post rising behind the seat
  const CANY = 2.4;
  mesh('Canopy_Post', merge([rodGeo([0.02, 1.4, -0.24], [0.02, CANY - 0.05, -0.24], 0.03), rodGeo([0.02, CANY - 0.05, -0.24], [0.45, CANY - 0.02, -0.56], 0.022)]), M.Metal_Dark, cab);
  const can = grp('Canopy', cab, 0.5, CANY, -0.56); can.rotation.z = -0.05;
  bmm('Canopy_Sheet', -0.72, 0.72, -0.012, 0.012, -0.6, 0.6, M.Canopy, can);
  for (const z of [-0.6, 0.6]) bmm('Canopy_Hem', -0.72, 0.72, -0.07, 0.0, z - 0.008, z + 0.008, M.Canopy, can);
  for (const x of [-0.72, 0.72]) bmm('Canopy_HemEnd', x - 0.008, x + 0.008, -0.07, 0.0, -0.6, 0.6, M.Canopy, can);
  bmm('Canopy_Frame', -0.6, 0.6, -0.03, -0.012, -0.03, 0.03, M.Metal_Dark, can);
  // work lights on the console, mirror on a stalk, exhaust
  for (const [nm, z] of [['L', -0.3], ['R', -0.76]]) {
    mesh('Worklight_' + nm, cylGeo(0.055, 0.08, 'x', 16), M.Metal_Dark, cab).position.set(1.0, 1.56, z);
    mesh('WorklightLens_' + nm, cylGeo(0.045, 0.01, 'x', 16), M.Lens, cab).position.set(1.045, 1.56, z);
  }
  mesh('MirrorArm', rodGeo([0.95, 1.55, -0.2], [1.12, 1.95, -0.12], 0.012), M.Metal_Dark, cab);
  bmm('Mirror', 1.1, 1.13, 1.9, 2.06, -0.2, -0.04, M.Steel, cab);
  mesh('Exhaust', cylGeo(0.045, 1.45, 'y', 14), M.Metal_Dark, cab).position.set(-0.17, 1.95, -0.3);
  mesh('ExhaustCap', cylGeo(0.055, 0.08, 'y', 14), M.Steel, cab).position.set(-0.17, 2.7, -0.3);
  anchors.cab = [0.45, 2.45, -0.56];
  // optional seated operator, for scale
  if (opts.operator !== false) {
    const op = grp('Operator', cab, 0.36, 1.42, -0.58);
    const shirt = M.Op_Shirt, pants = M.Op_Pants, skin = M.Op_Skin;
    bmm('Op_Hips', -0.14, 0.16, 0, 0.16, -0.17, 0.17, pants, op);
    mesh('Op_Thighs', merge([beamGeo([0.0, 0.08, -0.09], [0.38, 0.1, -0.1], 0.13, 0.13), beamGeo([0.0, 0.08, 0.09], [0.38, 0.1, 0.1], 0.13, 0.13)]), pants, op);
    mesh('Op_Shins', merge([beamGeo([0.38, 0.1, -0.1], [0.42, -0.3, -0.1], 0.11, 0.11), beamGeo([0.38, 0.1, 0.1], [0.42, -0.3, 0.1], 0.11, 0.11)]), pants, op);
    bmm('Op_Feet', 0.38, 0.56, -0.36, -0.29, -0.16, 0.16, M.Seat, op);
    const torso = new THREE.CylinderGeometry(0.15, 0.17, 0.5, 12); torso.rotateZ(0.12); torso.translate(-0.02, 0.4, 0);
    mesh('Op_Torso', torso, shirt, op);
    mesh('Op_Arms', merge([rodGeo([0.0, 0.58, -0.2], [0.22, 0.36, -0.2], 0.045), rodGeo([0.22, 0.36, -0.2], [0.3, 0.3, 0.05], 0.04), rodGeo([0.0, 0.58, 0.2], [0.2, 0.38, 0.22], 0.045), rodGeo([0.2, 0.38, 0.22], [0.36, 0.28, 0.08], 0.04)]), shirt, op);
    mesh('Op_Head', new THREE.SphereGeometry(0.1, 16, 12).translate(0.0, 0.79, 0), skin, op);
    mesh('Op_Hat', merge([new THREE.CylinderGeometry(0.21, 0.23, 0.02, 20).translate(0, 0.85, 0), new THREE.CylinderGeometry(0.08, 0.11, 0.09, 16).translate(0, 0.9, 0)]), M.Op_Hat, op);
  }

  // =====================================================================
  // UNLOADING AUGER: vertical tube + swinging boom (parks diagonally to a front rest post)
  // =====================================================================
  const UX = -1.63, UZ = -0.93, UY = 2.76, UL = 3.45, PARK = -0.3;
  const unl = grp('UnloadAuger', root);
  mesh('Unload_VerticalTube', cylGeo(0.085, UY - 0.62, 'y', 20), M.Paint_Body, unl).position.set(UX, (UY + 0.62) / 2, UZ);
  mesh('Unload_Collar', cylGeo(0.105, 0.12, 'y', 20), M.Metal_Dark, unl).position.set(UX, UY - 0.1, UZ);
  mesh('Unload_Gearbox', new THREE.BoxGeometry(0.2, 0.18, 0.2), M.Paint_Body, unl).position.set(UX, 1.2, UZ - 0.05);
  mesh('Unload_Feed', beamGeo([-1.2, 0.78, -0.56], [UX, 0.78, UZ], 0.12, 0.12), M.Metal_Dark, unl);
  const pivot = grp('UnloadBoomPivot', unl, UX, UY, UZ); pivot.rotation.y = PARK;
  const lift = grp('UnloadBoomLift', pivot);
  mesh('Unload_Elbow', new THREE.SphereGeometry(0.1, 18, 12), M.Paint_Body, lift);
  mesh('Unload_Boom', cylGeo(0.08, UL, 'x', 20), M.Steel, lift).position.set(UL / 2, 0, 0);
  mesh('Unload_Spout', cylGeo(0.07, 0.24, 'y', 16), M.Steel, lift).position.set(UL - 0.04, -0.12, 0);
  mesh('Unload_SpoutBoot', cylGeo(0.075, 0.16, 'y', 16, 0.06), M.Rubber, lift).position.set(UL - 0.04, -0.3, 0);
  const restX = 1.2, restZ = UZ + (restX - UX) * Math.tan(-PARK);
  bmm('Unload_RestPost', restX - 0.06, restX + 0.06, CF - 0.2, UY - 0.14, restZ - 0.06, restZ + 0.06, M.Paint_Body, cab);
  bmm('Unload_RestCradle', restX - 0.08, restX + 0.08, UY - 0.14, UY - 0.08, restZ - 0.11, restZ + 0.11, M.Metal_Dark, cab);
  anchors.unload = [0.2, UY + 0.2, -0.45];

  // =====================================================================
  // STRAW CHOPPER (rear) — chops threshed straw and spreads it on the paddy
  // =====================================================================
  const ch = grp('StrawChopper', root);
  bmm('Chopper_Outer', -1.9, -1.56, 0.7, 1.5, TZ1 - 0.03, TZ1, M.Shell_Body, ch);
  bmm('Chopper_Inner', -1.9, -1.56, 0.7, 1.5, TZ0, TZ0 + 0.03, M.Paint_Body, ch);
  bmm('Chopper_Top', -1.9, -1.53, 1.47, 1.5, TZ0, TZ1, M.Shell_Body, ch);
  const defl = new THREE.BoxGeometry(0.03, 0.5, TZ1 - TZ0); defl.rotateZ(-0.35); defl.translate(-1.98, 1.22, (TZ0 + TZ1) / 2);
  mesh('Chopper_Deflector', defl, M.Shell_Accent, ch);
  const rotor = grp('ChopperRotor', ch, -1.72, 0.98, FZ);
  mesh('ChopperRotor_Core', cylGeo(0.06, TZ1 - TZ0 - 0.1, 'z', 16), M.Inner, rotor);
  const kn = [];
  for (let z = TZ0 - FZ + 0.1; z < TZ1 - FZ - 0.08; z += 0.1) for (let k = 0; k < 4; k++) { const g = new THREE.BoxGeometry(0.15, 0.03, 0.01); g.translate(0.11, 0, 0); g.rotateZ(k * PI / 2 + z * 3); g.translate(0, 0, z); kn.push(g); }
  mesh('ChopperRotor_Knives', merge(kn), M.Steel, rotor);
  anchors.chopper = [-1.95, 1.2, FZ + 0.5];

  // drum cover attached last so it sits with the thresher
  thr.add(covM); covM.castShadow = true; shellMeshes.push(covM);

  // ---------------- animation clips ----------------
  const spinTrack = (obj, axis, revs, dur) => {
    const times = [], vals = []; const steps = Math.max(4, Math.ceil(Math.abs(revs) * 4));
    const ax = new THREE.Vector3(...({ x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] })[axis]);
    const base = obj.quaternion.clone();
    for (let i = 0; i <= steps; i++) {
      const q = new THREE.Quaternion().setFromAxisAngle(ax, (i / steps) * revs * 2 * PI); const qq = base.clone().multiply(q);
      times.push((i / steps) * dur); vals.push(qq.x, qq.y, qq.z, qq.w);
    }
    return new THREE.QuaternionKeyframeTrack(obj.name + '.quaternion', times, vals);
  };
  const D = 2; // seconds per loop
  const working = new THREE.AnimationClip('Working', D, [
    spinTrack(reel, 'z', -1, D),                 // reel: bottom sweeps back toward the knife
    spinTrack(hAug, 'z', 2, D),
    spinTrack(drum, 'x', 12, D),                 // ~360 rpm look
    spinTrack(fan, 'z', -10, D),
    spinTrack(xAug, 'z', 4, D),
    spinTrack(bAug, 'x', 4, D),
    spinTrack(rotor, 'z', 10, D),
    new THREE.VectorKeyframeTrack('Knife.position', [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1, 1.125, 1.25, 1.375, 1.5, 1.625, 1.75, 1.875, 2],
      Array.from({ length: 17 }, (_, i) => [0, 0, (i % 2 ? 0.038 : -0.038)]).flat()),
    new THREE.VectorKeyframeTrack('Sieve.position', Array.from({ length: 17 }, (_, i) => i * 0.125),
      Array.from({ length: 17 }, (_, i) => [(i % 2 ? 0.025 : -0.025), (i % 2 ? 0.006 : -0.006), 0]).flat()),
  ]);
  const driveTracks = [];
  const driveSpeed = 1.0; // m/s for the Drive clip
  for (const w of wheels) driveTracks.push(spinTrack(w.obj, 'z', -(driveSpeed * D) / (2 * PI * w.r), D));
  const drive = new THREE.AnimationClip('TrackDrive_1mps', D, driveTracks);
  const qY = (a) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
  const qZ = (a) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a);
  const swing = [-0.3, 0.2, 1.35, 1.35, 1.35, 0.2, -0.3].map(a => qY(a).toArray()).flat();
  const raise = [0, 0.14, 0.14, 0.14, 0.14, 0.14, 0].map(a => qZ(a).toArray()).flat();
  const ut = [0, 1, 3, 5, 7, 9, 10];
  const unload = new THREE.AnimationClip('Unload', 10, [
    new THREE.QuaternionKeyframeTrack('UnloadBoomPivot.quaternion', ut, swing),
    new THREE.QuaternionKeyframeTrack('UnloadBoomLift.quaternion', ut, raise),
    spinTrack(bAug, 'x', 20, 10),
  ]);

  return {
    root, materials: M, shellMeshes, anchors, clips: [working, drive, unload],
    parts: { header, reel, headerAuger: hAug, knife, feeder, feederChain: chain, thresher: thr, drum, fan, sieve, crossAuger: xAug, elevator: elev, tank, fill, cab, unload: unl, boomPark: -0.3, unloadPivot: pivot, unloadLift: lift, chopper: ch, rotor, under, tracks: lugGroups },
    wheels, track: { ...TR, trackPoint, lugGroups }, fillMax,
    flow: { FZ, drum: DR, tank: { GX0, GX1, GZ0, GZ1, base: 0.86 }, spoutLocal: [UL - 0.04, -0.4, 0] },
  };
}
if (typeof module !== 'undefined') module.exports = { buildCombine };
