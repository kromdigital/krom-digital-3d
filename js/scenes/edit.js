// ESCENA: "Edit" — KD hace una serie de poses de sesión de fotos con cortes rápidos al ritmo (inspirada en un edit de TikTok).
//
//  · Estudio: piso de madera contrachapada, paneles de madera, bloques y escalones, banco negro y un telón que cambia de color
//    (rojo, azul y verde) en cada corte.
//  · 23 planos en 11.5 s: los 4 primeros son más lentos y se van acercando; desde los 2 s hay un corte exacto cada 0.5 s (≈ 120 BPM).
//    Planos generales, medios y primerísimos, cámara inclinada, y planos con 2 y 3 figuras (KD se clona).
//  · Poses: de perfil, inclinado, manos juntas frente a la cara, recargado en la pared, sentado en el piso abrazando las rodillas,
//    cuerpo casi horizontal, sentado en el banco, caminando, mirando sobre el hombro, mano en el bolsillo... (también salen en la pestaña "Gestos" como "Ed_…").
//  · Final en blanco y negro con un título alto y angosto.
//  · Cada corte suena con un clic de obturador. Para la música usa "Mi archivo…" en la pestaña Sonido y pon tu canción (≈ 120 BPM).
//
// Requiere el character.js nuevo (con piernas articuladas: rig.legs y rig.snap).
(function () {
  const PI = Math.PI, TAU = PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const FONDOS = {rojo: 0xc4160c, azul: 0x0a4aa6, verde: 0x0c5a30, bn: 0x6a6a6a};

  // ---------- Poses ----------
  // ik: lleva una mano a un punto en coordenadas del cuerpo (x: derecha de la pantalla, y: altura desde el piso, z: hacia el frente)
  const ik = (r, arm, lx, ly, lz, w) => {
    const P = r.base, c = Math.cos(P.yaw), s = Math.sin(P.yaw), k = P.scale;
    r.alcanzar(arm, P.x + (lx * c + lz * s) * k, P.y + r.bob + ly * k, P.z + (-lx * s + lz * c) * k, w);
  };
  // o: rx ry rz (cuerpo) · hx hy hz (cabeza) · aL / aR = [hombro x, hombro z, codo x] · pL / pR = [cadera x, cadera z, rodilla x] · bob (bajar el cuerpo) · ik = [['L'|'R', x, y, z], …]
  const pose = (r, o, w = 1) => {
    const T = (obj, ax, v) => { if (v !== undefined) r.to(obj, ax, v, w); };
    T(r.root, 'x', o.rx); T(r.root, 'y', o.ry); T(r.root, 'z', o.rz);
    T(r.head, 'x', o.hx); T(r.head, 'y', o.hy); T(r.head, 'z', o.hz);
    [['L', r.armL], ['R', r.armR]].forEach(([k, a]) => { const v = o['a' + k]; if (v) { T(a.sh, 'x', v[0]); T(a.sh, 'z', v[1]); T(a.el, 'x', v[2]); } });
    if (r.legs) [['L', r.legs.L], ['R', r.legs.R]].forEach(([k, l]) => { const v = o['p' + k]; if (v) { T(l.hip, 'x', v[0]); T(l.hip, 'z', v[1]); T(l.knee, 'x', v[2]); } });
    if (o.bob !== undefined) r.bob = o.bob;
    if (o.ik) o.ik.forEach(([arm, x, y, z]) => ik(r, arm === 'L' ? r.armL : r.armR, x, y, z, w));
  };
  const POSES = {
    perfil:           {ry: 1.45, hx: 0.38, hy: -0.15, hz: 0.04, aL: [0.15, -0.1, -0.3], aR: [0.1, 0.1, -0.35]},                                          // de perfil, mirando al piso, manos cerca de los bolsillos
    perfilInclinado:  {ry: 1.5, rx: 0.12, hx: 0.55, hy: -0.1, aL: [-0.2, -0.12, -0.5], aR: [-0.15, 0.12, -0.45], pR: [-0.15, 0, 0.1]},                   // de perfil, inclinado hacia delante
    inclinadoCamara:  {ry: 0.3, rz: 0.42, hx: 0.1, hy: -0.15, hz: -0.55, aL: [0.1, -0.12, -0.2], aR: [-0.2, 0.15, -0.3]},                                  // cuerpo ladeado y cabeza contraria (plano inclinado)
    manosJuntas:      {ry: 0.35, hx: -0.05, hy: 0.55, hz: 0.1, ik: [['L', -0.14, 3.55, 1.0], ['R', 0.14, 3.55, 1.0]]},                                    // manos juntas frente a la boca, mirando de lado
    recargado:        {rz: 0.3, hx: 0.1, hy: 0.3, hz: 0.25, aL: [-0.8, -0.15, -1.5], aR: [-0.5, 0.08, -2.3], pL: [-0.1, 0, 0.15]},                         // recargado en la pared con la mano en la barbilla
    sentadoSuelo:     {bob: -1.12, ry: 0.2, hx: 0.5, hy: -0.7, pL: [-1.85, 0.05, 2.3], pR: [-1.85, -0.05, 2.3], ik: [['L', -0.5, 1.95, 0.8], ['R', 0.5, 1.95, 0.8]]},   // en el piso abrazando las rodillas
    horizontal:       {rz: 0.95, hx: 0.2, hy: 0.1, hz: 0.35, aL: [0.0, -0.1, -0.2], aR: [-0.35, 0.2, -1.0]},                                              // cuerpo casi horizontal, cabeza caída
    banquito:         {bob: -0.225, ry: 0.25, hx: 0.12, hy: -0.2, hz: 0.15, pL: [-1.57, -0.3, 1.4], pR: [-1.57, 0.3, 1.4], ik: [['L', -0.55, 1.8, 0.8], ['R', 0.55, 1.8, 0.8]]},   // sentado en el banco, piernas abiertas, manos en las rodillas
    banquito2:        {bob: -0.225, ry: -0.3, hx: 0.3, hy: 0.25, hz: -0.1, pL: [-1.57, -0.25, 1.4], pR: [-1.57, 0.25, 1.4], ik: [['L', -0.14, 1.35, 0.8], ['R', 0.14, 1.35, 0.8]]},  // sentado en el banco, manos juntas entre las rodillas
    tresA:            {ry: 0.4, hx: 0.15, hy: -0.1, ik: [['L', -0.14, 1.7, 0.85], ['R', 0.14, 1.7, 0.85]]},                                                // de pie con las manos juntas al frente
    tresB:            {ry: -0.45, hx: 0.45, hy: 0.2, aL: [0.05, -0.1, -0.2], aR: [0.05, 0.1, -0.2]},                                                      // de pie mirando al piso
    caminando:        {ry: 1.1, rx: 0.05, hx: 0.1, hy: -0.4, aL: [0.45, -0.1, -0.15], aR: [-0.5, 0.1, -0.3], pL: [-0.5, 0, 0.1], pR: [0.4, 0, 0.8]},        // a mitad de un paso
    cabezaInclinada:  {ry: 0.3, hx: 0.15, hy: -0.25, hz: 0.3, aL: [0.05, -0.1, -0.2], aR: [0.05, 0.1, -0.2]},
    cabezaInclinada2: {ry: -0.35, hx: -0.1, hy: 0.4, hz: -0.35, aL: [0.05, -0.1, -0.2], aR: [0.05, 0.1, -0.2]},
    sobreHombro:      {ry: 2.4, hx: 0.05, hy: -1.9, hz: 0.15, aL: [0.05, -0.1, -0.2], aR: [0.05, 0.1, -0.2]},                                            // de espaldas, mirando sobre el hombro
    sobreHombro2:     {ry: -2.2, hx: 0.0, hy: 1.8, hz: -0.1, aL: [0.05, -0.1, -0.2], aR: [0.05, 0.1, -0.2]},
    cabezaEnPared:    {rz: 0.2, hx: 0.15, hy: 0.1, hz: 0.45, pR: [-0.25, 0, 0.4], ik: [['L', -0.14, 1.8, 0.85], ['R', 0.14, 1.8, 0.85]]},               // recargado con la cabeza en la pared, manos al frente
    mirada:           {ry: 0.5, hx: 0.08, hy: -0.45, hz: 0.1, aL: [0.05, -0.1, -0.25], aR: [0.05, 0.1, -0.25]},
    mirada2:          {ry: -0.45, hx: 0.05, hy: 0.5, hz: -0.1, aL: [0.05, -0.1, -0.25], aR: [0.05, 0.1, -0.25]},
    bolsillo:         {ry: -0.2, hx: 0.05, hy: 0.2, hz: -0.12, aR: [0.05, 0.12, -0.25], ik: [['L', -0.85, 1.5, 0.35]]},                                  // una mano en el bolsillo
    chaqueta:         {ry: 0.15, hx: -0.05, hy: -0.1, ik: [['L', -0.85, 1.5, 0.35], ['R', 0.85, 1.5, 0.35]]},                                          // las dos manos en los bolsillos
    bnAbajo:          {ry: 0.6, hx: 0.7, hy: -0.3, hz: 0.35, aL: [0.05, -0.1, -0.2], aR: [0.05, 0.1, -0.2]},
    bnCamara:         {ry: 0.5, hx: 0.05, hy: -0.3, hz: 0.08, aL: [0.05, -0.1, -0.2], aR: [0.05, 0.1, -0.2]},
    bnTitulo:         {ry: 0.3, hx: 0.0, hy: -0.15, hz: -0.12, aL: [0.05, -0.1, -0.2], aR: [0.05, 0.1, -0.2]}
  };
  KD.edPoses = POSES;
  Object.keys(POSES).forEach(n => { KD.gestures['ed_' + n] = (r, lt, w) => pose(r, POSES[n], w); });      // cada pose también se puede probar suelta desde la pestaña "Gestos"

  // ---------- Plano a plano ----------
  // fondo: color del telón (o 'madera' = pared de madera) · kd/clones: pose y posición {pose, x, z, y, yaw} · cam: {d distancia, y altura, az ángulo, la = a dónde mira, fov, roll inclinación, zoom = cuánto se acerca por segundo}
  // foco: punto [x, z] alrededor del que está la cámara (por omisión, donde está KD) · banco: pone el banco · bn: blanco y negro · titulo: muestra el título
  const C = (d, y, az, la, fov, roll = 0, zoom = 0) => ({d, y, az, la, fov, roll, zoom});
  const SHOTS = [
    {t: 0.0,  fondo: 'rojo',   kd: {pose: 'perfil', x: -2.2, z: 0},                cam: C(12.5, 3.2, 0.12, [0.4, 2.6, 0], 34, 0, 1.0)},
    {t: 0.5,  fondo: 'rojo',   kd: {pose: 'perfilInclinado', x: -2.2, z: 0},       cam: C(12, 3.2, 0.12, [0.4, 2.6, 0], 34, 0.05, 1.0)},
    {t: 1.0,  fondo: 'rojo',   kd: {pose: 'inclinadoCamara', x: 0, z: 0},          cam: C(8.5, 3.9, 0.0, [-0.9, 3.0, 0], 34, 0.3, 0.8)},
    {t: 1.5,  fondo: 'rojo',   kd: {pose: 'manosJuntas', x: 0, z: 0},              cam: C(6.4, 3.9, 0.25, [0, 3.7, 0.4], 34, 0.0, 0.4)},
    {t: 2.0,  fondo: 'rojo',   kd: {pose: 'recargado', x: -6.4, z: 0}, clones: [{pose: 'sentadoSuelo', x: -1.4, z: 2.2}],  cam: C(14, 5.2, 0.25, [0, 2.2, 0], 42, 0, 0.3), foco: [-3.9, 1.2]},
    {t: 2.5,  fondo: 'azul',   kd: {pose: 'horizontal', x: 0.4, z: 0},             cam: C(7.5, 2.6, 0.0, [-1.0, 1.9, 0], 38, -0.3, 0.4)},
    {t: 3.0,  fondo: 'rojo',   kd: {pose: 'banquito', x: 0, z: 0}, banco: true,    cam: C(10, 3.6, -0.25, [0, 2.4, 0], 36, 0, 0.5)},
    {t: 3.5,  fondo: 'azul',   kd: {pose: 'tresA', x: -2.5, z: 1.2}, clones: [{pose: 'tresB', x: 0.2, z: -1.3}, {pose: 'caminando', x: 2.6, y: 0.45, z: -3.6}],  cam: C(15, 4.8, 0.3, [0, 2.6, -1], 50, 0, 0.3), foco: [0, 0]},
    {t: 4.0,  fondo: 'madera', kd: {pose: 'mirada', x: 0, z: 0},                    cam: C(7.5, 4.0, -0.2, [0, 3.6, 0], 34, 0.15, 0.5)},
    {t: 4.5,  fondo: 'azul',   kd: {pose: 'banquito2', x: 0.6, z: 0}, banco: true,  cam: C(10.5, 3.2, 0.2, [0, 2.3, 0], 36, 0, 0.4)},
    {t: 5.0,  fondo: 'rojo',   kd: {pose: 'cabezaInclinada', x: 0, z: 0},          cam: C(7.4, 3.9, 0.1, [0, 3.7, 0], 34, -0.25, 0.4)},
    {t: 5.5,  fondo: 'verde',  kd: {pose: 'cabezaInclinada2', x: 0, z: 0},         cam: C(7.0, 4.3, -0.3, [0, 4.0, 0], 34, 0.3, 0.4)},
    {t: 6.0,  fondo: 'madera', kd: {pose: 'sobreHombro', x: 0, z: 0},              cam: C(7.0, 4.2, 0.2, [0, 3.9, 0], 34, 0.1, 0.4)},
    {t: 6.5,  fondo: 'verde',  kd: {pose: 'cabezaEnPared', x: -6.2, z: 0},         cam: C(10, 3.7, 0.15, [-0.3, 2.6, 0], 34, 0, 0.4)},
    {t: 7.0,  fondo: 'azul',   kd: {pose: 'mirada2', x: 0, z: 0},                  cam: C(7.2, 3.9, -0.35, [0, 3.6, 0], 34, -0.1, 0.5)},
    {t: 7.5,  fondo: 'verde',  kd: {pose: 'tresA', x: -2.4, z: 1.4}, clones: [{pose: 'tresB', x: 0.2, z: -1.2}, {pose: 'bolsillo', x: 2.8, y: 0.45, z: -3.6}],  cam: C(15, 4.6, -0.3, [0, 2.6, -1], 50, 0, 0.3), foco: [0, 0]},
    {t: 8.0,  fondo: 'verde',  kd: {pose: 'cabezaInclinada', x: 0, z: 0},          cam: C(7.0, 4.3, 0.0, [0, 4.0, 0], 34, -0.2, 0.4)},
    {t: 8.5,  fondo: 'rojo',   kd: {pose: 'bolsillo', x: 0, z: 0},                 cam: C(11, 3.0, 0.1, [0, 2.5, 0], 32, 0, 0.5)},
    {t: 9.0,  fondo: 'rojo',   kd: {pose: 'sobreHombro2', x: 0, z: 0},             cam: C(7.0, 4.3, -0.2, [0, 4.0, 0], 34, 0, 0.4)},
    {t: 9.5,  fondo: 'verde',  kd: {pose: 'chaqueta', x: 0, z: 0},                 cam: C(11, 3.0, 0.0, [0, 2.6, 0], 32, 0, 0.5)},
    {t: 10.0, fondo: 'bn',     kd: {pose: 'bnAbajo', x: 0, z: 0}, bn: true,        cam: C(7.2, 4.2, 0.1, [0, 3.9, 0], 34, 0.45, 0.3)},
    {t: 10.5, fondo: 'bn',     kd: {pose: 'bnCamara', x: 0, z: 0}, bn: true,       cam: C(7.0, 4.2, 0.0, [0, 4.0, 0], 34, 0, 0.3)},
    {t: 11.0, fondo: 'bn',     kd: {pose: 'bnTitulo', x: 0, z: 0}, bn: true, titulo: true, cam: C(7.8, 4.2, -0.1, [-0.55, 4.0, 0], 34, 0, 0.3)}
  ];
  KD.edShots = SHOTS;                                                      // (para revisar el guion desde la consola)
  const shotAt = t => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (t >= SHOTS[i].t) k = i; return k; };

  // ---------- Estado ----------
  let ST = null;                                                           // {S, telon, panel, banco, rebote, clones, titulo, grisOn, ult, ultT, mainShot, rig0}
  const ORIG = new Map();                                                  // colores originales de los materiales que se pasan a blanco y negro
  function gris(on) {
    if (!ST) return;
    const rec = o => { if (!o.isMesh) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
      if (!m || !m.color) return; if (!ORIG.has(m)) ORIG.set(m, {c: m.color.clone(), e: m.emissive ? m.emissive.clone() : null});
      const q = ORIG.get(m), g = (c) => 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
      if (on) { m.color.setScalar(g(q.c)); if (m.emissive && q.e) m.emissive.setScalar(g(q.e)); } else { m.color.copy(q.c); if (m.emissive && q.e) m.emissive.copy(q.e); } }); };
    ST.S.scene.traverse(rec); ST.grisOn = on;
  }

  // ---------- Textura de madera contrachapada ----------
  const CACHE = {};
  const texMadera = () => CACHE.madera || (CACHE.madera = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#d9b98c'; g.fillRect(0, 0, 256, 256); let a = 7;
    const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(120,80,40,${0.04 + r() * 0.07})`; g.lineWidth = 1 + r() * 2; const x = r() * 256; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - 0.5) * 18, 80, x + (r() - 0.5) * 18, 170, x + (r() - 0.5) * 10, 256); g.stroke(); }
    for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(110,70,35,0.18)'; g.beginPath(); g.ellipse(r() * 256, r() * 256, 6 + r() * 6, 3 + r() * 3, 0, 0, TAU); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })());

  KD.scenes.edit = {
    title: 'Edit (poses)',
    duration: 11.5,
    background: 0x2a2018,
    fog: [120, 300],
    ownBackground: true,
    hideFloor: true,
    pop: false,                                    // KD aparece de golpe, sin el rebote de entrada
    sway: 0,                                       // sin balanceo: las poses quedan quietas como en una foto
    fields: [{id: 'titulo', label: 'Título final', value: 'KROM DIGITAL', tone: 'plano'}],
    toggles: [{id: 'clones', label: 'Planos con varias figuras', value: true}, {id: 'bn', label: 'Final en blanco y negro', value: true}],
    timeline: [{at: 0, gesture: 'edit', dur: 13}],

    setup(S) {
      const rig = S.rig; ST = {S, clones: [], grisOn: false, mainShot: -1, ult: -1, ultT: 0};
      if (!rig.legs) S.onError && S.onError('Falta el character.js nuevo (piernas articuladas) para las poses sentado.');
      if (!rig._edReset) { const orig = rig.reset; rig.reset = () => { orig(); if (ORIG.size) { ORIG.forEach((q, m) => { m.color.copy(q.c); if (m.emissive && q.e) m.emissive.copy(q.e); }); } }; rig._edReset = true; }   // al cambiar de escena KD vuelve a sus colores
      S.camera.near = 0.3; S.camera.far = 220; S.camera.updateProjectionMatrix();

      // luces de estudio
      const L = S.lights; L.amb.color.set(0xfff3e6); L.amb.intensity = 0.62; L.key.color.set(0xffffff); L.key.intensity = 1.0; L.key.position.set(5, 11, 10); L.back.intensity = 0; L.rim.intensity = 0.0;
      const sh = L.key.shadow.camera; Object.assign(sh, {left: -16, right: 16, top: 16, bottom: -16, near: 0.5, far: 60}); sh.updateProjectionMatrix();
      S.props.add(new THREE.HemisphereLight(0xfff0e0, 0x6a4a2a, 0.35));
      ST.rebote = new THREE.PointLight(0xc4160c, 1.3, 30); ST.rebote.position.set(0, 3.5, -5); S.props.add(ST.rebote);     // luz que rebota del telón (cambia de color con él)

      const set = new THREE.Group(); S.props.add(set);
      const mad = (w, h, d, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({map: texMadera(), roughness: 0.85, metalness: 0})); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; set.add(m); return m; };
      const piso = mad(70, 0.2, 70, 0, -0.1, -10); piso.material.map = texMadera().clone(); piso.material.map.repeat.set(14, 14); piso.material.map.needsUpdate = true; piso.castShadow = false;
      [-7, -1.8, 3.4].forEach((z, i) => mad(0.25, 12, 5.2, -9 + (i % 2) * 0.12, 6, z));                          // pared de madera a la izquierda
      [-6, -0.8].forEach((z, i) => mad(0.25, 12, 5.2, 9.5 - (i % 2) * 0.1, 6, z));                                 // y a la derecha
      mad(0.2, 11, 4.5, -6.8, 5.5, -9.3, 0.55);                                                                   // panel apoyado en la esquina
      mad(10, 0.45, 7, 1, 0.225, -4.5); mad(3.2, 1.0, 3, 5.2, 0.5, -4.2); mad(2.4, 1.9, 2.4, -5.2, 0.95, -6); mad(1.8, 0.7, 1.8, -1.2, 0.35, -7);    // plataforma, escalón y bloques
      ST.panel = mad(24, 12, 0.2, 0, 6, -9.8);                                                                    // pared de madera al fondo (para los planos sin telón)
      // telón con pliegues verticales
      const geo = new THREE.PlaneGeometry(24, 14, 80, 1), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 1.7) * 0.3 + Math.sin(x * 4.3 + 1) * 0.1); }
      geo.computeVertexNormals();
      ST.telon = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color: FONDOS.rojo, roughness: 0.95, side: THREE.DoubleSide})); ST.telon.position.set(0, 7, -10); ST.telon.receiveShadow = true; set.add(ST.telon);
      // banco negro con aro para los pies
      const banco = new THREE.Group(), neg = new THREE.MeshStandardMaterial({color: 0x101014, metalness: 0.6, roughness: 0.35}), pieza = (g, x, y, z) => { const o = new THREE.Mesh(g, neg); o.position.set(x, y, z); o.castShadow = true; banco.add(o); return o; };
      pieza(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 28), 0, 0.95, 0);
      [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]].forEach(([x, z]) => pieza(new THREE.CylinderGeometry(0.04, 0.04, 0.95, 8), x, 0.475, z));
      const aro = pieza(new THREE.TorusGeometry(0.42, 0.035, 8, 28), 0, 0.5, 0); aro.rotation.x = PI / 2;
      banco.visible = false; set.add(banco); ST.banco = banco;

      // figuras extra (clones de KD) para los planos con varias figuras
      for (let i = 0; i < 2; i++) { const c = KD.buildCharacter(); c.root.visible = false; c.pop = 1; S.props.add(c.root); c.mainShot = -1; ST.clones.push(c); }
      // título alto y angosto para el final
      const t = String(KD.fields.get(S.sceneName, this.fields[0])).trim().toUpperCase() || 'KROM DIGITAL';
      ST.titulo = KD.textPlane([{t, c: '#ffffff'}], 4.4, 150); ST.titulo.scale.set(0.5, 2.4, 1); ST.titulo.visible = false; S.props.add(ST.titulo);
      ST.bnOk = S.on('bn'); ST.clonesOk = S.on('clones');
    },

    update(t, S) {
      if (!ST) return;
      const sh = SHOTS[shotAt(t)], k = shotAt(t), dt = clamp(t - ST.ultT, 0, 0.05); ST.ultT = t;
      const cambio = k !== ST.ult; ST.ult = k;
      // el decorado cambia con el plano
      const fondo = (sh.bn && !ST.bnOk) ? 'verde' : sh.fondo;
      ST.telon.visible = fondo !== 'madera'; ST.panel.visible = fondo === 'madera';
      if (fondo !== 'madera') { ST.telon.material.color.setHex(FONDOS[fondo]); ST.rebote.color.setHex(FONDOS[fondo]); } else ST.rebote.color.setHex(0xd9b98c);
      ST.banco.visible = !!sh.banco; if (sh.banco) ST.banco.position.set(sh.kd.x, 0, sh.kd.z + 0.35);
      const bn = !!sh.bn && ST.bnOk; if (bn !== ST.grisOn) gris(bn);
      if (cambio && KD.audio) { KD.audio.sfx('click'); if (k % 2 === 0) KD.audio.sfx('thump', 5); }                  // clic de obturador en cada corte
      // las demás figuras (se colocan, se ponen en pose, se "congelan" en cada corte y se avanzan)
      ST.clones.forEach((c, i) => {
        const f = ST.clonesOk && sh.clones && sh.clones[i]; c.root.visible = !!f; if (!f) { c.mainShot = -1; return; }
        Object.assign(c.base, {x: f.x, y: f.y || 0, z: f.z, yaw: f.yaw || 0}); c.rest();
        const nuevo = c.mainShot !== k; c.mainShot = k;
        pose(c, POSES[f.pose], 1); if (nuevo) { c.body.y = c.bob; pose(c, POSES[f.pose], 1); c.snap(); }
        c.step(dt || 1 / 60);
      });
      if (ST.titulo) ST.titulo.visible = !!sh.titulo;
    },

    camera(t, cam, S) {
      const k = shotAt(t), sh = SHOTS[k], lt = t - sh.t, c = sh.cam, f = sh.foco || [sh.kd.x, sh.kd.z];
      const d = Math.max(2.5, c.d - c.zoom * lt), tr = 0.012;                                                       // pequeño temblor de cámara en mano
      cam.up.set(Math.sin(c.roll + Math.sin(t * 2.1) * tr), Math.cos(c.roll), 0);
      cam.fov = c.fov; cam.updateProjectionMatrix();
      cam.position.set(f[0] + Math.sin(c.az) * d + Math.sin(t * 3.3) * 0.02, c.y + Math.sin(t * 2.7) * 0.02, f[1] + Math.cos(c.az) * d);
      cam.lookAt(f[0] + c.la[0], c.la[1], f[1] + c.la[2]);
      if (ST && ST.titulo && ST.titulo.visible) {                                                                    // el título flota a la izquierda, pegado a la cámara
        const fw = V.set(0, 0, -1).applyQuaternion(cam.quaternion), rt = V2.set(1, 0, 0).applyQuaternion(cam.quaternion);
        ST.titulo.position.copy(cam.position).addScaledVector(fw, 6.5).addScaledVector(rt, -1.55); ST.titulo.quaternion.copy(cam.quaternion);
      }
    }
  };
  const V = new THREE.Vector3(), V2 = new THREE.Vector3();
  KD.edClones = () => (ST ? ST.clones : []);

  // ---------- El gesto "edit": coloca y pone en pose a KD en cada plano ----------
  KD.gestures.edit = (r, lt) => {
    if (!ST || ST.S.current !== KD.scenes.edit) return;                                                            // solo actúa dentro de la escena "Edit"
    const k = shotAt(lt), sh = SHOTS[k], kd = sh.kd, cambio = k !== ST.mainShot; ST.mainShot = k;
    Object.assign(r.base, {x: kd.x, y: kd.y || 0, z: kd.z, yaw: kd.yaw || 0});
    pose(r, POSES[kd.pose], 1);
    if (cambio) { r.body.y = r.bob; pose(r, POSES[kd.pose], 1); if (r.snap) r.snap(); }                              // al cortar, la pose cambia de golpe
  };
})();