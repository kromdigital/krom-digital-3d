// ESCENA: "Edit" — sesión de fotos con cortes rápidos, calcada plano por plano de un video de referencia (11.5 s).
//
//  · 23 planos. Cada plano tiene una pose y un encuadre inicial y final, así que el movimiento es continuo (fluido) entre cortes.
//  · El encuadre se define sobre el CUADRADO central de la pantalla (la referencia es cuadrada): u = 0..1 de izquierda a derecha,
//    v = 0..1 de arriba a abajo. Para mover algo en un plano basta cambiar esos números en la lista SHOTS.
//  · Telón rojo / azul / verde, paneles y bloques de madera, banco, hasta 4 figuras, final en blanco y negro con título.
//  · Música: pestaña Sonido -> "Mi archivo…" (≈ 120 BPM).
//
// Requiere el character.js con piernas articuladas (rig.legs y rig.snap).
(function () {
  const PI = Math.PI;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const DUR = 11.5;
  const HF = 28 * PI / 180;                       // apertura horizontal de la cámara (lente largo, como en una sesión de fotos)
  const COLOR = {rojo: 0xb01008, azul: 0x0b3c86, verde: 0x0c4a2b, bn: 0x5e5e5e};
  const ROPA = {negro: 0x14141a, gris: 0x5a5e66, blanco: 0xd9d9e2, marino: 0x16213f};
  const NEGRO = ROPA.negro;

  // ---------- Poses ----------
  // o: rx ry rz (cuerpo) · hx hy hz (cabeza) · aL / aR = [hombro x, hombro z, codo x] · pL / pR = [cadera x, cadera z, rodilla x]
  //    bob (bajar el cuerpo) · ik = [['L'|'R', x, y, z], …] lleva una mano a un punto en coordenadas del cuerpo
  const ik = (r, arm, lx, ly, lz, w) => {
    const P = r.base, c = Math.cos(P.yaw), s = Math.sin(P.yaw), k = P.scale;
    r.alcanzar(arm, P.x + (lx * c + lz * s) * k, P.y + r.body.y + ly * k, P.z + (-lx * s + lz * c) * k, w);
  };
  const pose = (r, o, w = 1) => {
    const T = (obj, ax, v) => { if (v !== undefined) r.to(obj, ax, v, w); };
    T(r.root, 'x', o.rx); T(r.root, 'y', o.ry); T(r.root, 'z', o.rz);
    T(r.head, 'x', o.hx); T(r.head, 'y', o.hy); T(r.head, 'z', o.hz);
    [['L', r.armL], ['R', r.armR]].forEach(([k, a]) => { const v = o['a' + k]; if (v) { T(a.sh, 'x', v[0]); T(a.sh, 'z', v[1]); T(a.el, 'x', v[2]); } });
    [['L', r.legs.L], ['R', r.legs.R]].forEach(([k, l]) => { const v = o['p' + k]; if (v) { T(l.hip, 'x', v[0]); T(l.hip, 'z', v[1]); T(l.knee, 'x', v[2]); } });
    if (o.bob !== undefined) r.bob = lerp(r.bob, o.bob, w);
    if (o.ik) o.ik.forEach(([arm, x, y, z]) => ik(r, arm === 'L' ? r.armL : r.armR, x, y, z, w));
  };
  const caidos = {aL: [0.05, -0.1, -0.15], aR: [0.05, 0.1, -0.15]};
  const POSES = {
    deLado:       {ry: 1.25, hy: -0.95, hx: 0.08, ...caidos},
    ladeado:      {ry: 0.9, rz: 0.22, hy: -0.7, hx: 0.15, hz: 0.1, ...caidos},
    inclinado:    {ry: 0.7, rz: 0.62, hy: -0.45, hx: 0.2, hz: -0.1, ...caidos},
    manosCara:    {ry: -0.75, hy: 0.15, hx: 0.05, hz: 0.06, ik: [['L', -0.12, 3.25, 1.25], ['R', 0.12, 3.42, 1.25]]},
    manoBarbilla: {ry: 0.35, hy: -0.2, hz: 0.22, rz: 0.08, aL: [-0.2, -0.1, -0.5], ik: [['R', 0.2, 3.0, 1.0]], pR: [-0.1, 0.12, 0.1]},
    cuclillas:    {bob: -0.85, ry: -0.9, rx: 0.18, hx: 0.35, hy: 0.1, pL: [-1.75, -0.1, 2.15], pR: [-1.25, 0.1, 2.1], ik: [['L', -0.2, 1.75, 1.0], ['R', 0.2, 1.75, 1.0]]},
    volcado:      {rz: 0.68, ry: 0.2, hz: 0.12, hx: 0.15, aL: [0.1, -0.08, -0.15], aR: [-0.3, 0.1, -0.7]},
    sentado:      {bob: -0.225, ry: 0.3, hy: -0.25, hz: 0.12, rz: -0.04, pL: [-1.55, -0.28, 1.45], pR: [-1.4, 0.3, 1.2], ik: [['L', -0.55, 1.8, 0.8], ['R', 0.6, 1.8, 0.75]]},
    sentado2:     {bob: -0.225, ry: -0.15, hy: 0.1, hx: 0.1, pL: [-1.55, -0.15, 1.5], pR: [-1.55, 0.15, 1.5], ik: [['L', -0.14, 1.55, 0.85], ['R', 0.14, 1.55, 0.85]]},
    paso:         {ry: 1.15, hy: -0.75, hz: 0.12, aL: [0.4, -0.1, -0.3], aR: [-0.35, 0.1, -0.7], pL: [-0.4, 0, 0.15], pR: [0.35, 0, 0.6]},
    paso2:        {ry: 1.45, hx: 0.12, hy: -0.2, aL: [-0.3, -0.1, -0.5], aR: [0.35, 0.1, -0.2], pL: [0.3, 0, 0.55], pR: [-0.38, 0, 0.12]},
    paso3:        {ry: 1.35, hy: -0.4, hx: 0.1, aL: [0.2, -0.1, -0.2], ik: [['R', 0.2, 3.0, 1.0]], pL: [-0.3, 0, 0.1], pR: [0.3, 0, 0.5]},
    deFrente:     {ry: 0.15, hz: 0.14, hx: 0.05, ...caidos},
    ladeaCabeza:  {ry: -0.25, hz: 0.28, hy: 0.1, hx: 0.06, ...caidos},
    espaldaMira:  {ry: -2.1, rz: 0.32, hy: 1.55, hx: 0.08, ...caidos},
    hombro:       {ry: 2.35, hy: -1.8, hz: 0.14, hx: 0.05, ...caidos},
    enPared:      {ry: -0.25, rz: 0.2, hz: 0.3, hy: -0.2, hx: 0.12, pR: [-0.2, 0, 0.35], ik: [['L', -0.1, 1.75, 0.8], ['R', 0.12, 1.75, 0.8]]},
    recargado:    {ry: 0.55, rz: 0.14, hy: -0.4, hz: -0.1, aR: [0.3, 0.14, -0.2], ik: [['L', -0.8, 1.55, 0.35]]},
    espaldas:     {ry: 2.55, hy: -0.7, ...caidos},
    bolsillo:     {ry: 1.0, hy: -0.85, hz: -0.06, aR: [0.1, 0.12, -0.3], ik: [['L', -0.75, 1.55, 0.4]]},
    perfilMira:   {ry: 1.05, hy: -0.8, hx: 0.12, hz: -0.1, ...caidos},
    chaqueta:     {ry: 0.3, hy: -0.15, hz: 0.14, rz: -0.03, ik: [['L', -0.85, 1.5, 0.35], ['R', 0.85, 1.5, 0.35]]},
    cabizbajo:    {ry: -1.0, rx: 0.14, rz: -0.12, hx: 0.45, hy: 0.45, hz: 0.2, ...caidos},
    bnCamara:     {ry: -0.55, hy: 0.35, hz: -0.16, hx: 0.05, ...caidos},
    bnTitulo:     {ry: 0.1, hx: 0.1, hy: -0.05, hz: 0.04, ...caidos}
  };
  KD.edPoses = POSES;
  Object.keys(POSES).forEach(n => { KD.gestures['ed_' + n] = (r, lt, w) => pose(r, POSES[n], w); });

  // ---------- Plano a plano ----------
  // t: segundo del corte · tela: [u izquierda, u derecha, color] (null = solo madera) · p: pose · q: cambios al final del plano
  // en: 'pies' (u,v = punto del piso entre los pies; tam = altura de la figura en el cuadro)
  //     'cabeza' (u,v = centro de la cabeza; tam = diámetro de la cabeza en el cuadro)
  // a / b: encuadre inicial y final {u, v, tam, roll, az} · el: cuánto mira la cámara hacia abajo · otros: más figuras · bloques: [u, v del piso, ancho, alto]
  const SHOTS = [
    {t: 0.0,  ropa: 'negro', tela: [0.10, 0.84, 'rojo'], p: 'deLado', q: {hy: -1.1}, en: 'pies', el: 0.16,
     a: {u: 0.55, v: 0.90, tam: 0.80}, b: {u: 0.54, v: 0.92, tam: 0.84}, bloques: [[0.86, 1.0, 1.5, 0.45], [0.50, 0.95, 2.6, 0.04]]},
    {t: 0.6,  ropa: 'negro', tela: [0.02, 0.93, 'rojo'], p: 'ladeado', q: {rz: 0.3}, en: 'pies', el: 0.14,
     a: {u: 0.57, v: 0.96, tam: 0.84, roll: -0.05}, b: {u: 0.60, v: 1.05, tam: 0.95, roll: -0.09}, bloques: [[0.96, 1.02, 1.4, 0.4]]},
    {t: 1.0,  sinPiso: true, ropa: 'negro', tela: [-0.2, 1.2, 'rojo'], p: 'inclinado', q: {rz: 0.72, hz: -0.18}, en: 'cabeza', el: 0.04,
     a: {u: 0.40, v: 0.24, tam: 0.29}, b: {u: 0.37, v: 0.22, tam: 0.33, roll: 0.05}},
    {t: 1.5,  sinPiso: true, ropa: 'negro', tela: [-0.2, 1.2, 'rojo'], p: 'manosCara', q: {hy: -0.05, hz: 0.12}, en: 'cabeza', el: 0.0,
     a: {u: 0.69, v: 0.35, tam: 0.62}, b: {u: 0.66, v: 0.38, tam: 0.68}},
    {t: 2.0,  ropa: 'negro', tela: [0.55, 1.05, 'rojo'], p: 'manoBarbilla', q: {hz: 0.3}, en: 'pies', el: 0.2,
     a: {u: 0.23, v: 0.64, tam: 0.54}, b: {u: 0.23, v: 0.65, tam: 0.56},
     otros: [{p: 'cuclillas', q: {hx: 0.45}, u: 0.73, v: 0.86, du: 0}], bloques: [[0.06, 0.66, 1.2, 0.5]]},
    {t: 2.5,  sinPiso: true, ropa: 'negro', tela: [-0.2, 1.2, 'azul'], p: 'volcado', q: {rz: 0.78, hz: 0.2}, en: 'cabeza', el: 0.02,
     a: {u: 0.30, v: 0.27, tam: 0.30}, b: {u: 0.27, v: 0.30, tam: 0.33}},
    {t: 3.0,  ropa: 'blanco', tela: [0.17, 0.84, 'rojo'], p: 'sentado', q: {hy: -0.05, hz: 0.0}, en: 'pies', el: 0.19, banco: true,
     a: {u: 0.49, v: 0.90, tam: 0.78}, b: {u: 0.49, v: 0.92, tam: 0.82}, bloques: [[0.90, 0.80, 1.4, 0.8], [0.93, 0.93, 1.6, 0.4], [0.08, 0.80, 1.4, 0.35]]},
    {t: 3.5,  ropa: 'negro', tela: [0.50, 1.2, 'azul'], p: 'deFrente', q: {hz: 0.26, ry: -0.1}, en: 'pies', el: 0.18,
     a: {u: 0.19, v: 0.93, tam: 0.74}, b: {u: 0.16, v: 0.94, tam: 0.75},
     otros: [{p: 'paso2', q: {pL: [-0.3, 0, 0.1], pR: [0.3, 0, 0.55]}, u: 0.52, v: 0.85, du: -0.05}, {p: 'paso3', q: {pL: [0.25, 0, 0.5], pR: [-0.3, 0, 0.1]}, u: 0.85, v: 0.81, du: -0.05}],
     bloques: [[0.80, 0.93, 2.0, 0.3]]},
    {t: 4.0,  ropa: 'negro', tela: [0.66, 1.2, 'rojo'], p: 'ladeaCabeza', q: {hz: 0.16, hy: -0.08}, en: 'cabeza', el: 0.0,
     a: {u: 0.52, v: 0.27, tam: 0.44}, b: {u: 0.51, v: 0.29, tam: 0.49}},
    {t: 4.5,  ropa: 'negro', tela: [0.40, 1.15, 'azul'], p: 'sentado2', q: {hy: -0.15}, en: 'pies', el: 0.18, banco: true,
     a: {u: 0.45, v: 0.90, tam: 0.77}, b: {u: 0.45, v: 0.91, tam: 0.80}, bloques: [[0.90, 0.96, 1.8, 0.35]]},
    {t: 5.0,  ropa: 'negro', tela: [-0.2, 1.2, 'rojo'], p: 'ladeaCabeza', q: {hz: 0.36, ry: -0.1}, en: 'cabeza', el: 0.0,
     a: {u: 0.43, v: 0.29, tam: 0.34}, b: {u: 0.45, v: 0.31, tam: 0.37}},
    {t: 5.5,  ropa: 'gris', tela: [-0.2, 1.2, 'verde'], p: 'espaldaMira', q: {hy: 1.75, hz: 0.1}, en: 'cabeza', el: 0.0,
     a: {u: 0.36, v: 0.29, tam: 0.34, roll: -0.04}, b: {u: 0.33, v: 0.27, tam: 0.42, roll: 0.02}},
    {t: 6.0,  ropa: 'marino', tela: null, p: 'hombro', q: {hy: -1.95, hz: 0.04}, en: 'cabeza', el: 0.0,
     a: {u: 0.46, v: 0.34, tam: 0.37}, b: {u: 0.43, v: 0.35, tam: 0.41}},
    {t: 6.5,  ropa: 'gris', tela: [0.72, 1.2, 'verde'], p: 'enPared', q: {hz: 0.38}, en: 'cabeza', el: 0.05,
     a: {u: 0.52, v: 0.24, tam: 0.29}, b: {u: 0.52, v: 0.25, tam: 0.31}},
    {t: 7.0,  ropa: 'negro', tela: [0.70, 1.2, 'azul'], p: 'recargado', q: {hz: -0.02, hy: -0.55}, en: 'cabeza', el: 0.03,
     a: {u: 0.54, v: 0.21, tam: 0.33}, b: {u: 0.52, v: 0.22, tam: 0.36}},
    {t: 7.42,  ropa: 'gris', tela: [0.50, 1.02, 'verde'], p: 'paso2', q: {pL: [-0.38, 0, 0.12], pR: [0.3, 0, 0.55]}, en: 'pies', el: 0.24,
     a: {u: 0.34, v: 0.90, tam: 0.59}, b: {u: 0.30, v: 0.92, tam: 0.61},
     otros: [{p: 'paso', q: {pL: [0.3, 0, 0.5], pR: [-0.3, 0, 0.1]}, u: 0.11, v: 1.01, du: -0.06}, {p: 'espaldas', q: {hy: -0.4}, u: 0.60, v: 0.79, du: -0.02}, {p: 'deFrente', u: 0.84, v: 0.66, du: 0}],
     bloques: [[0.08, 0.62, 1.6, 3.6], [0.86, 0.98, 2.2, 0.3], [0.80, 0.70, 1.6, 0.2]]},
    {t: 8.0,  ropa: 'gris', tela: [0.30, 1.2, 'verde'], p: 'deFrente', q: {hz: 0.02, hx: -0.05}, en: 'cabeza', el: 0.0,
     a: {u: 0.50, v: 0.27, tam: 0.31}, b: {u: 0.49, v: 0.29, tam: 0.34}},
    {t: 8.5,  ropa: 'negro', tela: [0.20, 0.93, 'rojo'], p: 'bolsillo', q: {hy: -1.0}, en: 'cabeza', el: 0.04,
     a: {u: 0.49, v: 0.20, tam: 0.30}, b: {u: 0.48, v: 0.21, tam: 0.33}},
    {t: 9.0,  ropa: 'negro', tela: [-0.2, 0.93, 'rojo'], p: 'perfilMira', q: {hy: -0.95, hz: -0.02}, en: 'cabeza', el: 0.0,
     a: {u: 0.58, v: 0.27, tam: 0.42}, b: {u: 0.55, v: 0.28, tam: 0.47}},
    {t: 9.4,  ropa: 'gris', tela: [0.20, 0.94, 'verde'], p: 'chaqueta', q: {hz: 0.02}, en: 'cabeza', el: 0.08,     // la cámara se aleja
     a: {u: 0.39, v: 0.22, tam: 0.29}, b: {u: 0.42, v: 0.14, tam: 0.19}},
    {t: 10.0, sinPiso: true, ropa: 'negro', tela: [-0.3, 1.3, 'bn'], bn: true, p: 'cabizbajo', q: {hx: 0.5, hz: 0.28}, en: 'cabeza', el: 0.0,
     a: {u: 0.50, v: 0.33, tam: 0.38, roll: 0.06}, b: {u: 0.47, v: 0.35, tam: 0.42, roll: 0.1}},
    {t: 10.5, sinPiso: true, ropa: 'negro', tela: [-0.3, 0.86, 'bn'], bn: true, p: 'bnCamara', q: {hz: -0.06, hy: 0.25}, en: 'cabeza', el: 0.0,
     a: {u: 0.46, v: 0.37, tam: 0.52}, b: {u: 0.46, v: 0.38, tam: 0.57}},
    {t: 11.0, sinPiso: true, ropa: 'negro', tela: [-0.3, 1.3, 'bn'], bn: true, titulo: true, p: 'bnTitulo', q: {hx: 0.14}, en: 'cabeza', el: 0.0,
     a: {u: 0.63, v: 0.37, tam: 0.52}, b: {u: 0.63, v: 0.38, tam: 0.56}}
  ];
  KD.edShots = SHOTS;
  const shotAt = t => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (t >= SHOTS[i].t) k = i; return k; };
  const finDe = k => (k + 1 < SHOTS.length ? SHOTS[k + 1].t : DUR);

  // ---------- Colocar una figura en una pose (interpolada) ----------
  function colocar(r, P, nombre, delta, k) {
    Object.assign(r.base, {x: P.x, y: P.y || 0, z: P.z, yaw: 0, scale: 1});
    r.rest();
    r.body.y = POSES[nombre].bob || 0;
    pose(r, POSES[nombre], 1);
    if (delta) pose(r, delta, k);
    r.snap(); r.step(1 / 240);
    r.root.updateMatrixWorld(true);
  }

  // ---------- Cámara: de un encuadre en el cuadrado a posición en el mundo ----------
  let V = null;                                                     // vectores de trabajo (se crean en setup, cuando THREE ya existe)
  function base(el, az, roll) {
    const f = new THREE.Vector3(-Math.sin(az) * Math.cos(el), -Math.sin(el), -Math.cos(az) * Math.cos(el));
    const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
    const u = new THREE.Vector3().crossVectors(r, f);
    r.applyAxisAngle(f, roll); u.applyAxisAngle(f, roll);
    return {f, r, u};
  }
  function vista(ancla, enq, sh) {
    const tam = enq.tam, ancho = (sh.en === 'cabeza' ? 2 : 4.95) / tam, d = ancho / 2 / Math.tan(HF / 2);
    const B = base(sh.el, enq.az || 0, enq.roll || 0);
    const pos = ancla.clone().addScaledVector(B.f, -d).addScaledVector(B.r, -(enq.u - 0.5) * ancho).addScaledVector(B.u, -(0.5 - enq.v) * ancho);
    return {pos, ancho, d, B};
  }
  const rayo = (C, u, v) => C.B.f.clone().multiplyScalar(C.d).addScaledVector(C.B.r, (u - 0.5) * C.ancho).addScaledVector(C.B.u, (0.5 - v) * C.ancho);
  const enPiso = (C, u, v, y = 0) => { const dir = rayo(C, u, v), s = (y - C.pos.y) / Math.min(dir.y, -1e-3); return C.pos.clone().addScaledVector(dir, clamp(s, 0.2, 6)); };
  const enPlanoZ = (C, u, v, z) => { const dir = rayo(C, u, v), s = (z - C.pos.z) / dir.z; return C.pos.clone().addScaledVector(dir, s); };

  // ---------- Estado ----------
  let ST = null;
  const ORIG = new Map(), GRISMAP = new Map(), CACHE = {};
  const mapaGris = tex => {
    if (!GRISMAP.has(tex)) {
      const c = document.createElement('canvas'); c.width = tex.image.width; c.height = tex.image.height;
      const g = c.getContext('2d'); g.filter = 'grayscale(1)'; g.drawImage(tex.image, 0, 0);
      const t = tex.clone(); t.image = c; t.needsUpdate = true; GRISMAP.set(tex, t);
    }
    return GRISMAP.get(tex);
  };
  const luz = c => 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
  function gris(on) {
    ST.S.scene.traverse(o => {
      if (!o.isMesh) return;
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
        if (!m || !m.color || m.userData.fijo) return;
        if (!ORIG.has(m)) ORIG.set(m, {c: m.color.clone(), e: m.emissive ? m.emissive.clone() : null, map: m.map});
        const q = ORIG.get(m);
        if (on) { m.color.setScalar(luz(q.c)); if (q.e) m.emissive.setScalar(luz(q.e)); }
        else { m.color.copy(q.c); if (q.e) m.emissive.copy(q.e); }
        if (q.map) m.map = on ? mapaGris(q.map) : q.map;
      });
    });
    ST.grisOn = on;
  }
  const restaurar = () => ORIG.forEach((q, m) => { m.color.copy(q.c); if (q.e) m.emissive.copy(q.e); if (q.map) m.map = q.map; });
  // materiales del traje de una figura (para cambiarle la ropa en cada plano)
  const traje = r => { if (!r._traje) { const set = new Set(); r.root.traverse(o => { if (o.isMesh && o.material.color && o.material.color.getHex() === NEGRO) set.add(o.material); }); r._traje = [...set]; } return r._traje; };

  const texMadera = () => CACHE.madera || (CACHE.madera = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#d9b98c'; g.fillRect(0, 0, 256, 256); let a = 7;
    const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(120,80,40,${0.04 + r() * 0.07})`; g.lineWidth = 1 + r() * 2; const x = r() * 256; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - 0.5) * 18, 80, x + (r() - 0.5) * 18, 170, x + (r() - 0.5) * 10, 256); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })());
  const madera = (rx, ry, tono = 0xffffff) => { const map = texMadera().clone(); map.repeat.set(rx, ry); map.needsUpdate = true; return new THREE.MeshStandardMaterial({map, color: tono, roughness: 0.85, metalness: 0}); };

  // ---------- Precálculo de cada plano (cámaras, figuras, decorado) ----------
  function preparar(S) {
    const rigs = [S.rig, ...ST.clones];
    return SHOTS.map(sh => {
      const P = {x: 0, z: 0};
      colocar(S.rig, P, sh.p, null, 0);
      const ancla = new THREE.Vector3();
      if (sh.en === 'cabeza') S.rig.head.getWorldPosition(ancla); else ancla.set(0, 0, 0);
      const A = vista(ancla, sh.a, sh), B = vista(ancla, {...sh.a, ...sh.b}, sh);
      const otros = (sh.otros || []).slice(0, rigs.length - 1).map(o => { const p = enPiso(A, o.u, o.v), p2 = enPiso(A, o.u + (o.du || 0), o.v); return {...o, a: p, b: p2}; });
      const zTela = Math.min(0, ...otros.map(o => o.a.z)) - 2.2;
      let tela = null;
      if (sh.tela) { const x0 = enPlanoZ(A, sh.tela[0], 0.5, zTela).x, x1 = enPlanoZ(A, sh.tela[1], 0.5, zTela).x; tela = {x: (x0 + x1) / 2, w: Math.abs(x1 - x0), color: sh.tela[2]}; }
      const bloques = (sh.bloques || []).map(([u, v, w, h]) => { const p = enPiso(A, u, v); p.z = Math.max(p.z, zTela + w / 2); return {p, w, h}; });
      return {A, B, otros, zTela, tela, bloques};
    });
  }

  KD.scenes.edit = {
    title: 'Edit (poses)',
    duration: DUR,
    background: 0x2a2018,
    fog: [200, 400],
    ownBackground: true,
    hideFloor: true,
    pop: false,
    sway: 0,
    fields: [{id: 'titulo', label: 'Título final', value: 'KROM DIGITAL', tone: 'plano'}],
    toggles: [{id: 'clones', label: 'Planos con varias figuras', value: true}, {id: 'bn', label: 'Final en blanco y negro', value: true},
              {id: 'cuadro', label: 'Cuadrado como el original (franjas negras)', value: false}],
    timeline: [],

    setup(S) {
      const rig = S.rig;
      if (!rig.legs || !rig.snap) { S.onError && S.onError('Falta el character.js nuevo (piernas articuladas).'); ST = null; return; }
      restaurar();
      ST = {S, clones: [], grisOn: false, ult: -1};
      V = {a: new THREE.Vector3(), m: new THREE.Matrix4(), q: new THREE.Quaternion()};
      if (!rig._edReset) { const orig = rig.reset; rig.reset = () => { orig(); restaurar(); traje(rig).forEach(m => m.color.setHex(NEGRO)); }; rig._edReset = true; }   // al cambiar de escena KD vuelve a sus colores
      S.camera.near = 0.3; S.camera.far = 300; S.camera.updateProjectionMatrix();

      const L = S.lights; L.amb.color.set(0xfff3e6); L.amb.intensity = 0.24; L.key.color.set(0xffffff); L.key.intensity = 0.62; L.key.position.set(-6, 10, 9); L.back.intensity = 0; L.rim.intensity = 0;
      const sm = L.key.shadow.camera; Object.assign(sm, {left: -18, right: 18, top: 18, bottom: -18, near: 0.5, far: 70}); sm.updateProjectionMatrix();
      ST.hemi = new THREE.HemisphereLight(0xfff0e0, 0x6a4a2a, 0.24); S.props.add(ST.hemi);
      ST.contra = new THREE.DirectionalLight(0xbfd0ff, 0.22); ST.contra.position.set(8, 5, 2); S.props.add(ST.contra);     // luz lateral que separa el traje del telón

      const set = new THREE.Group(); S.props.add(set);
      const piso = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), madera(24, 24, 0xc2ae98)); piso.rotation.x = -PI / 2; piso.receiveShadow = true; set.add(piso); ST.piso = piso;
      ST.pared = new THREE.Group(); set.add(ST.pared);                                  // pared de tablas al fondo
      for (let i = -9; i <= 9; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(3.95, 30, 0.2), madera(1, 6, i % 2 ? 0xb29c85 : 0xc0ab93)); m.position.set(i * 4, 9, i % 2 ? 0 : 0.12); m.receiveShadow = true; ST.pared.add(m); }
      // telón con pliegues verticales (ancho 1: se escala en cada plano)
      const geo = new THREE.PlaneGeometry(1, 30, 120, 1), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 34 + (p.getY(i) > 0 ? 0.8 : 0)) * 0.22 + Math.sin(x * 83 + 1) * 0.07); }
      geo.computeVertexNormals();
      ST.telon = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color: COLOR.rojo, roughness: 0.95, side: THREE.DoubleSide})); ST.telon.receiveShadow = true; ST.telon.material.userData.fijo = true; set.add(ST.telon);
      // bloques y escalones
      ST.bloques = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), madera(1, 1, 0xd2bda4)); m.castShadow = m.receiveShadow = true; set.add(m); return m; });
      // banco negro
      const banco = new THREE.Group(), neg = new THREE.MeshStandardMaterial({color: 0x101014, metalness: 0.6, roughness: 0.35}), pieza = (g, x, y, z) => { const o = new THREE.Mesh(g, neg); o.position.set(x, y, z); o.castShadow = true; banco.add(o); return o; };
      pieza(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 28), 0, 0.92, 0);
      [[-0.45, -0.4], [0.45, -0.4], [-0.45, 0.4], [0.45, 0.4]].forEach(([x, z]) => pieza(new THREE.CylinderGeometry(0.04, 0.04, 0.92, 8), x, 0.46, z));
      pieza(new THREE.TorusGeometry(0.46, 0.035, 8, 28), 0, 0.42, 0).rotation.x = PI / 2;
      set.add(banco); ST.banco = banco;

      for (let i = 0; i < 3; i++) { const c = KD.buildCharacter(); c.root.visible = false; S.props.add(c.root); ST.clones.push(c); }

      // título alto y angosto (una palabra por línea), pegado a la cámara
      const texto = String(KD.fields.get(S.sceneName, this.fields[0])).trim().toUpperCase() || 'KROM DIGITAL';
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 1024; const g = cv.getContext('2d');
      const lineas = texto.split(/\s+/).slice(0, 3), alto = 1000 / lineas.length;
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 200px "Times New Roman", Georgia, serif';
      lineas.forEach((l, i) => { g.save(); g.translate(256, 12 + alto * (i + 0.5)); g.scale(Math.min(1.4, 490 / g.measureText(l).width), alto / 165); g.fillText(l, 0, 0); g.restore(); });
      const plano = (mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); m.material.userData.fijo = true; m.renderOrder = 10; m.frustumCulled = false; S.props.add(m); return m; };
      ST.titulo = plano(new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(cv), transparent: true, depthTest: false}));
      ST.franjas = [1, -1].map(() => plano(new THREE.MeshBasicMaterial({color: 0x000000, depthTest: false, transparent: true})));
      ST.negro = plano(new THREE.MeshBasicMaterial({color: 0x000000, depthTest: false, transparent: true, opacity: 0})); ST.negro.renderOrder = 12;

      ST.bnOk = S.on('bn'); ST.clonesOk = S.on('clones'); ST.cuadro = S.on('cuadro');
      ST.planos = preparar(S);
    },

    update(t, S) {
      if (!ST) return;
      const tl = Math.max(0, t) % 12;                               // en la vista previa se repite cada 12 s
      const k = shotAt(tl), sh = SHOTS[k], P = ST.planos[k], x = clamp((tl - sh.t) / (finDe(k) - sh.t), 0, 1);
      const e = x * (2 - x) * 0.6 + x * 0.4;                        // arranca con impulso tras el corte y sigue sin detenerse
      const cambio = k !== ST.ult; ST.ult = k; ST.k = k; ST.e = e; ST.tl = tl;

      const bn = !!sh.bn && ST.bnOk;
      if (bn !== ST.grisOn) gris(bn);
      const color = sh.bn && !ST.bnOk ? 'verde' : P.tela && P.tela.color;
      // decorado
      ST.telon.visible = !!P.tela;
      if (P.tela) { ST.telon.scale.set(P.tela.w, 1, 1); ST.telon.position.set(P.tela.x, 8, P.zTela); ST.telon.material.color.setHex(COLOR[color]); }
      ST.pared.position.z = P.zTela - 0.6; ST.piso.visible = !sh.sinPiso;
      ST.bloques.forEach((b, i) => { const d = P.bloques[i]; b.visible = !!d; if (d) { b.scale.set(d.w, d.h, d.w); b.position.set(d.p.x, d.h / 2, d.p.z); } });
      ST.banco.visible = !!sh.banco; ST.banco.position.set(0, 0, -0.1);
      // luces: neutras en blanco y negro (las cálidas lo dejarían sepia)
      S.lights.amb.color.setHex(bn ? 0xffffff : 0xfff3e6); ST.hemi.color.setHex(bn ? 0xffffff : 0xfff0e0); ST.hemi.groundColor.setHex(bn ? 0x505050 : 0x6a4a2a); ST.contra.color.setHex(bn ? 0xffffff : 0xbfd0ff);
      S.lights.amb.intensity = bn ? 0.55 : 0.24; S.lights.key.intensity = bn ? 0.95 : 0.62;
      // figuras
      const vestir = r => { traje(r).forEach(m => m.color.setHex(ROPA[sh.ropa])); };
      colocar(S.rig, {x: 0, z: 0}, sh.p, sh.q, e); vestir(S.rig);
      ST.clones.forEach((c, i) => {
        const o = ST.clonesOk && P.otros[i]; c.root.visible = !!o; if (!o) return;
        colocar(c, {x: lerp(o.a.x, o.b.x, e), z: o.a.z}, o.p, o.q, e); vestir(c);
      });
      if (cambio && KD.audio) { KD.audio.sfx('click'); if (k % 2 === 0) KD.audio.sfx('thump', 5); }
    },

    camera(t, cam) {
      if (!ST || ST.k === undefined) return;
      const k = ST.k, sh = SHOTS[k], P = ST.planos[k], e = ST.e, tl = ST.tl;
      const enq = {...sh.a}; Object.entries(sh.b).forEach(([n, v]) => { enq[n] = lerp(sh.a[n] || 0, v, e); });
      const roll = enq.roll || 0, B = base(sh.el, enq.az || 0, roll);
      const ancho = lerp(P.A.ancho, P.B.ancho, e);
      cam.position.lerpVectors(P.A.pos, P.B.pos, e);
      cam.position.addScaledVector(B.r, Math.sin(tl * 3.1) * 0.0022 * ancho).addScaledVector(B.u, Math.sin(tl * 4.3) * 0.0018 * ancho);   // pulso de cámara en mano
      cam.quaternion.setFromRotationMatrix(V.m.makeBasis(B.r, B.u, V.a.copy(B.f).negate()));
      cam.up.copy(B.u);
      const asp = KD.config.H / KD.config.W;
      cam.fov = 2 * Math.atan(Math.tan(HF / 2) * asp) * 180 / PI; cam.updateProjectionMatrix();

      // elementos pegados a la cámara (a 1 unidad: el cuadrado central mide `q`)
      const q = 2 * Math.tan(HF / 2);
      const pegar = (m, u, v, w, h) => { m.position.set((u - 0.5) * q, (0.5 - v) * q, -1).applyQuaternion(cam.quaternion).add(cam.position); m.quaternion.copy(cam.quaternion); m.scale.set(w * q, h * q, 1); };
      ST.titulo.visible = !!sh.titulo; if (sh.titulo) pegar(ST.titulo, 0.17, 0.52, 0.28, 0.6);
      const borde = (asp - 1) / 2;
      ST.franjas.forEach((m, i) => { m.visible = ST.cuadro; if (ST.cuadro) pegar(m, 0.5, i ? 1 + borde / 2 : -borde / 2, 1.1, borde * 1.02); });
      const fundido = clamp((tl - 11.3) / 0.12, 0, 1);              // termina en negro, como el original
      ST.negro.visible = fundido > 0; ST.negro.material.opacity = fundido; pegar(ST.negro, 0.5, 0.5, 1.2, asp * 1.2);
    }
  };
  KD.edClones = () => (ST ? ST.clones : []);
})();