// ESCENA + GESTO: "Moto" — KD conduce una moto deportiva de noche por una ciudad llena de detalles.
//
//  · Ciudad infinita MUY detallada: edificios con tiendas, toldos, balcones, aires acondicionados, tanques y anuncios en las azoteas;
//    semáforos, pasos de cebra, flechas, árboles con luces, paradas de bus, peatones con paraguas, cables con focos,
//    puente peatonal, pórtico con letrero, vapor del subsuelo, charcos, skyline lejano y tráfico variado (sedán, taxi, van, bus).
//  · Moto deportiva detallada: guardabarros, pinzas y mangueras de freno, cadena y piñones, amortiguador con resorte, bandas del neumático,
//    alerones, rodilleras, palancas, espejos, calcomanías, faro real (SpotLight), intermitentes, estela de luz y luz de neón en el piso.
//  · Efectos: lluvia, relámpagos, líneas de velocidad, TURBO (llama, chispas, caballito) y cámara con temblor.
//  · Todo se calcula a partir del tiempo, así que la animación es continua y se graba igual cada vez.
//  · Gesto "conducirMoto" (pestaña Gestos): en otras escenas solo muestra la pose de motociclista.
//
//  · Escala real: 1 unidad = 1 m. La moto y KD se reducen con la constante E para caber entre autos y edificios.
//  · El interruptor "Más detalles" apaga los extras de la ciudad si el equipo va lento.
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
  const relampago = t => [3.2, 8.7, 14.3, 18.9].reduce((m, t0) => Math.max(m, Math.exp(-Math.pow((t - t0) / 0.07, 2)) + 0.6 * Math.exp(-Math.pow((t - t0 - 0.2) / 0.06, 2))), 0);
  // distancia recorrida: velocidad base 26 u/s y 22 extra durante el turbo (integrada para que no dé saltos)
  const TABLA = [0];
  for (let i = 1; i <= 2400; i++) TABLA[i] = TABLA[i - 1] + (26 + 22 * turbo(i / 60)) / 60;
  const distancia = t => { const x = Math.max(0, t) * 60, i = Math.floor(x); return i >= 2400 ? TABLA[2400] + (x - 2400) * 26 / 60 : lerp(TABLA[i], TABLA[i + 1], x - i); };

  // ---------- Cámaras ----------
  // t: segundo del corte · p: posición respecto a la moto · m: a dónde mira · fov · d: desplazamiento lento durante el plano
  const TOMAS = [
    {t: 0.0,  n: 'Entrada',        p: [7.5, 2.2, 13],   m: [0, 2.6, 0],    fov: 40, d: [-1.6, 0.3, -1.5]},
    {t: 2.0,  n: 'Frente bajo',    p: [-3.2, 0.8, 9],  m: [0, 2.6, 0],    fov: 42, d: [2.2, 0.5, -1]},
    {t: 4.0,  n: 'Lado',           p: [13.5, 3.0, 2.0], m: [0, 2.6, 0],    fov: 40, d: [0, 0.2, -4]},
    {t: 7.0,  n: 'Rueda',          p: [4.4, 0.9, 7.4],  m: [0, 2.4, 0.4],  fov: 48, d: [0.8, 0.4, 0]},
    {t: 9.0,  n: 'Persecución',    p: [-2.0, 6.0, -12], m: [0, 2.8, 4],    fov: 44, d: [3.5, -0.8, 1]},
    {t: 12.0, n: 'Turbo',          p: [-9.5, 2.0, 7.5], m: [0, 2.8, 0],    fov: 50, d: [1.5, 0.8, 1.5]},
    {t: 15.0, n: 'Dron',           p: [6, 13, -9],      m: [0, 1.5, 4],    fov: 42, d: [-3, -2, 1]},
    {t: 17.5, n: 'Final de frente',p: [0.6, 3.0, 15],   m: [0, 2.9, 0],    fov: 36, d: [0, 0.3, -3.5]}
  ];
  // ---------- Vibración y baches ----------
  const BACHES = [4.5, 10.4, 16.3];
  const bache = t => BACHES.reduce((m, t0) => Math.max(m, Math.exp(-Math.pow((t - t0) / 0.16, 2)) * Math.cos((t - t0) * 26)), 0);       // golpe que rebota
  // intensidad del temblor del motor: ralentí 1, a tope con el turbo (los gestos "motoVibrar" y "motoBache" la aumentan un instante)
  const vibracion = t => 1 + turbo(t) * 3 + (KD.motoVibra || 0) * 3;
  const tomaDe = t => { let k = 0; TOMAS.forEach((c, i) => { if (t >= c.t) k = i; }); return k; };

  // ---------- Texturas dibujadas en canvas ----------
  const lienzo = (w, h, dibuja) => { const c = document.createElement('canvas'); c.width = w; c.height = h; dibuja(c.getContext('2d'), w, h); return new THREE.CanvasTexture(c); };
  const texBrillo = () => lienzo(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const texVentanas = semilla => {                                      // 8 columnas x 16 pisos: una celda = 1.5 m x 1.7 m
    const t = lienzo(128, 256, g => {
      g.fillStyle = '#0d1020'; g.fillRect(0, 0, 128, 256);
      for (let y = 0; y < 256; y += 16) for (let x = 0; x < 128; x += 16) {
        const a = azar(semilla * 91 + x * 3 + y * 7);
        g.fillStyle = a > 0.55 ? (a > 0.9 ? '#7fd8ff' : a > 0.76 ? '#ffd58a' : '#c9a15c') : '#171b2e';
        g.fillRect(x + 3, y + 4, 10, 9);
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  };
  const texLetrero = (texto, color) => lienzo(512, 160, g => {
    g.fillStyle = 'rgba(8,8,16,0.9)'; g.fillRect(0, 0, 512, 160);
    g.strokeStyle = color; g.lineWidth = 8; g.shadowColor = color; g.shadowBlur = 28; g.strokeRect(14, 14, 484, 132);
    g.fillStyle = '#ffffff'; g.font = '900 76px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(texto, 256, 84, 450); g.fillText(texto, 256, 84, 450);
  });
  const texDecal = (texto, color, fondo) => lienzo(256, 64, g => {       // calcomanía con fondo transparente
    if (fondo) { g.fillStyle = fondo; g.fillRect(0, 0, 256, 64); }
    g.fillStyle = color; g.font = 'italic 900 46px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(texto, 128, 34, 240);
  });
  const texRoundel = () => lienzo(128, 128, g => {
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(64, 64, 60, 0, TAU); g.fill();
    g.fillStyle = '#101015'; g.font = '900 70px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('07', 64, 70, 90);
  });
  const texEstela = () => lienzo(256, 8, g => { const r = g.createLinearGradient(0, 0, 256, 0); r.addColorStop(0, 'rgba(255,60,70,0.95)'); r.addColorStop(0.35, 'rgba(255,30,40,0.35)'); r.addColorStop(1, 'rgba(255,20,30,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 8); });
  const texTienda = semilla => lienzo(512, 128, g => {                  // escaparate con vidrios iluminados y puerta
    g.fillStyle = '#11131f'; g.fillRect(0, 0, 512, 128);
    const col = ['#ffd58a', '#7fd8ff', '#ff9ad0', '#9dffb4'][semilla % 4];
    g.fillStyle = col; g.fillRect(0, 0, 512, 22);                         // rótulo
    g.fillStyle = '#10121c'; g.font = '900 17px Arial'; g.textAlign = 'center'; g.fillText(['FARMACIA', 'CAFÉ', 'ROPA', 'RAMEN'][semilla % 4], 256, 17);
    for (let i = 0; i < 4; i++) {
      const x = 14 + i * 124, caliente = azar(semilla * 7 + i) > 0.4;
      const r = g.createLinearGradient(0, 30, 0, 124); r.addColorStop(0, caliente ? '#ffe9b8' : '#bfe8ff'); r.addColorStop(1, caliente ? '#c98a3a' : '#4a78a8');
      g.fillStyle = r; g.fillRect(x, 32, 108, 90);
      g.fillStyle = 'rgba(10,10,20,0.55)'; g.fillRect(x + 20 + azar(i + semilla) * 20, 70, 14, 52); g.fillRect(x + 60, 84, 26, 38);   // siluetas
    }
    g.fillStyle = '#0a0c14'; g.fillRect(120, 30, 8, 98); g.fillRect(244, 30, 8, 98); g.fillRect(368, 30, 8, 98);
  });
  const texToldo = (c1, c2) => lienzo(128, 32, g => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? c1 : c2; g.fillRect(i * 16, 0, 16, 32); } });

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
    const o = malla(new THREE.CylinderGeometry(radio, radio, d.length(), 10), m, 0, 0, 0, padre);
    o.position.copy(A).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return o;
  };
  // plano vertical que mira hacia la calle (s = lado donde está el edificio: 1 derecha, -1 izquierda)
  const cartel = (map, w, h, x, y, z, s, padre, dobleCara) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map, transparent: true, side: dobleCara ? THREE.DoubleSide : THREE.FrontSide}));
    o.position.set(x, y, z); o.rotation.y = -s * PI / 2; padre.add(o); return o;
  };

  // ---------- La moto (deportiva, con muchos detalles) ----------
  // La moto y el piloto se construyen en "unidades de KD" (KD mide ≈ 5) y se reducen con E para que la ciudad (1 unidad = 1 m) se vea a escala.
  const E = 0.46;
  const ZT = -1.6, ZD = 1.9;                                            // ejes de la rueda trasera y la delantera
  // silueta lateral extruida: pts = [[z, y], …] (z = hacia el frente) y ancho = grosor en x
  function perfil(pts, ancho, m, padre, bisel = 0.05) {
    const sh = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? sh.lineTo(z, y) : sh.moveTo(z, y)));
    const o = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, {depth: ancho - bisel * 2, bevelEnabled: true, bevelSize: bisel, bevelThickness: bisel, bevelSegments: 1, curveSegments: 2}), m);
    o.rotation.y = -PI / 2; o.position.x = ancho / 2 - bisel; o.castShadow = true; padre.add(o); return o;
  }
  // guardabarros: un arco de toro aplastado alrededor de la rueda (desfase > 0 lo inclina hacia el frente)
  function guardabarros(padre, z, yc, R, ancho, arco, m, desfase) {
    const g = new THREE.Group(); g.position.set(0, yc, z); g.rotation.y = PI / 2; padre.add(g);
    const o = new THREE.Mesh(new THREE.TorusGeometry(R, 0.05, 6, 26, arco), m); o.scale.z = ancho / 0.1; o.rotation.z = PI / 2 - arco / 2 + desfase; o.castShadow = true; g.add(o);
  }
  function rueda(padre, z, yc, radio, grosor, goma, cromo, luzAro, disco) {
    const g = new THREE.Group(); g.position.set(0, yc, z); padre.add(g);
    malla(new THREE.TorusGeometry(radio, grosor, 16, 44), goma, 0, 0, 0, g).rotation.y = PI / 2;
    [-1, 1].forEach(s => malla(new THREE.TorusGeometry(radio - 0.1, 0.022, 8, 44), neon(luzAro), s * (grosor - 0.03), 0, 0, g).rotation.y = PI / 2);
    for (let i = 0; i < 5; i++) caja(0.09, radio * 1.7, 0.1, cromo, 0, 0, 0, g).rotation.x = i * PI / 5;
    malla(new THREE.CylinderGeometry(0.13, 0.13, 0.4, 16), cromo, 0, 0, 0, g).rotation.z = PI / 2;
    if (disco) [-1, 1].forEach(s => malla(new THREE.CylinderGeometry(0.4, 0.4, 0.03, 28), cromo, s * 0.12, 0, 0, g).rotation.z = PI / 2);   // discos de freno
    // bandas de rodadura (instanciadas, giran con la rueda) y marca blanca en el costado
    const n = 40, dado = new THREE.Object3D(), bandas = new THREE.InstancedMesh(new THREE.BoxGeometry(grosor * 1.3, 0.05, 0.075), mat(0x1c1c22, 0.1, 0.9), n);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, R = radio + grosor - 0.012;
      dado.position.set(0, Math.sin(a) * R, Math.cos(a) * R); dado.rotation.set(PI / 2 - a, 0, 0); dado.updateMatrix(); bandas.setMatrixAt(i, dado.matrix);
    }
    g.add(bandas);
    [-1, 1].forEach(s => malla(new THREE.TorusGeometry(radio * 0.8, 0.012, 6, 44), neon(0xe8e8e8), s * (grosor * 0.62), 0, 0, g).rotation.y = PI / 2);
    return g;
  }
  function construirMoto(padre) {
    const rojo = mat(0xd0101c, 0.55, 0.22, {emissive: 0x330207}), negro = mat(0x101015, 0.5, 0.4), cromo = mat(0xbfc4cc, 0.95, 0.2), goma = mat(0x08080a, 0.1, 0.85);
    const alu = mat(0x80858f, 0.9, 0.3), oro = mat(0xd9b24a, 0.9, 0.25), carbono = mat(0x181a20, 0.6, 0.25), blanco = mat(0xf4f4f4, 0.3, 0.3, {emissive: 0x2a2a2a});
    const acero = mat(0x3a3d46, 0.9, 0.35), pinza = mat(0xe8222e, 0.5, 0.3, {emissive: 0x2a0408});
    const moto = new THREE.Group(), lado = new THREE.Group(), giro = new THREE.Group(), cuerpo = new THREE.Group();
    padre.add(moto); moto.add(lado); lado.add(giro); giro.add(cuerpo);
    giro.position.z = ZT; cuerpo.position.z = -ZT;                       // el caballito gira sobre el eje trasero
    moto.scale.setScalar(E);
    // ruedas: la trasera es ancha (neumático de carreras)
    const ruedas = [rueda(cuerpo, ZT, 0.8, 0.54, 0.26, goma, cromo, 0xe0141f, false), rueda(cuerpo, ZD, 0.75, 0.56, 0.19, goma, cromo, 0xe0141f, true)];
    guardabarros(cuerpo, ZD, 0.75, 0.7, 0.34, 1.7, carbono, 0.35);        // guardabarros delantero y cubierta trasera
    guardabarros(cuerpo, ZT, 0.8, 0.66, 0.5, 1.0, carbono, -0.95);
    // motor y bastidor de doble viga
    caja(0.5, 0.5, 1.2, mat(0x2a2d36, 0.8, 0.35), 0, 1.0, 0.25, cuerpo);
    for (let i = 0; i < 4; i++) caja(0.58, 0.035, 0.7, cromo, 0, 0.8 + i * 0.1, 0.3, cuerpo);
    caja(0.36, 0.3, 0.05, negro, 0, 1.38, 2.02, cuerpo);                  // radiador / toma inferior
    for (let i = 0; i < 4; i++) caja(0.34, 0.012, 0.055, cromo, 0, 1.28 + i * 0.07, 2.04, cuerpo);
    malla(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 14), acero, 0, 0.88, -0.2, cuerpo).rotation.z = PI / 2;   // cárter
    // cadena, piñones y amortiguador con resorte (lado derecho)
    malla(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 24), alu, 0.3, 0, 0, ruedas[0]).rotation.z = PI / 2;
    malla(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 14), alu, 0.3, 0.98, -0.4, cuerpo).rotation.z = PI / 2;
    tubo([0.3, 1.1, ZT], [0.3, 1.09, -0.4], 0.02, acero, cuerpo); tubo([0.3, 0.5, ZT], [0.3, 0.87, -0.4], 0.02, acero, cuerpo);
    const A = new THREE.Vector3(0, 1.08, -0.85), B = new THREE.Vector3(0, 1.72, -0.5), dir = B.clone().sub(A).normalize();
    tubo([A.x, A.y, A.z], [B.x, B.y, B.z], 0.04, oro, cuerpo);
    for (let k = 0; k < 8; k++) {
      const p = A.clone().lerp(B, 0.15 + k * 0.09), bobina = malla(new THREE.TorusGeometry(0.085, 0.016, 6, 12), pinza, p.x, p.y, p.z, cuerpo);
      bobina.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    }
    // carenado completo (nariz, parabrisas y tanque), panza negra y colín puntiagudo
    perfil([[2.2, 1.7], [2.14, 1.94], [1.8, 2.12], [1.3, 2.22], [1.0, 2.14], [0.55, 2.18], [0.1, 2.12], [-0.2, 1.94], [-0.45, 1.76], [-0.45, 1.3], [0.5, 1.24], [1.5, 1.46], [2.02, 1.56]], 0.6, rojo, cuerpo);
    perfil([[1.15, 1.3], [1.1, 0.95], [0.5, 0.82], [-0.15, 0.92], [-0.35, 1.25], [0.4, 1.22]], 0.68, negro, cuerpo);
    perfil([[-0.3, 1.7], [-0.9, 1.76], [-1.5, 1.95], [-2.2, 2.12], [-2.32, 2.02], [-2.14, 1.78], [-1.55, 1.7], [-0.6, 1.5], [-0.3, 1.5]], 0.44, rojo, cuerpo);
    caja(0.46, 0.09, 0.9, negro, 0, 1.79, -0.72, cuerpo);                // asiento
    malla(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 16), cromo, 0, 2.22, 0.95, cuerpo);                          // tapón del tanque
    caja(0.5, 0.5, 0.03, mat(0x6fb8ff, 0.2, 0.05, {transparent: true, opacity: 0.45}), 0, 2.46, 1.24, cuerpo).rotation.x = -0.85;   // parabrisas alto
    caja(0.26, 0.012, 0.18, neon(0x35e0ff), 0, 2.4, 1.22, cuerpo).rotation.x = -0.5;                              // tablero digital
    const decal = new THREE.MeshBasicMaterial({map: texDecal('KROM DIGITAL', '#ffffff'), transparent: true, depthWrite: false}), disco = new THREE.MeshBasicMaterial({map: texRoundel(), transparent: true});
    const inter = {1: {mat: new THREE.MeshBasicMaterial({color: 0x3a2208}), brillos: []}, '-1': {mat: new THREE.MeshBasicMaterial({color: 0x3a2208}), brillos: []}};
    [-1, 1].forEach(s => {
      caja(0.02, 0.06, 1.6, blanco, s * 0.325, 1.62, 0.95, cuerpo).rotation.x = 0.07;               // franja blanca de carreras
      caja(0.02, 0.2, 0.55, negro, s * 0.325, 1.75, 1.8, cuerpo);                                   // tomas de aire
      for (let i = 0; i < 3; i++) caja(0.025, 0.012, 0.5, cromo, s * 0.33, 1.7 + i * 0.05, 1.8, cuerpo);
      tubo([s * 0.22, 0.75, ZD], [s * 0.21, 1.4, 1.7], 0.075, oro, cuerpo);                         // barras de la horquilla invertida
      tubo([s * 0.21, 1.4, 1.7], [s * 0.2, 2.02, 1.5], 0.095, alu, cuerpo);
      tubo([s * 0.2, 1.98, 1.5], [s * 0.6, 1.965, 1.22], 0.045, negro, cuerpo);                     // semimanubrio (clip-on) bajo
      tubo([s * 0.6, 1.965, 1.22], [s * 0.9, 1.955, 1.1], 0.085, goma, cuerpo);                     // puños
      tubo([s * 0.6, 1.99, 1.24], [s * 0.93, 2.0, 1.42], 0.016, cromo, cuerpo);                     // palancas de freno y embrague
      caja(0.09, 0.07, 0.09, negro, s * 0.52, 2.03, 1.3, cuerpo);                                   // depósito del líquido
      tubo([s * 0.52, 2.02, 1.3], [s * 0.2, 1.7, 1.72], 0.014, acero, cuerpo);                      // manguera de freno
      tubo([s * 0.2, 1.7, 1.72], [s * 0.17, 1.04, 2.18], 0.014, acero, cuerpo);
      caja(0.07, 0.2, 0.2, pinza, s * 0.2, 1.05, 2.24, cuerpo).rotation.x = -0.5;                   // pinzas delanteras (rojas)
      caja(0.06, 0.12, 0.16, pinza, s * 0.17, 0.72, ZT - 0.55, cuerpo);                             // pinza trasera
      tubo([s * 0.27, 1.9, 1.15], [s * 0.3, 1.15, -0.65], 0.09, alu, cuerpo);                       // viga del bastidor
      tubo([s * 0.3, 1.05, -0.7], [s * 0.32, 0.8, ZT], 0.08, alu, cuerpo);                          // basculante
      tubo([s * 0.4, 1.02, -0.05], [s * 0.78, 1.02, -0.05], 0.045, cromo, cuerpo);                  // estribos retrasados
      caja(0.14, 0.04, 0.3, negro, s * 0.8, 1.0, -0.05, cuerpo);
      tubo([s * 0.38, 2.28, 1.18], [s * 0.5, 2.38, 1.12], 0.025, cromo, cuerpo);
      caja(0.2, 0.11, 0.04, carbono, s * 0.52, 2.4, 1.1, cuerpo);                                   // espejos
      caja(0.17, 0.08, 0.012, mat(0xa0b8d8, 0.95, 0.05), s * 0.52, 2.4, 1.075, cuerpo);
      tubo([s * 0.3, 1.0, 0.3], [s * 0.42, 1.6, -1.85], 0.1, alu, cuerpo);                          // escapes dobles bajo el colín
      malla(new THREE.CylinderGeometry(0.15, 0.12, 0.5, 16), carbono, s * 0.42, 1.6, -2.1, cuerpo).rotation.x = PI / 2;
      malla(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 12), mat(0xff8a2a, 0.9, 0.3, {emissive: 0x401a00}), s * 0.42, 1.6, -2.36, cuerpo).rotation.x = PI / 2;
      caja(0.2, 0.1, 0.05, neon(0xfff6d0), s * 0.17, 1.9, 2.17, cuerpo);                            // faros dobles
      brillo(0xfff0c0, 1.5, s * 0.17, 1.9, 2.3, cuerpo, 0.75);
      // alerones, rodilleras y calcomanías
      const aler = caja(0.42, 0.022, 0.26, carbono, s * 0.48, 1.86, 1.62, cuerpo); aler.rotation.z = -s * 0.22;
      caja(0.04, 0.3, 0.52, carbono, s * 0.33, 1.9, 0.5, cuerpo);
      const d = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.25), decal); d.position.set(s * 0.304, 1.43, 0.7); d.rotation.y = s * PI / 2; cuerpo.add(d);
      const r = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24), disco); r.position.set(s * 0.304, 1.86, 1.4); r.rotation.y = s * PI / 2; cuerpo.add(r);
      // intermitentes (delantero y trasero): parpadean hacia donde cambia de carril
      [[s * 0.31, 1.72, 1.98], [s * 0.26, 1.96, -2.3]].forEach(([x, y, z]) => {
        caja(0.09, 0.06, 0.07, inter[s].mat, x, y, z, cuerpo); inter[s].brillos.push(brillo(0xff9a10, 0.7, x, y, z + Math.sign(z) * 0.05, cuerpo, 0.9));
      });
    });
    caja(0.46, 0.05, 0.04, neon(0xff1620), 0, 2.02, -2.34, cuerpo);                                  // luz trasera en franja
    const piloto = brillo(0xff1620, 1.3, 0, 2.0, -2.42, cuerpo, 0.8);
    const placa = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.22), new THREE.MeshBasicMaterial({map: texLetrero('KD-01', '#d6202f')}));
    placa.position.set(0, 1.66, -2.32); placa.rotation.y = PI; cuerpo.add(placa);
    // faro real: ilumina el asfalto de adelante + cono visible
    const faro = new THREE.SpotLight(0xfff2d0, 1.5, 36, 0.5, 0.65, 1); faro.position.set(0, 1.9, 2.25); faro.target.position.set(0, 0.2, 16); cuerpo.add(faro, faro.target);
    const haz = new THREE.Mesh(new THREE.ConeGeometry(2.6, 22, 28, 1, true), new THREE.MeshBasicMaterial({color: 0xfff2c4, transparent: true, opacity: 0.05, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide}));
    haz.rotation.x = -PI / 2; haz.position.set(0, 1.9, 13.2); cuerpo.add(haz);
    // estela de luz roja: dos planos cruzados (vertical y horizontal) que se alargan con el turbo
    const estela = new THREE.Group(); estela.position.set(0, 2.0, -2.45); estela.rotation.y = PI / 2; cuerpo.add(estela);
    const matE = new THREE.MeshBasicMaterial({map: texEstela(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, opacity: 0.8});
    [0, PI / 2].forEach(rx => { const gE = new THREE.PlaneGeometry(9, 0.2); gE.translate(4.5, 0, 0); const pE = new THREE.Mesh(gE, matE); pE.rotation.x = rx; estela.add(pE); });
    // neón bajo la moto
    const bajo = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 6.4), new THREE.MeshBasicMaterial({map: ST.brillo, color: 0x20c8ff, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending}));
    bajo.rotation.x = -PI / 2; bajo.position.set(0, 0.04, 0.15); lado.add(bajo);
    // llamas del turbo (una por escape)
    const llama = [-1, 1].map(s => {
      const f = new THREE.Group(); f.position.set(s * 0.42, 1.6, -2.38); cuerpo.add(f);
      [[0.16, 1.5, 0xff5a10], [0.1, 1.0, 0xffd23a], [0.05, 0.6, 0xffffff]].forEach(([rr, l, c]) => {
        const m = new THREE.Mesh(new THREE.ConeGeometry(rr, l, 16), new THREE.MeshBasicMaterial({color: c, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending}));
        m.rotation.x = -PI / 2; m.position.z = -l / 2; f.add(m);
      });
      brillo(0xff7a20, 1.4, 0, 0, -0.3, f, 0.9); return f;
    });
    return {moto, lado, giro, cuerpo, ruedas, llama, piloto, estela, inter};
  }

  // ---------- Vehículos del tráfico (el frente siempre es +z; los que vienen de frente se giran 180°) ----------
  function ruedaAuto(g, x, z, r) {
    malla(new THREE.CylinderGeometry(r, r, 0.3, 18), mat(0x08080a, 0.1, 0.8), x, r, z, g).rotation.z = PI / 2;
    malla(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.32, 10), mat(0xaab0bb, 0.9, 0.3), x, r, z, g).rotation.z = PI / 2;
  }
  function vehiculo(tipo, color, deFrente) {
    const v = new THREE.Group(), g = new THREE.Group(); v.add(g);
    const p = mat(color, 0.6, 0.3), vidrio = mat(0x0c1522, 0.7, 0.15, {emissive: 0x050a12});
    let L = 4.2, yl = 0.92, zr = 1.3;
    if (tipo === 'van') {
      L = 4.6; yl = 1.0; zr = 1.5;
      caja(2, 1.7, L, p, 0, 1.25, 0, g); caja(1.8, 0.7, 0.05, vidrio, 0, 1.75, L / 2 + 0.01, g);
      [-1, 1].forEach(s => caja(0.02, 0.6, 1.5, vidrio, s * 1.01, 1.75, 0.5, g));
    } else if (tipo === 'bus') {
      L = 11; yl = 1.1; zr = 3.4;
      caja(2.5, 3.0, L, p, 0, 2.0, 0, g); caja(2.2, 1.1, 0.05, vidrio, 0, 2.6, L / 2 + 0.01, g);
      caja(1.6, 0.3, 0.05, neon(0xffa030), 0, 3.25, L / 2 + 0.02, g); caja(2.3, 0.2, 0.05, neon(0xffffff), 0, 1.0, -L / 2 - 0.02, g);
      [-1, 1].forEach(s => { caja(0.02, 0.9, 9, neon(0xffe3a8), s * 1.26, 2.6, 0, g); for (let i = 0; i < 8; i++) caja(0.03, 0.9, 0.06, p, s * 1.27, 2.6, -4 + i * 1.15, g); });
      caja(2.3, 0.15, 5, mat(0xd9dde6, 0.4, 0.4), 0, 3.55, 0, g);       // aire acondicionado del techo
    } else {
      caja(2, 0.75, L, p, 0, 0.8, 0, g); caja(1.75, 0.65, 2.1, vidrio, 0, 1.5, -0.3, g); caja(1.7, 0.06, 2.0, p, 0, 1.85, -0.3, g);
      [-1, 1].forEach(s => caja(0.12, 0.08, 0.2, p, s * 1.05, 1.3, 0.85, g));                       // espejos
      if (tipo === 'taxi') { caja(0.7, 0.22, 0.3, neon(0xfff2a0), 0, 2.0, -0.3, g); brillo(0xffe680, 1.6, 0, 2.05, -0.3, g, 0.6); [-1, 1].forEach(s => caja(0.02, 0.1, 4.0, mat(0x111111), s * 1.005, 0.85, 0, g)); }
    }
    [-1, 1].forEach(s => { ruedaAuto(g, s * (tipo === 'bus' ? 1.2 : 0.95), zr, tipo === 'bus' ? 0.52 : 0.42); ruedaAuto(g, s * (tipo === 'bus' ? 1.2 : 0.95), -zr, tipo === 'bus' ? 0.52 : 0.42); });
    [-1, 1].forEach(s => {
      const x = s * (tipo === 'bus' ? 0.95 : 0.6);
      caja(0.4, 0.16, 0.06, neon(0xfff4c8), x, yl, L / 2 + 0.02, g); brillo(0xfff0b0, 1.2, x, yl, L / 2 + 0.1, g, 0.7);       // faros
      caja(0.4, 0.14, 0.06, neon(0xff1a22), x, yl, -L / 2 - 0.02, g); brillo(0xff1a22, 1.1, x, yl, -L / 2 - 0.1, g, 0.7);    // luces traseras
    });
    const cono = new THREE.Mesh(new THREE.ConeGeometry(2.0, 12, 16, 1, true), new THREE.MeshBasicMaterial({color: 0xfff2c4, transparent: true, opacity: 0.045, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide}));
    cono.rotation.x = -PI / 2; cono.position.set(0, yl, L / 2 + 6); g.add(cono);                     // vértice (arriba del cono) queda en el faro, la base al frente
    v.rotation.y = deFrente ? PI : 0; return v;
  }

  // ---------- Elementos de la calle ----------
  function semaforo(s, rojo) {
    const g = new THREE.Group(), poste = mat(0x2c303a, 0.8, 0.4);
    tubo([0, 0, 0], [0, 5.2, 0], 0.07, poste, g); tubo([0, 5.2, 0], [-s * 3.2, 5.4, 0], 0.06, poste, g);
    caja(0.32, 0.95, 0.3, mat(0x101216, 0.5, 0.5), -s * 3.2, 5.0, 0, g);
    [0.3, 0, -0.3].forEach((dy, k) => [-1, 1].forEach(c => {
      const enc = rojo ? k === 0 : k === 2, col = [0xff2020, 0xffb020, 0x30ff70][k];
      malla(new THREE.SphereGeometry(0.1, 10, 8), neon(enc ? col : 0x1a1a1a), -s * 3.2, 5.0 + dy, c * 0.16, g);
      if (enc) brillo(col, 1.0, -s * 3.2, 5.0 + dy, c * 0.2, g, 0.8);
    }));
    return g;
  }
  function arbol() {
    const g = new THREE.Group();
    tubo([0, 0, 0], [0, 3.2, 0], 0.16, mat(0x3a2a1c, 0.1, 0.9), g);
    const hoja = mat(0x12301e, 0.1, 0.9, {flatShading: true});
    malla(new THREE.IcosahedronGeometry(1.7, 1), hoja, 0, 4.2, 0, g); malla(new THREE.IcosahedronGeometry(1.2, 1), hoja, 0.8, 3.7, 0.4, g); malla(new THREE.IcosahedronGeometry(1.1, 1), hoja, -0.7, 3.8, -0.5, g);
    for (let i = 0; i < 7; i++) { const a = i * 2.4; brillo([0xffd58a, 0xff9ad0, 0x7fd8ff][i % 3], 0.4, Math.cos(a) * 1.5, 3.6 + (i % 3) * 0.5, Math.sin(a) * 1.5, g, 0.9); }
    return g;
  }
  function parada(s) {
    const g = new THREE.Group(), marco = mat(0x2c303a, 0.8, 0.4), vid = mat(0x6fb8ff, 0.2, 0.05, {transparent: true, opacity: 0.18});
    caja(3.2, 0.12, 1.6, marco, 0, 2.5, 0, g);
    [-1.5, 1.5].forEach(z => tubo([0, 0, z], [0, 2.5, z], 0.05, marco, g));
    caja(0.05, 2.2, 3.0, vid, s * 0.7, 1.3, 0, g);
    const anuncio = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.8), new THREE.MeshBasicMaterial({map: texLetrero('KD', '#ff2d6a'), side: THREE.DoubleSide})); anuncio.position.set(-s * 0.8, 1.6, 0); anuncio.rotation.y = PI / 2; g.add(anuncio);
    caja(0.45, 0.08, 2.4, mat(0x4a3a2a, 0.1, 0.8), -s * 0.35, 0.55, 0, g);
    brillo(0xffe2a0, 2.4, 0, 2.35, 0, g, 0.5);
    return g;
  }
  function peaton(i) {
    const g = new THREE.Group(), ropa = mat([0x2a3a6a, 0x6a2a3a, 0x2a5a4a, 0x5a4a2a][i % 4], 0.1, 0.9);
    const piernas = [-1, 1].map(s => { const l = new THREE.Group(); l.position.set(s * 0.1, 0.9, 0); g.add(l); caja(0.14, 0.9, 0.16, mat(0x14161e, 0.1, 0.9), 0, -0.45, 0, l); return l; });
    caja(0.42, 0.65, 0.24, ropa, 0, 1.25, 0, g); malla(new THREE.SphereGeometry(0.13, 12, 10), mat(0xd7a98a, 0, 0.8), 0, 1.72, 0, g);
    const col = [0xe0141f, 0x25c8ff, 0xffb020, 0x9b5cff][i % 4];
    tubo([0.12, 1.2, 0], [0.12, 2.2, 0], 0.012, mat(0x222222), g); const p = malla(new THREE.ConeGeometry(0.62, 0.28, 14, 1, true), new THREE.MeshStandardMaterial({color: col, side: THREE.DoubleSide, roughness: 0.6, emissive: col, emissiveIntensity: 0.15}), 0.12, 2.25, 0, g);
    g.userData.piernas = piernas; g.userData.fase = i * 1.7; return g;
  }
  function cable(i, padre) {
    const pts = [], g = new THREE.Group(); const alto = 9.2 + azar(i + 40) * 1.3;
    for (let k = 0; k <= 26; k++) { const u = k / 26, x = lerp(-13.2, 13.2, u); pts.push(new THREE.Vector3(x, alto - 1.5 * 4 * u * (1 - u), 0)); }
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({color: 0x30344a})));
    pts.forEach((q, k) => { if (k % 3 === 1) brillo([0xffd58a, 0xff9ad0, 0x7fd8ff, 0xb6ff9a][k % 4], 0.55, q.x, q.y - 0.12, 0, g, 0.95); });
    padre.add(g); return g;
  }
  function flechaGeo() { const sh = new THREE.Shape(); [[0, -1.5], [0.55, -0.55], [0.2, -0.55], [0.2, 1.3], [-0.2, 1.3], [-0.2, -0.55], [-0.55, -0.55]].forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y))); return new THREE.ShapeGeometry(sh); }

  // ---------- La ciudad ----------
  // Todo lo que se mueve se guarda en ST.moviles como {o, z0, v}: z0 = posición inicial, v = velocidad propia
  function movil(o, z0, v = 0) { ST.moviles.push({o, z0, v}); return o; }
  const detalle = (o, sobre) => { (sobre ? ST.sobre : ST.dets).push(o); return o; };       // objetos que se apagan con "Más detalles"

  function detallesEdificio(g, s, ancho, fondo, alto, i, fachadas) {
    const dg = new THREE.Group(); g.add(dg); detalle(dg);
    const cara = -s * ancho / 2, hormigon = mat(0x3a3e4c, 0.1, 0.85), gris = mat(0x5a6070, 0.4, 0.6);
    cartel(ST.tiendas[i % 4], fondo * 0.94, 3.4, cara - s * 0.03, 1.7, 0, s, dg);                   // escaparate
    const c = [[0xd6202f, 0xf2f2f2], [0x1d6fe0, 0xf2f2f2], [0x14a06a, 0xf2f2f2], [0xf2b21b, 0x222222]][i % 4];
    const toldo = caja(2.0, 0.1, fondo * 0.9, new THREE.MeshBasicMaterial({map: texToldo('#' + c[0].toString(16).padStart(6, '0'), '#' + c[1].toString(16).padStart(6, '0'))}), cara - s * 1.0, 3.75, 0, dg); toldo.rotation.z = s * 0.25;
    brillo(0xffd58a, 3, cara - s * 0.6, 3.2, 0, dg, 0.35);
    for (let k = 0; k < 3; k++) {                                                                     // balcones con barandal y plantas
      const y = 8 + k * 6.8; if (y > alto - 3) break; const zc = (azar(i * 7 + k) - 0.5) * fondo * 0.4;
      caja(1.3, 0.14, 3.4, hormigon, cara - s * 0.65, y, zc, dg); caja(0.05, 0.95, 3.4, gris, cara - s * 1.28, y + 0.5, zc, dg); caja(1.3, 0.05, 0.05, gris, cara - s * 0.65, y + 0.98, zc - 1.7, dg);
      malla(new THREE.IcosahedronGeometry(0.3, 0), mat(0x1c4a2a, 0.1, 0.9, {flatShading: true}), cara - s * 1.1, y + 0.35, zc + 0.6, dg);
      brillo(0xffd58a, 1.4, cara - s * 0.6, y + 1.5, zc, dg, 0.4);
    }
    for (let k = 0; k < 5; k++) { const y = 5.2 + azar(i * 3 + k) * Math.min(alto - 8, 30); caja(0.6, 0.45, 0.7, gris, cara - s * 0.32, y, (azar(i + k * 11) - 0.5) * (fondo - 2), dg); }   // aires acondicionados
    if (alto > 35) {                                                                                  // tanque de agua en la azotea
      malla(new THREE.CylinderGeometry(1.3, 1.3, 2.4, 14), mat(0x6a5238, 0.2, 0.8), 0, alto + 2.0, 0, dg);
      malla(new THREE.ConeGeometry(1.45, 0.8, 14), mat(0x3a2e22, 0.2, 0.8), 0, alto + 3.6, 0, dg);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => tubo([a * 1, alto + 0.5, b * 1], [a * 1, alto + 1.4, b * 1], 0.06, gris, dg));
    }
    if (i % 3 === 0) {                                                                                // anuncio gigante en la azotea
      const x = cara - s * 0.5; tubo([x, alto + 0.5, -2.2], [x, alto + 3, -2.2], 0.1, gris, dg); tubo([x, alto + 0.5, 2.2], [x, alto + 3, 2.2], 0.1, gris, dg);
      cartel(texLetrero(['KROM', 'DIGITAL', 'KD STUDIO', 'CINE'][i % 4], ['#ff2d6a', '#25c8ff', '#d6202f', '#9b5cff'][i % 4]), 8, 2.5, x, alto + 4.2, 0, s, dg, true);
      brillo([0xff2d6a, 0x25c8ff, 0xd6202f, 0x9b5cff][i % 4], 12, x - s * 1.5, alto + 4.2, 0, dg, 0.35);
    }
    if (i % 4 === 1) {                                                                                // piso retranqueado (edificio escalonado)
      const tex = fachadas[(i + 2) % 5].clone(); tex.repeat.set(1, 10 / 27); tex.needsUpdate = true;
      caja(ancho * 0.6, 10, fondo * 0.7, new THREE.MeshBasicMaterial({map: tex, color: 0xc8ccdd}), s * ancho * 0.1, alto + 5.5, 0, dg).castShadow = false;
    }
  }

  function construirCiudad(padre) {
    ST.tiendas = [0, 1, 2, 3].map(texTienda);
    const suelo = caja(60, 0.1, LARGO + 40, mat(0x12151f, 0.25, 0.72), 0, -0.07, 20, padre); suelo.castShadow = false; suelo.receiveShadow = true;
    caja(500, 0.05, 520, new THREE.MeshBasicMaterial({color: 0x090b1a}), 0, -0.14, 20, padre).castShadow = false;       // piso lejano
    [-1, 1].forEach(s => {
      caja(4, 0.3, LARGO + 40, mat(0x262a36, 0.1, 0.85), s * 10, 0.15, 20, padre);       // acera
      caja(0.3, 0.34, LARGO + 40, mat(0x3a3f4c, 0.1, 0.8), s * 7.9, 0.17, 20, padre);    // bordillo
      caja(0.1, 0.02, LARGO + 40, neon(0xf2b21b), s * 7.4, 0.01, 20, padre);             // línea del borde
    });
    for (let i = 0; i < 30; i++) [-3.5, 3.5].forEach(x => movil(caja(0.16, 0.02, 2.6, neon(0xdfe6ff), x, 0.01, 0, padre), i * LARGO / 30));
    // reflejos de luces sobre el asfalto mojado
    const colores = [0xff2d6a, 0x25c8ff, 0xffb020, 0x9b5cff];
    for (let i = 0; i < 44; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3 + azar(i) * 0.5, 2 + azar(i + 9) * 4), new THREE.MeshBasicMaterial({color: colores[i % 4], transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending}));
      m.rotation.x = -PI / 2; m.position.set((azar(i + 3) - 0.5) * 14, 0.02, 0); padre.add(m); movil(m, azar(i + 5) * LARGO);
    }
    // edificios a los dos lados (1 unidad = 1 m: pisos de ≈ 3.4 m y ventanas de ≈ 3 m)
    const fachadas = [1, 2, 3, 4, 5].map(texVentanas);
    for (let i = 0; i < 28; i++) {
      const s = i % 2 ? 1 : -1, k = i >> 1, alto = 13.5 * (2 + Math.floor(azar(i) * 5)), ancho = 12 + 6 * Math.floor(azar(i + 1) * 3), fondo = 9 + azar(i + 6) * 3.5, g = new THREE.Group();
      const tex = fachadas[i % 5].clone(); tex.repeat.set(1, alto / 27); tex.needsUpdate = true;
      const edificio = caja(ancho, alto, fondo, new THREE.MeshBasicMaterial({map: tex, color: 0xc8ccdd}), 0, alto / 2, 0, g); edificio.castShadow = false;
      caja(ancho + 0.4, 0.5, fondo + 0.4, mat(0x1a1e2c, 0.4, 0.6), 0, alto + 0.25, 0, g);
      caja(0.16, alto, 0.16, neon(colores[(i * 3) % 4]), -s * ancho / 2, alto / 2, fondo / 2, g);
      if (i % 5 === 0) { tubo([0, alto, 0], [0, alto + 9, 0], 0.15, mat(0x888888), g); brillo(0xff2020, 3.5, 0, alto + 9, 0, g); }
      detallesEdificio(g, s, ancho, fondo, alto, i, fachadas);
      g.position.x = s * (13.6 + ancho / 2); padre.add(g); movil(g, k * LARGO / 14 + azar(i + 4) * 1.5);
    }
    // letreros de neón
    const textos = [['KROM', '#ff2d6a'], ['DIGITAL', '#25c8ff'], ['24 HRS', '#ffb020'], ['TACOS', '#4cff8a'], ['KD STUDIO', '#d6202f'], ['CINE', '#9b5cff']];
    for (let i = 0; i < 14; i++) {
      const s = i % 2 ? 1 : -1, [txt, col] = textos[i % textos.length];
      const l = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.375), new THREE.MeshBasicMaterial({map: texLetrero(txt, col), side: THREE.DoubleSide}));
      l.position.set(s * 12.4, 4.2 + azar(i + 7) * 4, 0); l.rotation.y = -s * PI / 2.6; padre.add(l); movil(l, i * LARGO / 14 + 3);
    }
    // faroles (con charco de luz en el suelo)
    for (let i = 0; i < 16; i++) {
      const s = i % 2 ? 1 : -1, g = new THREE.Group(), poste = mat(0x3a3f4c, 0.8, 0.35);
      tubo([0, 0, 0], [0, 6.4, 0], 0.09, poste, g); tubo([0, 6.4, 0], [-s * 1.3, 6.6, 0], 0.07, poste, g);
      caja(0.5, 0.14, 0.3, neon(0xffe2a0), -s * 1.35, 6.52, 0, g);
      brillo(0xffc060, 2.6, -s * 1.35, 6.45, 0, g, 0.75);
      const pozo = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({map: ST.brillo, color: 0xffc060, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending}));
      pozo.rotation.x = -PI / 2; pozo.position.set(-s * 3, 0.03, 0); g.add(pozo);
      g.position.x = s * 8.6; padre.add(g); movil(g, i * LARGO / 16);
    }
    // tráfico variado en los carriles de fuera: derecha = mismo sentido · izquierda = viene de frente
    const pinturas = [0x1d6fe0, 0xf2b21b, 0xd9dde6, 0x14a06a, 0x7b2fd0], tipos = ['sedan', 'taxi', 'van', 'sedan', 'bus', 'sedan'];
    for (let i = 0; i < 12; i++) {
      const s = i % 2 ? 1 : -1, tipo = tipos[(i >> 1) % 6], v = vehiculo(tipo, tipo === 'taxi' ? 0xf2b21b : tipo === 'bus' ? 0xd6202f : pinturas[i % 5], s < 0);
      v.position.x = s * 5.4; padre.add(v); ST.autos.push(v); movil(v, i * LARGO / 12 + 11, s > 0 ? 12 : -14);
    }
    // ---- extras (se apagan con "Más detalles") ----
    // pasos de cebra con semáforos
    [20, 80, 140].forEach((z0, n) => {
      const g = new THREE.Group(); for (let k = 0; k < 11; k++) caja(0.7, 0.02, 3.2, neon(0xe8ecff), -6.5 + k * 1.3, 0.015, 0, g);
      padre.add(g); movil(detalle(g), z0);
      [-1, 1].forEach(s => { const sm = semaforo(s, (n + (s > 0 ? 1 : 0)) % 3 === 0); sm.position.set(s * 8.3, 0, 2.6); padre.add(sm); movil(detalle(sm, true), z0); });
    });
    // flechas de carril
    for (let i = 0; i < 6; i++) [-5.4, 5.4].forEach((x, j) => {
      const f = new THREE.Mesh(flechaGeo(), new THREE.MeshBasicMaterial({color: 0xcfd6f0, transparent: true, opacity: 0.55, side: THREE.DoubleSide}));
      f.rotation.x = -PI / 2; f.position.set(x, 0.012, 0); padre.add(f); movil(detalle(f), i * LARGO / 6 + 8 + j * 3);
    });
    // árboles con luces
    for (let i = 0; i < 10; i++) { const s = i % 2 ? 1 : -1, a = arbol(); a.position.x = s * 11.2; padre.add(a); movil(detalle(a), i * LARGO / 10 + 9); }
    // paradas de bus y mobiliario urbano
    [[1, 50], [-1, 135]].forEach(([s, z0]) => { const p = parada(s); p.position.x = s * 10.4; padre.add(p); movil(detalle(p), z0); });
    for (let i = 0; i < 8; i++) {
      const s = i % 2 ? 1 : -1, g = new THREE.Group();
      if (i % 3 === 0) { malla(new THREE.CylinderGeometry(0.12, 0.14, 0.6, 10), mat(0xd6202f, 0.4, 0.5), 0, 0.6, 0, g); caja(0.2, 0.12, 0.2, mat(0xd6202f, 0.4, 0.5), 0, 0.97, 0, g); }   // hidrante
      else if (i % 3 === 1) { malla(new THREE.CylinderGeometry(0.28, 0.25, 0.9, 12), mat(0x2d6a4a, 0.3, 0.7), 0, 0.75, 0, g); brillo(0x4cff8a, 0.4, 0, 1.2, 0, g, 0.4); }                  // bote de basura
      else { caja(0.5, 0.06, 1.8, mat(0x5a4028, 0.1, 0.8), 0, 0.7, 0, g); caja(0.06, 0.5, 1.8, mat(0x5a4028, 0.1, 0.8), -s * 0.25, 1.0, 0, g); [-0.8, 0.8].forEach(z => caja(0.4, 0.4, 0.06, mat(0x222), 0, 0.5, z, g)); }   // banca
      g.position.set(s * 9.2, 0.3, 0); padre.add(g); movil(detalle(g), i * LARGO / 8 + 17);
    }
    // peatones con paraguas (caminan por la acera)
    for (let i = 0; i < 10; i++) {
      const s = i % 2 ? 1 : -1, p = peaton(i); p.position.set(s * (9.3 + azar(i) * 2.2), 0.3, 0); p.rotation.y = i % 3 ? 0 : PI;
      padre.add(p); movil(detalle(p), i * LARGO / 10 + 5, i % 3 ? 1.4 : -1.4); ST.peatones.push(p);
    }
    // cables con focos de colores
    for (let i = 0; i < 5; i++) movil(detalle(cable(i, padre), true), i * 36 + 12);
    // puente peatonal
    { const g = new THREE.Group(), conc = mat(0x2a2e3a, 0.2, 0.8);
      caja(26, 0.5, 3.4, conc, 0, 6.4, 0, g); [-1, 1].forEach(s => { caja(0.7, 6.2, 0.9, conc, s * 9.2, 3.1, 0, g); caja(26, 0.9, 0.08, mat(0x5a6070, 0.6, 0.4), 0, 7.05, s * 1.65, g); caja(26, 0.05, 0.1, neon(0x25c8ff), 0, 6.1, s * 1.5, g); });
      const ban = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.3), new THREE.MeshBasicMaterial({map: texLetrero('KROM DIGITAL', '#ff2d6a'), side: THREE.DoubleSide})); ban.position.set(0, 7.5, -1.75); ban.rotation.y = PI; g.add(ban);
      padre.add(g); movil(detalle(g, true), 70); }
    // pórtico con letrero de carretera
    { const g = new THREE.Group(), met = mat(0x3a3f4c, 0.8, 0.4);
      [-1, 1].forEach(s => tubo([s * 8.5, 0, 0], [s * 8.5, 7.2, 0], 0.18, met, g)); tubo([-8.5, 7.1, 0], [8.5, 7.1, 0], 0.18, met, g);
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.2), new THREE.MeshBasicMaterial({map: texLetrero('CENTRO 2 KM', '#4cff8a'), side: THREE.DoubleSide})); pl.position.set(0, 6.0, -0.2); pl.rotation.y = PI; g.add(pl);
      padre.add(g); movil(detalle(g, true), 125); }
    // vapor del subsuelo
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group(); malla(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 14), mat(0x20232c, 0.6, 0.5), 0, 0.03, 0, g);
      g.userData.humo = []; for (let k = 0; k < 6; k++) { const h = brillo(0xb8c4e8, 1, 0, 0, 0, g, 0); h.material.blending = THREE.NormalBlending; g.userData.humo.push(h); }
      g.position.x = i % 2 ? 5.0 : -5.0; padre.add(g); movil(detalle(g), i * 61 + 24); ST.vapores.push(g);
    }
    // charcos
    for (let i = 0; i < 12; i++) {
      const g = new THREE.Group(), r = 0.9 + azar(i + 60) * 1.4;
      const c1 = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({color: 0x1b2a55, transparent: true, opacity: 0.6, depthWrite: false})); c1.rotation.x = -PI / 2; c1.position.y = 0.018; g.add(c1);
      const c2 = new THREE.Mesh(new THREE.CircleGeometry(r * 0.55, 16), new THREE.MeshBasicMaterial({color: colores[i % 4], transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending})); c2.rotation.x = -PI / 2; c2.position.y = 0.022; g.add(c2);
      g.position.x = (azar(i + 70) - 0.5) * 11; g.scale.z = 1.6; padre.add(g); movil(detalle(g), i * LARGO / 12 + 4);
    }
    // skyline lejano (fijo, sin niebla) delante y detrás
    [-1, 1].forEach(sz => { for (let i = 0; i < 18; i++) {
      const alto = 45 + azar(i + 80 + sz * 5) * 90, ancho = 9 + azar(i + 90) * 14, tex = fachadas[i % 5].clone(); tex.repeat.set(ancho / 12, alto / 27); tex.needsUpdate = true;
      const b = caja(ancho, alto, 14, new THREE.MeshBasicMaterial({map: tex, color: 0x5a6288, fog: false}), -90 + i * 10.5 + azar(i) * 4, alto / 2, sz * 172, padre); b.castShadow = false;
      brillo(colores[i % 4], 8, b.position.x, alto + 1, b.position.z, padre, 0.3).material.fog = false;
    } });
    // cielo: luna, estrellas y resplandor de relámpagos
    brillo(0xbcd0ff, 14, -30, 40, 90, padre, 0.5).material.fog = false;
    const luna = new THREE.Mesh(new THREE.SphereGeometry(2.6, 24, 24), new THREE.MeshBasicMaterial({color: 0xeef2ff, fog: false})); luna.position.set(-30, 40, 90); padre.add(luna);
    ST.cielos = [[20, 50, 120], [-20, 50, -120]].map(([x, y, z]) => { const c = brillo(0xc8d8ff, 150, x, y, z, padre, 0); c.material.fog = false; return c; });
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
    const d = distancia(t), tb = turbo(t), M = ST.m, escape = M.cuerpo.localToWorld(new THREE.Vector3(0, 1.6, -2.4));
    ST.humo.forEach((s, i) => {                                   // cada bocanada vive 1 ciclo y se aleja hacia atrás
      const e = mod(t * 1.7 + i / ST.humo.length, 1);
      s.position.set(escape.x + Math.sin(i * 7 + t * 3) * 0.18 * e, escape.y + e * 0.5, escape.z - e * (3 + 3 * tb));
      const tam = 0.15 + e * 1.0; s.scale.set(tam, tam, 1); s.material.opacity = 0.16 * (1 - e);
    });
    for (let i = 0; i < 70; i++) {                                // chispas bajo la rueda trasera durante el turbo
      const e = mod(t * 3.2 + azar(i), 1), x = carril(t) + (azar(i + 1) - 0.5) * 1.4 * e, y = Math.abs(Math.sin(e * PI * 1.6)) * azar(i + 2) * 0.7 + 0.03, z = ZT * E - e * 4;
      segmento(ST.chispas, i, [x, y, z], [x, y - 0.05, z - 0.3]);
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
    M.moto.position.set(carril(t), Math.sin(t * 31) * 0.005 * vibracion(t) + bache(t) * 0.05, 0);        // vibración del motor + baches
    M.lado.rotation.z = inclinacion(t);
    M.giro.rotation.x = -caballito(t);
    M.ruedas[0].rotation.x = distancia(t) / (0.8 * E); M.ruedas[1].rotation.x = distancia(t) / (0.75 * E);
    // intermitentes: parpadean del lado hacia donde cambia de carril (x positiva = izquierda del piloto)
    const dx = carril(t + 0.3) - carril(t - 0.3), parpadeo = Math.sin(t * 14) > 0;
    [1, -1].forEach(s => { const on = parpadeo && dx * s > 0.5, it = M.inter[s]; it.mat.color.setHex(on ? 0xff9a10 : 0x3a2208); it.brillos.forEach(b => { b.visible = on; }); });
    M.moto.updateMatrixWorld(true);
  }

  // ---------- Pose del motociclista ----------
  function posePiernasYCabeza(r, t, w) {
    r.to(r.legs.L.hip, 'x', -1.4, w); r.to(r.legs.R.hip, 'x', -1.4, w);
    r.to(r.legs.L.hip, 'z', -0.2, w);  r.to(r.legs.R.hip, 'z', 0.2, w);
    r.to(r.legs.L.knee, 'x', 1.75, w); r.to(r.legs.R.knee, 'x', 1.75, w);
    const saluda = 0, v = vibracion(t);
    const mira = suave(3.9, 4.6, t) * (1 - suave(6.5, 7.0, t));              // en la toma de lado voltea a la cámara
    r.to(r.head, 'x', -0.46 - turbo(t) * 0.03 + Math.sin(t * 61) * 0.012 * v * w, w);                       // mira al frente aunque el cuerpo vaya echado hacia delante
    r.to(r.head, 'y', Math.sin(t * 0.9) * 0.25 * (1 - saluda) * (1 - mira) + mira * 1.05, w);
    r.to(r.head, 'z', -inclinacion(t) * 0.5 + Math.sin(t * 47 + 1) * 0.01 * v * w, w);
    r.to(r.tie, 'x', -0.45 - Math.sin(t * 17) * 0.2, w);               // la corbata aletea con el viento
    r.to(r.tie, 'z', Math.sin(t * 11) * 0.45, w);
  }

  KD.gestures.conducirMoto = (r, lt, w) => {
    if (!r.legs) return;
    if (!ST || ST.S.current !== KD.scenes.moto) {                       // en otras escenas: solo la pose
      const v = 1 + (KD.motoVibra || 0) * 3; KD.motoVibra = 0;
      r.bob = -0.6 * w + Math.sin(lt * 53) * 0.012 * v * w; r.to(r.root, 'x', 0.45 + Math.sin(lt * 47) * 0.014 * v, w); r.to(r.root, 'z', Math.sin(lt * 41) * 0.012 * v, w); posePiernasYCabeza(r, lt, w);
      [r.armL, r.armR].forEach(a => { r.to(a.sh, 'x', -1.15, w); r.to(a.el, 'x', -0.5, w); });
      return;
    }
    ponerMoto(lt);
    const C = ST.m.cuerpo, qMoto = C.getWorldQuaternion(new THREE.Quaternion());
    const asiento = C.localToWorld(new THREE.Vector3(0, 0.7, -0.67));
    const q = qMoto.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.5));    // tumbado sobre el tanque, como en una deportiva
    const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
    const vib = vibracion(lt) + Math.abs(bache(lt)) * 3, bch = bache(lt);
    Object.assign(r.base, {x: asiento.x + Math.sin(lt * 37) * 0.0025 * vib, y: asiento.y + Math.sin(lt * 53) * 0.004 * vib + bch * 0.03, z: asiento.z, yaw: 0, scale: E});   // el piloto vibra con el motor
    r.bob = 0; r.body.y = 0;
    r.to(r.root, 'x', e.x + Math.sin(lt * 47) * 0.012 * vib - bch * 0.06, 1); r.to(r.root, 'y', e.y, 1); r.to(r.root, 'z', e.z + Math.sin(lt * 41 + 2) * 0.01 * vib, 1);
    posePiernasYCabeza(r, lt, 1);
    KD.motoVibra = 0;
    // las manos agarran los puños (se pasa el punto al marco del cuerpo inclinado)
    const inv = q.clone().invert();
    [[r.armL, -0.75], [r.armR, 0.75]].forEach(([brazo, x]) => {
      const p = C.localToWorld(new THREE.Vector3(x, 1.96, 1.16)).sub(asiento).applyQuaternion(inv).add(asiento);
      r.alcanzar(brazo, p.x, p.y, p.z, 1);
    });
    r.snap();
  };


  // ---------- Gestos sueltos (como mirarIzq / mirarDer de conduccion.js): se ponen en la línea de tiempo o se prueban con el botón ----------
  // En la escena moto el piloto sigue agarrado al manubrio con conducirMoto; estos gestos solo mueven lo que les toca y vuelven a fijar la pose.
  const fija = r => { if (r.legs && ST && ST.S.current === KD.scenes.moto) r.snap(); };
  const G = KD.gestures;
  G.motoPulgar     = (r, lt, w) => { r.to(r.armR.sh, 'x', -0.9, w); r.to(r.armR.sh, 'z', 0.55, w); r.to(r.armR.el, 'x', -1.9, w); r.to(r.head, 'y', 0.35 * Math.sin(lt * 5), w * 0.5); fija(r); };       // pulgar arriba
  G.motoSaludoLado = (r, lt, w) => { r.to(r.armR.sh, 'x', -2.55, w); r.to(r.armR.sh, 'z', 0.3, w); r.to(r.armR.el, 'x', -0.35 + Math.sin(lt * 11) * 0.4, w); fija(r); };                      // brazo en alto (se ve de lado)
  G.motoSaludar    = (r, lt, w) => { r.to(r.armR.sh, 'x', -0.2, w); r.to(r.armR.sh, 'z', 2.35, w); r.to(r.armR.el, 'x', -0.7 + Math.sin(lt * 11) * 0.35, w); r.to(r.head, 'z', 0.18 * w, w); fija(r); };     // saludo de frente
  G.motoSenalar    = (r, lt, w) => { r.to(r.armR.sh, 'x', -1.55, w); r.to(r.armR.sh, 'z', 0.25, w); r.to(r.armR.el, 'x', -0.05, w); fija(r); };                                                    // señala adelante
  G.motoBrazos     = (r, lt, w) => { [[r.armL, -1], [r.armR, 1]].forEach(([a, q]) => { r.to(a.sh, 'x', -0.25, w); r.to(a.sh, 'z', q * 2.7, w); r.to(a.el, 'x', -0.25 + Math.sin(lt * 9 + q) * 0.15, w); }); fija(r); };   // suelta el manubrio
  G.motoMirarIzq   = (r, lt, w) => { r.to(r.head, 'y', 1.15, w); fija(r); };
  G.motoMirarDer   = (r, lt, w) => { r.to(r.head, 'y', -1.15, w); fija(r); };
  G.motoMirarAtras = (r, lt, w) => { r.to(r.head, 'y', 1.35, w); r.to(r.head, 'x', -0.2, w); fija(r); };
  G.motoBache      = (r, lt, w) => { r.to(r.head, 'x', 0.1 + Math.sin(lt * 26) * 0.18 * (1 - lt), w); r.to(r.head, 'z', Math.sin(lt * 22) * 0.12, w * 0.6); KD.motoVibra = Math.max(KD.motoVibra || 0, w); fija(r); };   // el golpe del bache sacude la cabeza
  G.motoVibrar     = (r, lt, w) => { KD.motoVibra = Math.max(KD.motoVibra || 0, w); r.to(r.head, 'x', Math.sin(lt * 70) * 0.03, w); fija(r); };                                                // acelera a fondo: todo tiembla más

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
    fields: [],
    toggles: [{id: 'lluvia', label: 'Lluvia y relámpagos', value: true}, {id: 'lineas', label: 'Líneas de velocidad', value: true}, {id: 'detalles', label: 'Más detalles (apagar si va lento)', value: true}],
    selects: [{id: 'camara', label: 'Cámara', value: 'auto', options: [['auto', 'Cortes automáticos'], ...TOMAS.map((c, i) => [String(i), c.n])]}],
    timeline: [
      {at: 0,    gesture: 'conducirMoto',   dur: 100000},
      {at: 2.0,  gesture: 'motoPulgar',     dur: 1.8},      // frente bajo
      {at: 4.35, gesture: 'motoBache',      dur: 0.7},
      {at: 5.0,  gesture: 'motoSaludoLado', dur: 1.8},      // de lado
      {at: 7.4,  gesture: 'motoMirarDer',   dur: 1.3},
      {at: 9.4,  gesture: 'motoSenalar',    dur: 1.9},      // persecución
      {at: 10.25, gesture: 'motoBache',     dur: 0.7},
      {at: 11.9, gesture: 'motoVibrar',     dur: 4.7},      // turbo: tiembla todo
      {at: 13.2, gesture: 'motoBrazos',     dur: 1.6},
      {at: 15.6, gesture: 'motoMirarIzq',   dur: 1.2},
      {at: 16.15, gesture: 'motoBache',     dur: 0.7},
      {at: 17.8, gesture: 'motoSaludar',    dur: 1.9}       // final de frente
    ],

    setup(S) {
      ST = {S, moviles: [], autos: [], dets: [], sobre: [], vapores: [], peatones: [], brillo: texBrillo(), toma: -1, turboOn: false};
      if (!S.rig.legs) S.onError && S.onError('Falta el character.js nuevo (piernas articuladas).');
      S.camera.near = 0.1; S.camera.far = 420; S.camera.updateProjectionMatrix();
      const L = S.lights; ST.L = L; L.amb.color.set(0x8c9cff); L.amb.intensity = 0.55; L.key.color.set(0xcfd8ff); L.key.intensity = 0.85; L.key.position.set(5, 12, 7); L.back.intensity = 0; L.rim.intensity = 0;
      const sm = L.key.shadow.camera; Object.assign(sm, {left: -8, right: 8, top: 8, bottom: -8, near: 0.5, far: 40}); sm.updateProjectionMatrix();
      const mundo = new THREE.Group(); S.props.add(mundo);
      construirCiudad(mundo);
      ST.m = construirMoto(mundo);
      ST.rosa = new THREE.PointLight(0xff2d6a, 1.5, 18); ST.cian = new THREE.PointLight(0x25c8ff, 1.5, 18); ST.fuego = new THREE.PointLight(0xff7a20, 0, 14);
      ST.relleno = new THREE.PointLight(0xfff0e6, 0.9, 16);
      mundo.add(ST.rosa, ST.cian, ST.fuego, ST.relleno);
      ST.humo = []; for (let i = 0; i < 22; i++) { const h = brillo(0x9aa4c8, 1, 0, -5, 0, mundo, 0); h.material.blending = THREE.NormalBlending; ST.humo.push(h); }
      ST.chispas = lineas(70, 0xffb340, 0, mundo); ST.lluvia = lineas(500, 0x8fb4ff, 0.28, mundo); ST.viento = lineas(80, 0xbfe4ff, 0.15, mundo);
    },

    update(t, S) {
      if (!ST) return;
      ponerMoto(t);
      const d = distancia(t), tb = turbo(t), x = carril(t), det = S.on('detalles'), llueve = S.on('lluvia');
      ST.moviles.forEach(o => { o.o.position.z = mod(o.z0 - d + o.v * t + 60, LARGO) - 60; });     // la ciudad pasa de adelante hacia atrás
      const cp = S.camera.position;                                  // un auto que pasa pegado a la cámara estorbaría la toma: se oculta
      ST.autos.forEach(a => { a.visible = !(Math.abs(cp.x - a.position.x) < 3 && Math.abs(cp.z - a.position.z) < (a.position.x > 0 && cp.x > 0 ? 14 : 9)); });
      ST.dets.forEach(o => { o.visible = det; });
      if (det) {
        ST.peatones.forEach(p => { const k = Math.sin(t * 7 + p.userData.fase) * 0.6; p.userData.piernas[0].rotation.x = k; p.userData.piernas[1].rotation.x = -k; });
        ST.vapores.forEach((g, n) => g.userData.humo.forEach((h, i) => { const e = mod(t * 0.55 + i / 6 + n * 0.3, 1); h.position.set(Math.sin(i * 5 + t) * 0.2 * e, e * 3.2, 0); const tam = 0.6 + e * 2.2; h.scale.set(tam, tam, 1); h.material.opacity = 0.2 * (1 - e) * Math.min(1, e * 6); }));
      }
      ST.m.llama.forEach((f, i) => { f.visible = tb > 0.02; f.scale.set(tb * 1.4, tb * 1.4, tb * 1.7 * (1 + Math.sin(t * 60 + i) * 0.25)); });
      ST.m.piloto.scale.setScalar(1.3 + tb * 1.2);
      ST.m.estela.scale.x = 0.55 + tb * 1.0 + Math.sin(t * 9) * 0.05;
      ST.rosa.position.set(x - 5, 3, 3 + Math.sin(t * 2.1) * 4); ST.cian.position.set(x + 5, 3.5, -2 + Math.cos(t * 1.7) * 4);
      ST.fuego.position.set(x, 0.7, -1.3); ST.fuego.intensity = tb * 2.5;
      ST.relleno.position.set(x + 2.5, 6, 5);
      const rayo = llueve ? relampago(t) : 0;                        // relámpagos: destello de luz ambiente y del cielo
      ST.L.amb.intensity = 0.55 + rayo * 1.5; ST.cielos.forEach(c => { c.material.opacity = rayo * 0.55; });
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
      const x = carril(t), tb = turbo(t), tiembla = (0.012 + tb * 0.07 + Math.abs(bache(t)) * 0.05) * E * 1.5;
      cam.up.set(0, 1, 0);
      cam.fov = c.fov + tb * 6; cam.updateProjectionMatrix();
      cam.position.set(x * 0.8 + (c.p[0] + c.d[0] * e) * E + Math.sin(t * 37) * tiembla, (c.p[1] + c.d[1] * e) * E + Math.sin(t * 43) * tiembla, (c.p[2] + c.d[2] * e) * E);
      cam.lookAt(x * 0.9 + c.m[0] * E, c.m[1] * E, c.m[2] * E);
      cam.updateMatrixWorld();
      const det = S.on('detalles'); ST.sobre.forEach(o => { o.visible = det && cam.position.y < 3.0; });      // lo que cuelga arriba estorba en la toma de dron
    }
  };
})();