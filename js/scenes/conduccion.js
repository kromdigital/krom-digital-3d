// ESCENA: KD conduciendo un deportivo por una ciudad de noche, con varias cámaras.
// El auto se queda quieto en el centro y la ciudad se mueve hacia atrás (así nunca se acaba el camino).
// El auto avanza hacia -z. El conductor va a la izquierda (x = -0.9).
(function () {
  const ROJO = KD.config.TIE;
  const VEL = 60;                      // unidades por segundo que pasa la ciudad (≈ 110 km/h)
  const L = 40, N = 12;                // largo de cada tramo de ciudad y cantidad de tramos (480 unidades en total)
  const CAMINO = 15, ACERA = 4.5;      // medio ancho de la calle y ancho de la acera
  const ROJO_S = '#d6202f';
  const steer = t => Math.sin(t * 0.7) * 0.5 + Math.sin(t * 1.9) * 0.1;   // giro del volante (se repite igual en cada grabación)
  KD.steer = steer;                    // los gestos lo usan para mover los brazos
  const GIRO = 0.8;                    // cuánto gira el volante por cada unidad de steer (si lo subes mucho, la mano ya no alcanza el aro)
  const VOL = {x: -0.9, y: 2.1, z: -0.95, tilt: -0.5, r: 0.72};           // centro, inclinación y radio del volante
  // Punto del aro donde la mano derecha del conductor agarra el volante (a las 3 en punto, girado con el volante)
  KD.agarre = t => { const a = -steer(t) * GIRO, py = VOL.r * Math.sin(a);
    return {x: VOL.x + VOL.r * Math.cos(a), y: VOL.y + py * Math.cos(VOL.tilt), z: VOL.z + py * Math.sin(VOL.tilt)}; };
  KD.apoyo = {x: -1.66, y: 2.03, z: -1.15};   // donde descansa la mano izquierda sobre la puerta
  const CAMPOS = [{id: 'placa', label: 'Placa', value: 'KD-001'}];

  // ---------- Utilidades ----------
  const mat = (c, m = 0.2, r = 0.7) => new THREE.MeshStandardMaterial({color: c, metalness: m, roughness: r});
  const glow = (c, op) => new THREE.MeshBasicMaterial(op ? {color: c, transparent: true, opacity: op} : {color: c});
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const put = (padre, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); padre.add(o); return o; };
  let semilla = 7;
  const rnd = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;     // aleatorio que se repite igual

  // ---------- Ciudad ----------
  function texEdificio() {             // fachada oscura con ventanas encendidas
    const c = document.createElement('canvas'); c.width = 128; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#0d111a'; g.fillRect(0, 0, 128, 256);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++)
      if (rnd() < 0.42) { g.fillStyle = rnd() < 0.75 ? '#ffd98a' : '#9fd0ff'; g.fillRect(6 + x * 15, 6 + y * 15.5, 9, 10); }
    return new THREE.CanvasTexture(c);
  }

  function tramo(k, texs) {            // un tramo de 40 unidades: edificios, postes, rayas y neón a ambos lados
    const g = new THREE.Group();
    [-1, 1].forEach(lado => {
      const w = 9 + rnd() * 5, h = 22 + rnd() * 50, d = 14 + rnd() * 6, z = (rnd() - 0.5) * 8;
      const t = texs[Math.floor(rnd() * texs.length)].clone(); t.needsUpdate = true;
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(Math.max(1, Math.round(w / 9)), Math.max(1, Math.round(h / 18)));
      const m = new THREE.MeshStandardMaterial({color: 0xffffff, map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.85, roughness: 0.9});
      put(g, B(w, h, d), m, lado * (CAMINO + ACERA + w / 2), h / 2, z);
      if (k % 3 === 0) put(g, B(0.2, 0.5, d * 0.8), glow(ROJO), lado * (CAMINO + ACERA), 7, z);        // tira de neón rojo
      [0, -20].forEach(zz => {                                                                          // postes de luz
        const px = lado * (CAMINO + 0.6);
        put(g, B(0.25, 9, 0.25), mat(0x20242d), px, 4.5, zz);
        put(g, B(2.2, 0.2, 0.25), mat(0x20242d), px - lado, 9, zz);
        put(g, B(1.4, 0.22, 0.6), glow(0xffe2b8), px - lado * 1.9, 8.85, zz);
        const charco = put(g, new THREE.CircleGeometry(5, 24), glow(0xffd9a0, 0.16), px - lado * 1.9, 0.03, zz); charco.rotation.x = -Math.PI / 2;
      });
    });
    [-5, -25].forEach(zz => { put(g, B(0.3, 0.02, 8), glow(0xf2f2f2), -3, 0.02, zz); put(g, B(0.3, 0.02, 8), glow(0xf2f2f2), 9, 0.02, zz); });   // rayas de carril
    put(g, B(0.2, 0.02, L), glow(0xffc83a), 3.0, 0.02, 0); put(g, B(0.2, 0.02, L), glow(0xffc83a), 3.4, 0.02, 0);                               // doble línea amarilla
    return g;
  }

  function otroAuto(color, dir) {      // dir -1 = va en el mismo sentido (luces rojas atrás); 1 = viene de frente (faros)
    const g = new THREE.Group(), cuerpo = mat(color, 0.5, 0.35);
    put(g, B(3.2, 1.1, 7.6), cuerpo, 0, 0.95, 0); put(g, B(2.7, 0.9, 3.6), mat(0x0d111a, 0.6, 0.2), 0, 1.95, 0.4);
    [-1, 1].forEach(s => { put(g, B(0.5, 1.2, 1.2), mat(0x0a0a0c), s * 1.6, 0.6, -2.4); put(g, B(0.5, 1.2, 1.2), mat(0x0a0a0c), s * 1.6, 0.6, 2.4);
                           put(g, B(0.9, 0.3, 0.1), glow(dir < 0 ? 0xff2a3a : 0xfff2c8), s * 0.9, 1.2, 3.82); });
    if (dir > 0) g.rotation.y = Math.PI;
    return g;
  }

  // ---------- Detalles del auto ----------
  function placaTex(texto) {           // placa con franja roja de marca
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#f2f2f0'; g.fillRect(0, 0, 256, 128);
    g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(5, 5, 246, 118);
    g.fillStyle = ROJO_S; g.fillRect(8, 8, 240, 26);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#fff'; g.font = '700 20px Arial, sans-serif'; g.fillText('KROM DIGITAL', 128, 21);
    let px = 66; g.font = `900 ${px}px "Arial Black", Arial, sans-serif`;
    const w = g.measureText(texto).width; if (w > 216) { px = Math.floor(px * 216 / w); g.font = `900 ${px}px "Arial Black", Arial, sans-serif`; }
    g.fillStyle = '#111'; g.fillText(texto, 128, 76);
    g.fillStyle = '#555'; g.font = '600 14px Arial, sans-serif'; g.fillText('MARKETING 3D', 128, 111);
    return new THREE.CanvasTexture(c);
  }

  function tablero() {                 // instrumentos: velocímetro, tacómetro y velocidad digital (se anima)
    const c = document.createElement('canvas'); c.width = 512; c.height = 192; const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
    const reloj = (cx, cy, r, v, txt) => {
      g.lineWidth = 8; g.strokeStyle = '#2a2f3d'; g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.25); g.stroke();
      g.strokeStyle = ROJO_S; g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * v)); g.stroke();
      g.lineWidth = 2; g.strokeStyle = '#9aa3b5';
      for (let i = 0; i <= 10; i++) { const a = Math.PI * (0.75 + 1.5 * i / 10); g.beginPath(); g.moveTo(cx + Math.cos(a) * (r - 16), cy + Math.sin(a) * (r - 16)); g.lineTo(cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6)); g.stroke(); }
      const a = Math.PI * (0.75 + 1.5 * v); g.lineWidth = 4; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * (r - 20), cy + Math.sin(a) * (r - 20)); g.stroke();
      g.fillStyle = '#9aa3b5'; g.font = '700 16px Arial, sans-serif'; g.textAlign = 'center'; g.fillText(txt, cx, cy + r * 0.66);
    };
    const dibujar = t => {
      g.fillStyle = '#05060a'; g.fillRect(0, 0, 512, 192);
      const kmh = 108 + Math.sin(t * 1.3) * 4, rpm = 0.52 + Math.sin(t * 2.1) * 0.05 + Math.sin(t * 7) * 0.01;
      reloj(120, 100, 78, kmh / 260, 'km/h'); reloj(392, 100, 78, rpm, 'x1000 rpm');
      g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '900 54px Arial, sans-serif'; g.fillText(String(Math.round(kmh)), 256, 105);
      g.fillStyle = '#9aa3b5'; g.font = '600 18px Arial, sans-serif'; g.fillText('km/h', 256, 132);
      g.fillStyle = ROJO_S; g.font = '900 28px Arial, sans-serif'; g.fillText('D', 256, 168);
      tex.needsUpdate = true;
    };
    dibujar(0);
    return {tex, dibujar};
  }

  function mapaTex() {                 // pantalla central: navegación
    const c = document.createElement('canvas'); c.width = 256; c.height = 192; const g = c.getContext('2d');
    g.fillStyle = '#0d1420'; g.fillRect(0, 0, 256, 192);
    g.strokeStyle = '#1c2740'; g.lineWidth = 2;
    for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 192); g.stroke(); g.beginPath(); g.moveTo(0, i * 32); g.lineTo(256, i * 32); g.stroke(); }
    g.strokeStyle = '#2a3b63'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 120); g.lineTo(256, 70); g.stroke(); g.beginPath(); g.moveTo(90, 0); g.lineTo(150, 192); g.stroke();
    g.strokeStyle = ROJO_S; g.lineWidth = 6; g.beginPath(); g.moveTo(30, 185); g.lineTo(100, 110); g.lineTo(190, 85); g.lineTo(225, 40); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(225, 28); g.lineTo(238, 52); g.lineTo(212, 52); g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, 0, 256, 26); g.fillRect(0, 166, 256, 26);
    g.fillStyle = ROJO_S; g.font = '900 16px Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('KD NAV', 10, 13);
    g.fillStyle = '#fff'; g.font = '700 15px Arial, sans-serif'; g.fillText('12 min · 8.4 km', 10, 179);
    return new THREE.CanvasTexture(c);
  }

  function emblema(esc) {              // disco negro con aro rojo y KD (como la cabeza del personaje)
    const g = new THREE.Group();
    const d = new THREE.CylinderGeometry(0.24 * esc, 0.24 * esc, 0.04, 32); d.rotateX(Math.PI / 2);
    put(g, d, mat(0x050507, 0.6, 0.2), 0, 0, 0);
    put(g, new THREE.TorusGeometry(0.225 * esc, 0.025 * esc, 8, 32), glow(ROJO), 0, 0, 0.022);
    const kd = KD.makeKD(glow(KD.config.LOGO)); KD.italic(kd, 0.09 * esc, 0.03); g.add(kd);
    return g;
  }

  // ---------- Deportivo ----------
  function rueda() {
    const g = new THREE.Group(), giro = new THREE.Group(); g.add(giro);
    const llanta = new THREE.CylinderGeometry(0.7, 0.7, 0.55, 28); llanta.rotateZ(Math.PI / 2);
    const aro = new THREE.CylinderGeometry(0.46, 0.46, 0.58, 20); aro.rotateZ(Math.PI / 2);
    put(giro, llanta, mat(0x0a0a0c, 0.1, 0.9), 0, 0, 0); put(giro, aro, mat(0xd7dbe0, 0.9, 0.25), 0, 0, 0);
    [0, 1, 2].forEach(i => { put(giro, B(0.6, 0.9, 0.1), mat(0x20242d), 0, 0, 0).rotation.x = i * Math.PI / 3; });   // rayos (se ve cómo gira)
    return {g, giro};
  }

  function deportivo(placa) {
    const g = new THREE.Group(), pint = mat(0xb3121f, 0.75, 0.22), negro = mat(0x0e0f14, 0.5, 0.35), asiento = mat(0x2a2d38, 0.1, 0.7), blanco = mat(0xf2f2f2, 0.1, 0.5);
    // carrocería
    put(g, B(3.6, 1.25, 2.3), pint, 0, 0.775, -3.05);                 // frente
    put(g, B(3.4, 0.3, 2.4), pint, 0, 1.55, -3.2);                    // cofre
    put(g, B(3.6, 1.25, 3.0), pint, 0, 0.775, 2.7);                   // parte trasera
    put(g, B(3.4, 0.4, 3.0), pint, 0, 1.6, 2.7);                      // cajuela
    [-1, 1].forEach(s => put(g, B(0.3, 1.75, 3.1), pint, s * 1.65, 1.025, -0.35));   // puertas / costados
    put(g, B(3.0, 0.3, 3.1), negro, 0, 1.15, -0.35);                  // piso del habitáculo
    put(g, B(3.2, 0.5, 0.7), negro, 0, 1.65, -1.6);                   // tablero
    [-0.3, 0.3].forEach(x => { put(g, B(0.22, 0.02, 2.4), blanco, x, 1.71, -3.2); put(g, B(0.22, 0.02, 3.0), blanco, x, 1.81, 2.7); });   // franjas de carreras
    // asientos
    [-0.9, 0.9].forEach(x => { put(g, B(1.2, 0.25, 1.1), asiento, x, 1.42, 0.2); put(g, B(1.2, 1.1, 0.25), asiento, x, 1.95, 0.55).rotation.x = 0.12; });
    // parabrisas con marco y espejos
    const vidrio = new THREE.MeshStandardMaterial({color: 0x9fd0ff, transparent: true, opacity: 0.22, metalness: 0.9, roughness: 0.05});
    put(g, new THREE.PlaneGeometry(3.1, 1.28), vidrio, 0, 2.4, -1.6).rotation.x = 0.675;
    [-1, 1].forEach(s => { put(g, B(0.1, 1.3, 0.12), negro, s * 1.55, 2.4, -1.6).rotation.x = 0.675; });
    put(g, B(3.2, 0.08, 0.1), negro, 0, 2.9, -1.2);
    // spoiler, faros, luces traseras y luz roja bajo el auto
    put(g, B(3.2, 0.1, 0.8), pint, 0, 2.25, 3.7); [-1, 1].forEach(s => put(g, B(0.12, 0.6, 0.5), negro, s * 1.2, 1.95, 3.7));
    [-1, 1].forEach(s => { put(g, B(0.8, 0.25, 0.12), glow(0xfff2c8), s * 1.2, 1.5, -4.41); put(g, B(1.0, 0.2, 0.12), glow(0xff2a3a), s * 1.2, 1.5, 4.22); });
    put(g, B(3.0, 0.07, 0.1), glow(0xff2a3a), 0, 1.34, 4.22);
    put(g, new THREE.PlaneGeometry(3.9, 9.3), glow(ROJO, 0.4), 0, 0.04, 0).rotation.x = -Math.PI / 2;
    // ruedas
    const ruedas = {};
    [['fl', -1, -2.9], ['fr', 1, -2.9], ['rl', -1, 2.9], ['rr', 1, 2.9]].forEach(([n, s, z]) => { const r = rueda(); r.g.position.set(s * 1.85, 0.7, z); g.add(r.g); ruedas[n] = r; });
    // volante (justo frente al conductor)
    const col = new THREE.Group(); col.position.set(VOL.x, VOL.y, VOL.z); col.rotation.x = VOL.tilt; g.add(col);
    const volante = new THREE.Group(); col.add(volante);
    put(volante, new THREE.TorusGeometry(VOL.r, 0.07, 12, 32), mat(0x0a0a0c, 0.2, 0.6), 0, 0, 0);
    put(volante, B(1.3, 0.08, 0.06), mat(0x0a0a0c), 0, 0, 0); put(volante, B(0.08, 0.7, 0.06), mat(0x0a0a0c), 0, -0.35, 0);
    put(volante, B(0.12, 0.2, 0.1), glow(ROJO), 0, 0.72, 0);          // marca roja arriba (se nota el giro)

    // ===== Detalles exteriores =====
    const cromo = mat(0xb8bcc6, 0.9, 0.25), pt = new THREE.MeshBasicMaterial({map: placaTex(placa)});
    put(g, B(2.0, 0.4, 0.08), negro, 0, 1.05, -4.22);                                    // parrilla
    for (let i = 0; i < 5; i++) put(g, B(2.0, 0.03, 0.1), mat(0x4a4f5c, 0.8, 0.3), 0, 0.89 + i * 0.08, -4.25);
    put(g, B(3.5, 0.1, 0.6), negro, 0, 0.2, -4.35);                                      // spoiler delantero
    put(g, new THREE.PlaneGeometry(1.15, 0.575), pt, 0, 0.58, -4.225).rotation.y = Math.PI;   // placa delantera
    put(g, new THREE.PlaneGeometry(1.15, 0.575), pt, 0, 0.85, 4.215);                    // placa trasera
    const e1 = emblema(0.65); e1.position.set(0, 1.55, -4.405); e1.rotation.y = Math.PI; g.add(e1);   // KD en el cofre
    const e2 = emblema(0.8); e2.position.set(0, 1.6, 4.205); g.add(e2);                  // KD en la cajuela
    [-1, 1].forEach(s => {
      put(g, B(0.9, 0.05, 0.1), glow(0xcfe3ff), s * 1.2, 1.64, -4.41);                   // luces de día
      put(g, B(0.5, 0.03, 1.0), negro, s * 0.85, 1.71, -3.2);                            // tomas de aire del cofre
      put(g, B(0.04, 0.3, 0.9), negro, s * 1.81, 0.9, -2.2);                             // branquias laterales
      put(g, B(0.06, 0.06, 0.35), cromo, s * 1.83, 1.6, 0.5);                            // manijas de puerta
      put(g, B(0.3, 0.05, 0.05), negro, s * 1.7, 2.0, -1.75); put(g, B(0.3, 0.2, 0.14), pint, s * 1.95, 2.05, -1.75);   // espejos laterales
      const esc = new THREE.CylinderGeometry(0.16, 0.16, 0.5, 16); esc.rotateX(Math.PI / 2);                              // escapes
      put(g, esc, cromo, s * 0.8, 0.5, 4.3); const ci = new THREE.CylinderGeometry(0.11, 0.11, 0.52, 16); ci.rotateX(Math.PI / 2); put(g, ci, mat(0x050507), s * 0.8, 0.5, 4.31);
    });
    put(g, B(2.8, 0.18, 0.5), negro, 0, 0.3, 4.35);                                      // difusor

    // ===== Interior =====
    const tab = tablero();
    put(g, B(1.5, 0.45, 0.45), negro, -0.9, 2.12, -1.72);                                // cubierta del tablero
    put(g, new THREE.PlaneGeometry(1.3, 0.4875), new THREE.MeshBasicMaterial({map: tab.tex}), -0.9, 2.12, -1.49);   // instrumentos
    put(g, B(0.8, 0.56, 0.1), negro, 0.3, 2.15, -1.55);                                  // pantalla central
    put(g, new THREE.PlaneGeometry(0.74, 0.555), new THREE.MeshBasicMaterial({map: mapaTex()}), 0.3, 2.15, -1.495);
    put(g, B(0.7, 0.18, 0.06), negro, 0, 2.72, -1.3); put(g, B(0.05, 0.2, 0.05), negro, 0, 2.82, -1.25);   // espejo retrovisor
    put(g, B(0.5, 0.45, 2.3), negro, 0, 1.52, 0.05); put(g, B(0.5, 0.12, 0.7), asiento, 0, 1.8, 0.7);       // consola central y descansabrazos
    const palanca = new THREE.CylinderGeometry(0.05, 0.07, 0.4, 12); put(g, palanca, negro, 0, 1.95, -0.15);
    put(g, new THREE.SphereGeometry(0.1, 16, 12), cromo, 0, 2.2, -0.15);                 // palanca de cambios
    put(g, new THREE.CylinderGeometry(0.07, 0.07, 0.04, 16), glow(ROJO), 0.15, 1.76, -0.55);   // botón de encendido
    [-1.5, 0.95].forEach(x => { const v = new THREE.CylinderGeometry(0.13, 0.13, 0.05, 20); v.rotateX(Math.PI / 2);   // salidas de aire
      put(g, v, cromo, x, 1.68, -1.23); const v2 = new THREE.CylinderGeometry(0.09, 0.09, 0.06, 20); v2.rotateX(Math.PI / 2); put(g, v2, negro, x, 1.68, -1.22); });
    put(g, B(3.0, 0.04, 0.03), glow(ROJO), 0, 1.78, -1.25); put(g, B(3.2, 0.03, 0.03), mat(0xd6202f), 0, 1.9, -1.27);   // luz ambiental y costura roja
    [-0.9, 0.9].forEach(x => {                                                           // asientos con detalles
      put(g, B(0.7, 0.35, 0.22), asiento, x, 2.62, 0.58).rotation.x = 0.12;              // cabecera
      put(g, B(0.05, 0.95, 0.01), mat(0xd6202f), x, 1.95, 0.43).rotation.x = 0.12;       // costura roja
      [-1, 1].forEach(s => { put(g, B(0.16, 0.8, 0.3), asiento, x + s * 0.55, 1.85, 0.45); put(g, B(0.16, 0.28, 1.0), asiento, x + s * 0.5, 1.5, 0.2); });
    });
    [-1, 1].forEach(s => {                                                               // puertas por dentro
      put(g, B(0.1, 0.7, 2.6), negro, s * 1.45, 1.55, -0.35);
      put(g, B(0.22, 0.1, 1.2), asiento, s * 1.35, 1.94, 0.1);                           // descansabrazos
      const bocina = new THREE.CylinderGeometry(0.18, 0.18, 0.05, 20); bocina.rotateZ(Math.PI / 2); put(g, bocina, cromo, s * 1.41, 1.6, -0.7);
      put(g, B(0.03, 0.04, 2.4), glow(ROJO), s * 1.47, 1.72, -0.35);                     // luz ambiental
    });
    return {g, ruedas, volante, tablero: tab};
  }

  // ---------- Cámaras ----------
  // Cada toma coloca la cámara (c) en el instante t. El auto está en el origen mirando hacia -z; el conductor está en x = -0.9.
  const TOMAS = {
    persecucion: (t, c) => { c.fov = 50; c.position.set(Math.sin(t * 0.4) * 2.5, 4.6 + Math.sin(t * 0.7) * 0.3, 11.5); c.lookAt(0, 2.2, -5); },
    primera:     (t, c) => { c.fov = 78; c.position.set(-0.9 + Math.sin(t * 9) * 0.015, 2.98 + Math.sin(t * 11) * 0.02, -0.1); c.lookAt(-0.9 + steer(t) * 1.5, 2.55, -14); },
    conductor:   (t, c) => { c.fov = 42; c.position.set(-5.2 + Math.sin(t * 0.6) * 0.6, 3.6, -5.8 + Math.sin(t * 0.5) * 0.8); c.lookAt(-0.9, 2.8, -0.2); },
    frontal:     (t, c) => { c.fov = 44; c.position.set(0.8, 2.8, -10 + Math.sin(t * 0.5)); c.lookAt(-0.9, 2.8, 0); },
    lateral:     (t, c) => { c.fov = 55; c.position.set(-17, 2.6 + Math.sin(t * 0.5) * 0.3, Math.sin(t * 0.4) * 1.5); c.lookAt(0, 1.8, 0); },
    dron:        (t, c) => { const a = t * 0.35; c.fov = 50; c.position.set(Math.sin(a) * 9, 24, 8 + Math.cos(a) * 9); c.lookAt(0, 0, -6); },
    tablero:     (t, c) => { c.fov = 45; c.position.set(-0.9 + Math.sin(t * 0.8) * 0.15, 2.5, -0.45); c.lookAt(-0.9, 2.12, -1.49); },
    trasera:     (t, c) => { c.fov = 48; c.position.set(0.5 + Math.sin(t * 0.6) * 0.3, 1.1, 6.6); c.lookAt(0, 0.9, 4.2); },
    capo:        (t, c) => { c.fov = 70; c.position.set(0.3, 0.85, -4.9); c.lookAt(0, 1.7, -40); },
    rueda:       (t, c) => { c.fov = 55; c.position.set(-3.6, 0.6, -4.6); c.lookAt(-1.85, 0.75, -2.9); },
    orbita:      (t, c) => { const a = t * 0.6; c.fov = 42; c.position.set(Math.sin(a) * 13, 4.5, Math.cos(a) * 13); c.lookAt(0, 2, 0); }
  };
  // Cortes automáticos: [segundo, toma]
  const AUTO = [[0, 'persecucion'], [3, 'conductor'], [6, 'primera'], [8, 'tablero'], [9.8, 'frontal'], [11.2, 'trasera'], [12.6, 'lateral'], [15, 'dron'], [17.5, 'persecucion']];

  const OPCIONES = [['auto', 'Automática (cortes)'], ['persecucion', 'Persecución'], ['primera', 'Primera persona'], ['conductor', 'Al conductor (3/4)'],
                    ['frontal', 'De frente al conductor'], ['lateral', 'Lateral'], ['dron', 'Dron (desde arriba)'], ['tablero', 'Tablero (detalle)'], ['trasera', 'Trasera y placa'], ['capo', 'Cofre (bajo)'], ['rueda', 'Rueda'], ['orbita', 'Órbita']];

  let mundo, tramos, trafico, rayas, deport, fovAnterior, ultimoTablero;

  KD.scenes.conduccion = {
    title: 'KD conduciendo',
    duration: 20,
    background: 0x0b1226,
    fog: [40, 220],                    // la ciudad lejana se pierde en la neblina
    ownBackground: true,               // ignora el menú Fondo: esta escena trae su propia ciudad
    hideFloor: true,
    pop: false,
    sway: 0.2,                         // el conductor casi no se balancea (así las manos no se despegan del volante ni de la puerta)
    fields: CAMPOS,
    selects: [{id: 'camara', label: 'Cámara', value: 'auto', options: OPCIONES}],
    timeline: [
      {at: 0.01, gesture: 'conducir', dur: 20},
      {at: 3.3, gesture: 'mirarIzq', dur: 2.4},        // gira la cabeza hacia la cámara lateral
      {at: 12.6, gesture: 'mirarIzq', dur: 2.2}
    ],

    setup(S) {
      semilla = 7; fovAnterior = 0; ultimoTablero = -1;
      S.camera.far = 600; S.camera.updateProjectionMatrix();         // la ciudad llega muy lejos: la cámara debe ver más allá de lo normal
      // iluminación de noche
      const Lz = S.lights; Lz.amb.intensity = 0.3; Lz.key.color.set(0x9db4ff); Lz.key.intensity = 0.6; Lz.back.intensity = 1.6;
      // el conductor va sentado: más chico, de espaldas al giro base y dentro del auto
      Object.assign(S.rig.base, {x: -0.9, y: 0.15, z: 0, yaw: Math.PI, scale: 0.7});

      mundo = new THREE.Group(); S.props.add(mundo);
      // piso fijo: terreno, calle y aceras
      put(mundo, B(300, 0.2, 640), mat(0x0b0d12, 0.1, 0.9), 0, -0.2, -190);
      put(mundo, B(CAMINO * 2, 0.2, 560), mat(0x14161c, 0.5, 0.4), 0, -0.1, -190);
      [-1, 1].forEach(s => { put(mundo, B(ACERA, 0.3, 560), mat(0x2a2d36, 0.1, 0.8), s * (CAMINO + ACERA / 2), 0.05, -190);
                             put(mundo, B(0.25, 0.02, 560), glow(0xf2f2f2), s * (CAMINO - 0.6), 0.02, -190); });
      // luna y estrellas (fijas, no les afecta la neblina)
      put(mundo, new THREE.CircleGeometry(12, 32), new THREE.MeshBasicMaterial({color: 0xdfe8ff, fog: false}), 30, 70, -330);
      const pos = []; for (let i = 0; i < 180; i++) { const a = rnd() * 6.283, r = 300 + rnd() * 40; pos.push(Math.cos(a) * r, 40 + rnd() * 160, -Math.abs(Math.sin(a)) * r - 40); }
      const geoE = new THREE.BufferGeometry(); geoE.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      mundo.add(new THREE.Points(geoE, new THREE.PointsMaterial({color: 0xffffff, size: 1.6, fog: false})));
      // tramos de ciudad
      const texs = [texEdificio(), texEdificio(), texEdificio(), texEdificio()];
      tramos = []; for (let k = 0; k < N; k++) { const t = tramo(k, texs); mundo.add(t); tramos.push(t); }
      // otros autos
      trafico = [[-6, -1, 34, -90, 0x2a6df4], [-6, -1, 30, -260, 0xf2f2f2], [6, 1, 40, -150, 0xffc107], [6, 1, 38, -330, 0x7a5cff], [12, 1, 45, -60, 0x2ecc71]]
        .map(([x, dir, v, z0, color]) => { const m = otroAuto(color, dir); m.position.x = x; mundo.add(m); return {m, u0: z0 + 460, rel: dir < 0 ? VEL - v : VEL + v}; });
      // líneas de velocidad
      rayas = []; for (let i = 0; i < 30; i++) { const m = put(mundo, B(0.04, 0.04, 6), glow(0xcfe3ff, 0.45), (rnd() - 0.5) * 28, 0.5 + rnd() * 9, 0); rayas.push({m, u0: rnd() * 200}); }
      // el deportivo (no se mueve con el mundo)
      deport = deportivo(String(KD.fields.get(S.sceneName, CAMPOS[0])).toUpperCase()); S.props.add(deport.g);
    },

    update(t, S) {
      const dist = VEL * t, st = steer(t);
      tramos.forEach((g, k) => { g.position.z = -((N - 1) * L) + ((k * L + dist) % (N * L)); });
      trafico.forEach(a => { a.m.position.z = ((a.u0 + a.rel * t) % 520) - 460; });
      rayas.forEach(r => { r.m.position.z = -160 + ((r.u0 + dist * 1.4) % 200); });
      mundo.rotation.y = st * 0.03;                                     // la calle gira un poco con el volante
      // ruedas, volante y vibración del auto
      const spin = -dist / 0.7;
      Object.values(deport.ruedas).forEach(r => { r.giro.rotation.x = spin; });
      deport.ruedas.fl.g.rotation.y = deport.ruedas.fr.g.rotation.y = -st * 0.4;
      deport.volante.rotation.z = -st * GIRO;
      const dt10 = Math.floor(t * 10); if (dt10 !== ultimoTablero) { ultimoTablero = dt10; deport.tablero.dibujar(t); }       // los instrumentos se mueven
      const vib = Math.sin(t * 37) * 0.012 + Math.sin(t * 5) * 0.02;
      deport.g.position.y = vib; deport.g.rotation.z = st * 0.02; S.rig.base.y = 0.15 + vib;
    },

    camera(t, cam, S) {
      const sel = S.opt('camara') || 'auto';
      let nombre = sel;
      if (sel === 'auto') AUTO.forEach(([desde, toma]) => { if (t >= desde) nombre = toma; });
      TOMAS[nombre](t, cam);
      S.rig.head.visible = nombre !== 'primera';                        // en primera persona no se ve la cabeza por dentro
      if (cam.fov !== fovAnterior) { fovAnterior = cam.fov; cam.updateProjectionMatrix(); }
    }
  };
})();