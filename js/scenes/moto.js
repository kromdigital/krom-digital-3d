// ESCENA + GESTO: "Moto" — KD conduce una moto deportiva de noche por la ciudad.
//
//  · Ciudad infinita: edificios con ventanas encendidas, letreros de neón, faroles, tráfico, luna y estrellas.
//  · Moto con ruedas que giran, faro, luz trasera con estela, humo del escape.
//  · Efectos: lluvia, líneas de velocidad, TURBO (llama, chispas, caballito) y cámara con temblor.
//  · Todo se calcula a partir del tiempo, así que la animación es continua y se graba igual cada vez.
//  · Gesto "conducirMoto" (pestaña Gestos): en otras escenas solo muestra la pose de motociclista.
//
// Instalar: guardar en js/scenes/moto.js y añadir en index.html, junto a las demás escenas:
//   <script src="js/scenes/moto.js"></script>
(function () {
  const PI = Math.PI, TAU = PI * 2;
  const DUR = 20;                         // duración del video (s)
  const LARGO = 180;                      // largo del tramo de ciudad que se recicla
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const suave = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const mod = (a, n) => ((a % n) + n) % n;
  const azar = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };   // "aleatorio" repetible

  // ---------- Movimiento de la moto ----------
  const turbo = t => suave(11.8, 12.5, t) * (1 - suave(15.6, 16.6, t));                                  // 0 → 1 → 0
  const caballito = t => 0.34 * suave(12.3, 13.0, t) * (1 - suave(14.4, 15.2, t));                       // ángulo (rad)
  const carril = t => 1.5 * Math.sin(t * 0.62) + 0.5 * Math.sin(t * 1.31);                               // posición lateral
  const inclinacion = t => clamp(-(carril(t + 0.25) - carril(t - 0.05)) * 0.6, -0.3, 0.3);               // se ladea al cambiar de carril
  // distancia recorrida: velocidad base 26 u/s y 22 extra durante el turbo (integrada para que no dé saltos)
  const TABLA = [0];
  for (let i = 1; i <= 2400; i++) TABLA[i] = TABLA[i - 1] + (26 + 22 * turbo(i / 60)) / 60;
  const distancia = t => { const x = Math.max(0, t) * 60, i = Math.floor(x); return i >= 2400 ? TABLA[2400] + (x - 2400) * 26 / 60 : lerp(TABLA[i], TABLA[i + 1], x - i); };

  // ---------- Cámaras ----------
  // t: segundo del corte · p: posición respecto a la moto · m: a dónde mira · fov · d: desplazamiento lento durante el plano
  const TOMAS = [
    {t: 0.0,  n: 'Entrada',        p: [7.5, 2.2, 13],   m: [0, 2.6, 0],    fov: 40, d: [-1.6, 0.3, -1.5]},
    {t: 4.0,  n: 'Lado',           p: [13.5, 3.0, 2.0], m: [0, 2.6, 0],    fov: 40, d: [0, 0.2, -4]},
    {t: 7.0,  n: 'Rueda',          p: [4.4, 0.9, 7.4],  m: [0, 2.4, 0.4],  fov: 48, d: [0.8, 0.4, 0]},
    {t: 9.0,  n: 'Persecución',    p: [-2.0, 6.0, -12], m: [0, 2.8, 4],    fov: 44, d: [3.5, -0.8, 1]},
    {t: 12.0, n: 'Turbo',          p: [-9.5, 2.0, 7.5], m: [0, 2.8, 0],    fov: 50, d: [1.5, 0.8, 1.5]},
    {t: 15.0, n: 'Dron',           p: [6, 13, -9],      m: [0, 1.5, 4],    fov: 42, d: [-3, -2, 1]},
    {t: 17.5, n: 'Final de frente',p: [0.6, 3.0, 15],   m: [0, 2.9, 0],    fov: 36, d: [0, 0.3, -3.5]}
  ];
  const tomaDe = t => { let k = 0; TOMAS.forEach((c, i) => { if (t >= c.t) k = i; }); return k; };

  // ---------- Texturas dibujadas en canvas ----------
  const lienzo = (w, h, dibuja) => { const c = document.createElement('canvas'); c.width = w; c.height = h; dibuja(c.getContext('2d'), w, h); return new THREE.CanvasTexture(c); };
  const texBrillo = () => lienzo(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const texVentanas = semilla => lienzo(128, 256, g => {
    g.fillStyle = '#0d1020'; g.fillRect(0, 0, 128, 256);
    for (let y = 6; y < 250; y += 16) for (let x = 6; x < 122; x += 15) {
      const a = azar(semilla * 91 + x * 3 + y * 7);
      g.fillStyle = a > 0.62 ? (a > 0.9 ? '#7fd8ff' : a > 0.8 ? '#ffd58a' : '#c9a15c') : '#171b2e';
      g.fillRect(x, y, 9, 10);
    }
  });
  const texLetrero = (texto, color) => lienzo(512, 160, g => {
    g.fillStyle = 'rgba(8,8,16,0.9)'; g.fillRect(0, 0, 512, 160);
    g.strokeStyle = color; g.lineWidth = 8; g.shadowColor = color; g.shadowBlur = 28; g.strokeRect(14, 14, 484, 132);
    g.fillStyle = '#ffffff'; g.font = '900 76px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(texto, 256, 84, 450); g.fillText(texto, 256, 84, 450);
  });

  let ST = null;

  // ---------- Ayudas para construir ----------
  const mat = (color, metal = 0.3, rug = 0.5, extra = {}) => new THREE.MeshStandardMaterial({color, metalness: metal, roughness: rug, ...extra});
  const neon = color => new THREE.MeshBasicMaterial({color});
  const malla = (g, m, x = 0, y = 0, z = 0, padre) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; if (padre) padre.add(o); return o; };
  const caja = (w, h, d, m, x, y, z, padre) => malla(new THREE.BoxGeometry(w, h, d), m, x, y, z, padre);
  const brillo = (color, tam, x, y, z, padre, op = 1) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({map: ST.brillo, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending}));
    s.scale.set(tam, tam, 1); s.position.set(x, y, z); padre.add(s); return s;
  };
  // tubo recto entre dos puntos
  const tubo = (a, b, radio, m, padre) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
    const o = malla(new THREE.CylinderGeometry(radio, radio, d.length(), 12), m, 0, 0, 0, padre);
    o.position.copy(A).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return o;
  };

  // ---------- La moto ----------
  function rueda(padre, z, goma, cromo, luzAro) {
    const g = new THREE.Group(); g.position.set(0, 0.75, z); padre.add(g);
    malla(new THREE.TorusGeometry(0.56, 0.19, 18, 44), goma, 0, 0, 0, g).rotation.y = PI / 2;
    [-0.17, 0.17].forEach(x => { malla(new THREE.TorusGeometry(0.47, 0.022, 8, 44), neon(luzAro), x, 0, 0, g).rotation.y = PI / 2; });
    for (let i = 0; i < 6; i++) caja(0.07, 0.9, 0.07, cromo, 0, 0, 0, g).rotation.x = i * PI / 6;
    malla(new THREE.CylinderGeometry(0.14, 0.14, 0.42, 16), cromo, 0, 0, 0, g).rotation.z = PI / 2;
    return g;
  }
  function construirMoto(padre) {
    const rojo = mat(0xc8101c, 0.5, 0.3, {emissive: 0x3a0308}), negro = mat(0x101015, 0.5, 0.4), cromo = mat(0xbfc4cc, 0.95, 0.2), goma = mat(0x08080a, 0.1, 0.85);
    const moto = new THREE.Group(), lado = new THREE.Group(), giro = new THREE.Group(), cuerpo = new THREE.Group();
    padre.add(moto); moto.add(lado); lado.add(giro); giro.add(cuerpo);
    giro.position.z = -1.55; cuerpo.position.z = 1.55;                     // el caballito gira sobre la rueda trasera
    const ruedas = [rueda(cuerpo, -1.55, goma, cromo, 0xe0141f), rueda(cuerpo, 1.75, goma, cromo, 0xe0141f)];
    // chasis, motor y carenado
    caja(0.55, 0.55, 1.5, negro, 0, 1.05, 0, cuerpo);
    for (let i = 0; i < 5; i++) caja(0.66, 0.05, 0.8, cromo, 0, 0.85 + i * 0.1, 0.1, cuerpo);
    caja(0.5, 0.45, 1.0, rojo, 0, 1.62, 0.55, cuerpo).rotation.x = -0.16;              // tanque
    caja(0.54, 0.16, 1.15, negro, 0, 1.56, -0.55, cuerpo);                             // asiento
    caja(0.5, 0.34, 0.8, rojo, 0, 1.68, -1.45, cuerpo).rotation.x = 0.28;              // colín
    caja(0.72, 0.7, 0.55, rojo, 0, 1.7, 1.45, cuerpo).rotation.x = -0.3;               // frontal
    caja(0.62, 0.42, 0.04, mat(0x6fb8ff, 0.2, 0.05, {transparent: true, opacity: 0.45}), 0, 2.2, 1.5, cuerpo).rotation.x = -0.55;   // parabrisas
    [-1, 1].forEach(s => {
      caja(0.06, 0.4, 1.3, rojo, s * 0.33, 1.2, 0.75, cuerpo).rotation.x = 0.2;       // laterales
      caja(0.02, 0.05, 1.1, neon(0xffffff), s * 0.37, 1.27, 0.75, cuerpo).rotation.x = 0.2;
      tubo([s * 0.24, 0.75, 1.75], [s * 0.24, 1.95, 1.35], 0.07, cromo, cuerpo);      // horquilla
      tubo([s * 0.24, 0.75, -1.55], [s * 0.24, 1.15, -0.4], 0.08, negro, cuerpo);     // basculante
      tubo([s * 0.2, 2.02, 1.35], [s * 0.95, 2.12, 1.15], 0.05, negro, cuerpo);       // manubrio
      tubo([s * 0.72, 2.095, 1.19], [s * 1.02, 2.125, 1.13], 0.09, goma, cuerpo);     // puños
      tubo([s * 0.95, 2.12, 1.15], [s * 1.1, 2.42, 1.2], 0.025, cromo, cuerpo);
      caja(0.26, 0.14, 0.04, cromo, s * 1.1, 2.46, 1.2, cuerpo);                      // espejos
      tubo([s * 0.3, 0.85, 0.35], [s * 0.62, 0.85, 0.35], 0.05, cromo, cuerpo);       // estribos
    });
    tubo([0.42, 0.8, 0.3], [0.45, 0.95, -1.95], 0.12, cromo, cuerpo);                  // escape
    malla(new THREE.CylinderGeometry(0.17, 0.14, 0.5, 16), negro, 0.45, 0.97, -2.0, cuerpo).rotation.x = PI / 2;
    // faro, luz trasera y placa
    caja(0.42, 0.2, 0.06, neon(0xfff6d0), 0, 1.75, 1.75, cuerpo);
    brillo(0xfff0c0, 1.7, 0, 1.75, 1.85, cuerpo, 0.8);
    caja(0.36, 0.12, 0.05, neon(0xff1620), 0, 1.75, -1.87, cuerpo);
    const piloto = brillo(0xff1620, 1.3, 0, 1.75, -1.92, cuerpo, 0.8);
    const placa = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.22), new THREE.MeshBasicMaterial({map: texLetrero('KD-01', '#d6202f')}));
    placa.position.set(0, 1.43, -1.9); placa.rotation.y = PI; cuerpo.add(placa);
    const haz = new THREE.Mesh(new THREE.ConeGeometry(1.5, 8, 28, 1, true), new THREE.MeshBasicMaterial({color: 0xfff2c4, transparent: true, opacity: 0.05, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide}));
    haz.rotation.x = -PI / 2; haz.position.set(0, 1.5, 5.8); cuerpo.add(haz);
    // llama del turbo
    const llama = new THREE.Group(); llama.position.set(0.45, 0.97, -2.25); cuerpo.add(llama);
    [[0.2, 1.5, 0xff5a10], [0.12, 1.0, 0xffd23a], [0.06, 0.6, 0xffffff]].forEach(([r, l, c]) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, l, 16), new THREE.MeshBasicMaterial({color: c, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending}));
      m.rotation.x = -PI / 2; m.position.z = -l / 2; llama.add(m);
    });
    brillo(0xff7a20, 1.8, 0, 0, -0.3, llama, 0.9);
    return {moto, lado, giro, cuerpo, ruedas, llama, piloto};
  }

  // ---------- La ciudad ----------
  // Todo lo que se mueve se guarda en ST.moviles como {o, z0, v}: z0 = posición inicial, v = velocidad propia
  function movil(o, z0, v = 0) { ST.moviles.push({o, z0, v}); return o; }
  function construirCiudad(padre) {
    const suelo = caja(60, 0.1, LARGO + 40, mat(0x12151f, 0.25, 0.72), 0, -0.07, 20, padre); suelo.castShadow = false; suelo.receiveShadow = true;
    [-1, 1].forEach(s => {
      caja(4, 0.3, LARGO + 40, mat(0x262a36, 0.1, 0.85), s * 10, 0.15, 20, padre);       // acera
      caja(0.1, 0.02, LARGO + 40, neon(0xf2b21b), s * 7.4, 0.01, 20, padre);             // línea del borde
    });
    for (let i = 0; i < 30; i++) [-3.5, 3.5].forEach(x => movil(caja(0.16, 0.02, 2.6, neon(0xdfe6ff), x, 0.01, 0, padre), i * LARGO / 30));
    // reflejos de luces sobre el asfalto mojado
    const colores = [0xff2d6a, 0x25c8ff, 0xffb020, 0x9b5cff];
    for (let i = 0; i < 44; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3 + azar(i) * 0.5, 2 + azar(i + 9) * 4), new THREE.MeshBasicMaterial({color: colores[i % 4], transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending}));
      m.rotation.x = -PI / 2; m.position.set((azar(i + 3) - 0.5) * 14, 0.02, 0); padre.add(m); movil(m, azar(i + 5) * LARGO);
    }
    // edificios a los dos lados
    const fachadas = [1, 2, 3, 4, 5].map(texVentanas);
    for (let i = 0; i < 52; i++) {
      const s = i % 2 ? 1 : -1, alto = 7 + azar(i) * 22, ancho = 4 + azar(i + 1) * 4, g = new THREE.Group();
      const tex = fachadas[i % 5];
      const edificio = caja(ancho, alto, 5.4, new THREE.MeshBasicMaterial({map: tex, color: 0xc8ccdd}), 0, alto / 2, 0, g); edificio.castShadow = false;
      caja(ancho + 0.3, 0.3, 5.7, mat(0x1a1e2c, 0.4, 0.6), 0, alto + 0.15, 0, g);
      caja(0.1, alto, 0.1, neon(colores[(i * 3) % 4]), -s * ancho / 2, alto / 2, 2.75, g);
      if (i % 9 === 0) { tubo([0, alto, 0], [0, alto + 3, 0], 0.08, mat(0x888888), g); brillo(0xff2020, 1.4, 0, alto + 3, 0, g); }
      g.position.x = s * (13.5 + ancho / 2 + azar(i + 2) * 3); padre.add(g); movil(g, Math.floor(i / 2) * LARGO / 26 + azar(i + 4));
    }
    // letreros de neón
    const textos = [['KROM', '#ff2d6a'], ['DIGITAL', '#25c8ff'], ['24 HRS', '#ffb020'], ['TACOS', '#4cff8a'], ['KD STUDIO', '#d6202f'], ['CINE', '#9b5cff']];
    for (let i = 0; i < 14; i++) {
      const s = i % 2 ? 1 : -1, [txt, col] = textos[i % textos.length];
      const l = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.375), new THREE.MeshBasicMaterial({map: texLetrero(txt, col), side: THREE.DoubleSide}));
      l.position.set(s * 12.4, 4.2 + azar(i + 7) * 4, 0); l.rotation.y = -s * PI / 2.6; padre.add(l); movil(l, i * LARGO / 14 + 3);
    }
    // faroles
    for (let i = 0; i < 16; i++) {
      const s = i % 2 ? 1 : -1, g = new THREE.Group(), poste = mat(0x3a3f4c, 0.8, 0.35);
      tubo([0, 0, 0], [0, 6.4, 0], 0.09, poste, g); tubo([0, 6.4, 0], [-s * 1.3, 6.6, 0], 0.07, poste, g);
      caja(0.5, 0.14, 0.3, neon(0xffe2a0), -s * 1.35, 6.52, 0, g);
      brillo(0xffc060, 2.6, -s * 1.35, 6.45, 0, g, 0.75);
      g.position.x = s * 8.6; padre.add(g); movil(g, i * LARGO / 16);
    }
    // tráfico en los carriles de fuera
    const pinturas = [0x1d6fe0, 0xf2b21b, 0xd9dde6, 0x14a06a, 0x7b2fd0];
    for (let i = 0; i < 8; i++) {
      const s = i % 2 ? 1 : -1, g = new THREE.Group(), p = mat(pinturas[i % 5], 0.6, 0.3);
      caja(2, 0.75, 4, p, 0, 0.8, 0, g); caja(1.75, 0.65, 2, mat(0x0c1522, 0.7, 0.15), 0, 1.5, -0.3, g);
      [-1, 1].forEach(a => [-1.3, 1.3].forEach(z => { malla(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 18), mat(0x08080a, 0.1, 0.8), a * 0.95, 0.42, z, g).rotation.z = PI / 2; }));
      [-0.6, 0.6].forEach(x => { caja(0.4, 0.16, 0.06, neon(s > 0 ? 0xff1a22 : 0xfff4c8), x, 0.92, -2.02 * s, g); brillo(s > 0 ? 0xff1a22 : 0xfff0b0, 1.1, x, 0.92, -2.1 * s, g, 0.7); });
      g.position.x = s * 5.4; padre.add(g); movil(g, i * LARGO / 8 + 11, s > 0 ? 12 : -14);   // derecha: mismo sentido · izquierda: sentido contrario
    }
    // cielo: luna y estrellas
    brillo(0xbcd0ff, 14, -30, 40, 90, padre, 0.5).material.fog = false;
    const luna = new THREE.Mesh(new THREE.SphereGeometry(2.6, 24, 24), new THREE.MeshBasicMaterial({color: 0xeef2ff, fog: false})); luna.position.set(-30, 40, 90); padre.add(luna);
    const pts = []; for (let i = 0; i < 500; i++) { const a = azar(i) * TAU, h = 18 + azar(i + 1) * 90; pts.push(Math.cos(a) * 130, h, Math.sin(a) * 130); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    padre.add(new THREE.Points(geo, new THREE.PointsMaterial({color: 0xffffff, size: 0.55, fog: false})));
  }

  // ---------- Partículas: humo, chispas, lluvia y líneas de velocidad ----------
  function lineas(n, color, op, padre) {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending}));
    l.frustumCulled = false; padre.add(l); return l;
  }
  const segmento = (l, i, a, b) => { const p = l.geometry.attributes.position; p.setXYZ(i * 2, a[0], a[1], a[2]); p.setXYZ(i * 2 + 1, b[0], b[1], b[2]); p.needsUpdate = true; };

  function efectos(t, S) {
    const d = distancia(t), tb = turbo(t), M = ST.m, escape = M.cuerpo.localToWorld(new THREE.Vector3(0.45, 0.97, -2.25));
    ST.humo.forEach((s, i) => {                                   // cada bocanada vive 1 ciclo y se aleja hacia atrás
      const e = mod(t * 1.7 + i / ST.humo.length, 1);
      s.position.set(escape.x + Math.sin(i * 7 + t * 3) * 0.35 * e, escape.y + e * 0.9, escape.z - e * (4 + 4 * tb));
      const tam = 0.3 + e * 1.8; s.scale.set(tam, tam, 1); s.material.opacity = 0.16 * (1 - e);
    });
    for (let i = 0; i < 70; i++) {                                // chispas bajo la rueda trasera durante el turbo
      const e = mod(t * 3.2 + azar(i), 1), x = carril(t) + (azar(i + 1) - 0.5) * 2.4 * e, y = Math.abs(Math.sin(e * PI * 1.6)) * azar(i + 2) * 1.3 + 0.05, z = -1.55 - e * 5;
      segmento(ST.chispas, i, [x, y, z], [x, y - 0.08, z - 0.35]);
    }
    ST.chispas.material.opacity = tb;
    ST.lluvia.visible = S.on('lluvia');
    for (let i = 0; i < 500; i++) {
      const x = (azar(i) - 0.5) * 30, y = mod(azar(i + 1) * 16 - t * 19, 16), z = mod(azar(i + 2) * 40 - d * 0.5, 40) - 20;
      segmento(ST.lluvia, i, [x, y, z], [x, y + 0.45, z + 0.22]);
    }
    ST.viento.visible = S.on('lineas');
    for (let i = 0; i < 80; i++) {
      const s = i % 2 ? 1 : -1, x = s * (2.4 + azar(i) * 6), y = 0.4 + azar(i + 1) * 7, z = mod(azar(i + 2) * 60 - d * 1.7, 60) - 30, l = 1 + tb * 5;
      segmento(ST.viento, i, [x, y, z], [x, y, z + l]);
    }
    ST.viento.material.opacity = 0.12 + tb * 0.5;
  }

  // ---------- Poner la moto en su sitio en el instante t ----------
  function ponerMoto(t) {
    const M = ST.m;
    M.moto.position.set(carril(t), Math.sin(t * 31) * 0.012, 0);        // vibración del motor
    M.lado.rotation.z = inclinacion(t);
    M.giro.rotation.x = -caballito(t);
    M.ruedas.forEach(r => { r.rotation.x = distancia(t) / 0.75; });
    M.moto.updateMatrixWorld(true);
  }

  // ---------- Pose del motociclista ----------
  function posePiernasYCabeza(r, t, w) {
    r.to(r.legs.L.hip, 'x', -1.25, w); r.to(r.legs.R.hip, 'x', -1.25, w);
    r.to(r.legs.L.hip, 'z', -0.1, w);  r.to(r.legs.R.hip, 'z', 0.1, w);
    r.to(r.legs.L.knee, 'x', 1.35, w); r.to(r.legs.R.knee, 'x', 1.35, w);
    const saluda = suave(17.8, 18.4, t) * (1 - suave(19.6, 20, t));
    const mira = suave(3.9, 4.6, t) * (1 - suave(6.5, 7.0, t));              // en la toma de lado voltea a la cámara
    r.to(r.head, 'x', -0.14 - turbo(t) * 0.05, w);
    r.to(r.head, 'y', Math.sin(t * 0.9) * 0.25 * (1 - saluda) * (1 - mira) + mira * 1.05, w);
    r.to(r.head, 'z', -inclinacion(t) * 0.5 + saluda * 0.18, w);
    r.to(r.tie, 'x', -0.45 - Math.sin(t * 17) * 0.2, w);               // la corbata aletea con el viento
    r.to(r.tie, 'z', Math.sin(t * 11) * 0.45, w);
  }

  KD.gestures.conducirMoto = (r, lt, w) => {
    if (!r.legs) return;
    if (!ST || ST.S.current !== KD.scenes.moto) {                       // en otras escenas: solo la pose
      r.bob = -0.6 * w; r.to(r.root, 'x', 0.25, w); posePiernasYCabeza(r, lt, w);
      [r.armL, r.armR].forEach(a => { r.to(a.sh, 'x', -1.15, w); r.to(a.el, 'x', -0.5, w); });
      return;
    }
    ponerMoto(lt);
    const C = ST.m.cuerpo, qMoto = C.getWorldQuaternion(new THREE.Quaternion());
    const asiento = C.localToWorld(new THREE.Vector3(0, 0.45, -0.67));
    const q = qMoto.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.25));   // inclinado sobre el tanque
    const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
    Object.assign(r.base, {x: asiento.x, y: asiento.y, z: asiento.z, yaw: 0, scale: 1});
    r.bob = 0; r.body.y = 0;
    r.to(r.root, 'x', e.x, 1); r.to(r.root, 'y', e.y, 1); r.to(r.root, 'z', e.z, 1);
    posePiernasYCabeza(r, lt, 1);
    // las manos agarran los puños (se pasa el punto al marco del cuerpo inclinado)
    const inv = q.clone().invert(), saluda = suave(17.8, 18.4, lt) * (1 - suave(19.6, 20, lt));
    [[r.armL, -0.93], [r.armR, 0.93]].forEach(([brazo, x]) => {
      const p = C.localToWorld(new THREE.Vector3(x, 2.12, 1.15)).sub(asiento).applyQuaternion(inv).add(asiento);
      r.alcanzar(brazo, p.x, p.y, p.z, 1);
    });
    if (saluda > 0) { r.to(r.armR.sh, 'x', -0.2, saluda); r.to(r.armR.sh, 'z', 2.35, saluda); r.to(r.armR.el, 'x', -0.7 + Math.sin(lt * 11) * 0.35, saluda); }
    r.snap();
  };

  // ---------- La escena ----------
  KD.scenes.moto = {
    title: 'Moto en la ciudad',
    duration: DUR,
    background: 0x0b0d22,
    fog: [34, 120],
    ownBackground: true,
    hideFloor: true,
    pop: false,
    sway: 0,
    fields: [{id: 'titulo', label: 'Título', value: 'KROM RIDE', tone: 'plano'}],
    toggles: [{id: 'lluvia', label: 'Lluvia', value: true}, {id: 'lineas', label: 'Líneas de velocidad', value: true}],
    selects: [{id: 'camara', label: 'Cámara', value: 'auto', options: [['auto', 'Cortes automáticos'], ...TOMAS.map((c, i) => [String(i), c.n])]}],
    timeline: [{at: 0, gesture: 'conducirMoto', dur: 100000}],

    setup(S) {
      ST = {S, moviles: [], brillo: texBrillo(), toma: -1, turboOn: false};
      if (!S.rig.legs) S.onError && S.onError('Falta el character.js nuevo (piernas articuladas).');
      S.camera.near = 0.3; S.camera.far = 320; S.camera.updateProjectionMatrix();
      const L = S.lights; L.amb.color.set(0x8c9cff); L.amb.intensity = 0.55; L.key.color.set(0xcfd8ff); L.key.intensity = 0.85; L.key.position.set(5, 12, 7); L.back.intensity = 0; L.rim.intensity = 0;
      const sm = L.key.shadow.camera; Object.assign(sm, {left: -8, right: 8, top: 8, bottom: -8, near: 0.5, far: 40}); sm.updateProjectionMatrix();
      const mundo = new THREE.Group(); S.props.add(mundo);
      construirCiudad(mundo);
      ST.m = construirMoto(mundo);
      ST.rosa = new THREE.PointLight(0xff2d6a, 1.5, 18); ST.cian = new THREE.PointLight(0x25c8ff, 1.5, 18); ST.fuego = new THREE.PointLight(0xff7a20, 0, 14);
      ST.relleno = new THREE.PointLight(0xfff0e6, 0.9, 16);
      mundo.add(ST.rosa, ST.cian, ST.fuego, ST.relleno);
      ST.humo = []; for (let i = 0; i < 22; i++) { const h = brillo(0x9aa4c8, 1, 0, -5, 0, mundo, 0); h.material.blending = THREE.NormalBlending; ST.humo.push(h); }
      ST.chispas = lineas(70, 0xffb340, 0, mundo); ST.lluvia = lineas(500, 0x8fb4ff, 0.28, mundo); ST.viento = lineas(80, 0xbfe4ff, 0.15, mundo);
      const nuca = KD.textPlane([{t: 'KD', c: '#e0141f'}], 2.4, 190); nuca.rotation.y = PI; nuca.position.z = -0.21; S.rig.attach(S.rig.head, nuca);
      const titulo = String(KD.fields.get(S.sceneName, this.fields[0])).trim().toUpperCase() || 'KROM RIDE';
      ST.titulo = KD.textPlane([{t: titulo, c: '#ffffff'}], 4.4, 150); ST.titulo.material.depthTest = false; ST.titulo.renderOrder = 10; mundo.add(ST.titulo);
    },

    update(t, S) {
      if (!ST) return;
      ponerMoto(t);
      const d = distancia(t), tb = turbo(t), x = carril(t);
      ST.moviles.forEach(o => { o.o.position.z = mod(o.z0 - d + o.v * t + 60, LARGO) - 60; });     // la ciudad pasa de adelante hacia atrás
      ST.m.llama.visible = tb > 0.02; ST.m.llama.scale.set(tb, tb, tb * (1 + Math.sin(t * 60) * 0.25));
      ST.m.piloto.scale.setScalar(1.3 + tb * 1.2);
      ST.rosa.position.set(x - 5, 3, 3 + Math.sin(t * 2.1) * 4); ST.cian.position.set(x + 5, 3.5, -2 + Math.cos(t * 1.7) * 4);
      ST.fuego.position.set(x + 0.5, 1.2, -3); ST.fuego.intensity = tb * 2.5;
      ST.relleno.position.set(x + 2.5, 6, 5);
      efectos(t, S);
      if (tb > 0.5 && !ST.turboOn && KD.audio) KD.audio.sfx('whoosh');
      ST.turboOn = tb > 0.5;
    },

    camera(t, cam, S) {
      if (!ST) return;
      const elegida = S.opt('camara'), auto = !elegida || elegida === 'auto';
      const k = auto ? tomaDe(t) : +elegida, c = TOMAS[k], fin = k + 1 < TOMAS.length ? TOMAS[k + 1].t : DUR;
      const e = suave(0, 1, auto ? (t - c.t) / (fin - c.t) : 0.5 + Math.sin(t * 0.4) * 0.5);
      if (auto && k !== ST.toma && KD.audio && ST.toma >= 0) KD.audio.sfx('whoosh');
      ST.toma = k;
      const x = carril(t), tb = turbo(t), tiembla = 0.012 + tb * 0.07;
      cam.up.set(0, 1, 0);
      cam.fov = c.fov + tb * 6; cam.updateProjectionMatrix();
      cam.position.set(x * 0.8 + c.p[0] + c.d[0] * e + Math.sin(t * 37) * tiembla, c.p[1] + c.d[1] * e + Math.sin(t * 43) * tiembla, c.p[2] + c.d[2] * e);
      cam.lookAt(x * 0.9 + c.m[0], c.m[1], c.m[2]);
      cam.updateMatrixWorld();
      // título: entra al principio y regresa al final, siempre pegado a la cámara
      const vis = t < 3.6 ? suave(0.3, 0.9, t) * (1 - suave(3.0, 3.6, t)) : suave(17.8, 18.5, t);
      ST.titulo.visible = vis > 0.01; ST.titulo.material.opacity = vis;
      const alto = 2 * Math.tan(cam.fov * PI / 360) * 6, ancho = alto * cam.aspect;
      ST.titulo.position.set(0, -alto * 0.37, -6).applyQuaternion(cam.quaternion).add(cam.position);
      ST.titulo.quaternion.copy(cam.quaternion); ST.titulo.scale.setScalar(ancho / 4.4 * 0.95 * (0.85 + 0.15 * KD.easeOutBack(vis)));
    }
  };
})();