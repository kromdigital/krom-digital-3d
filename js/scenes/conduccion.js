// ESCENA: KD conduciendo un deportivo por una ciudad de noche (versión 2: física, alta resolución y más cámaras).
// El auto se queda quieto en el centro y la ciudad se mueve hacia atrás (así nunca se acaba el camino).
// El auto avanza hacia -z. El conductor va a la izquierda (x = -0.9).
//
// NOVEDADES
//  · Suspensión real: chasis con resortes (sube/baja, cabecea y se ladea) que reacciona a baches, juntas del pavimento,
//    curvas y aceleraciones. Las ruedas se mueven con la suspensión y el conductor, la cámara interior y el péndulo del retrovisor lo sienten.
//  · Partículas con física: chispas y flamas del escape, rocío de las llantas, lluvia (casilla "Lluvia") y chispas al rascar en un bache.
//  · Ciudad detallada: fachadas en 3 estilos, locales con neón, cruces con semáforos, árboles, paraderos, espectaculares de KROM DIGITAL,
//    pórtico de carretera, balizas parpadeantes, skyline lejano, cielo, luna con halo y un avión.
//  · Auto: carrocería redondeada, arcos de rueda, rines con frenos, faros con haz de luz real, escapes, tráfico con autos, taxi, camión y autobús.
//  · 20 cámaras, con cortes automáticos.
//  · La ciudad se conserva delante Y detrás del auto (ATRAS), con horizonte también atrás, para que las cámaras que miran hacia atrás no vean el fondo cortado.
//  · Copiloto opcional (casilla "Copiloto"): personaje estilo Mii sentado a la derecha, con expresiones y guion propio (js/character/copiloto.js).
(function () {
  const ROJO = KD.config.TIE, ROJO_S = '#d6202f';
  const VEL = 60;                      // unidades por segundo que pasa la ciudad (≈ 110 km/h)
  const L = 40, N = 12;                // largo de cada tramo de ciudad y cantidad de tramos (480 unidades en total)
  const ATRAS = 240;                   // unidades de ciudad que se conservan DETRÁS del auto (el resto va delante). Las cámaras que miran hacia atrás la ven; lo lejano lo tapa la neblina (220)
  const CAMINO = 15, ACERA = 4.5;      // medio ancho de la calle y ancho de la acera
  const steer = t => Math.sin(t * 0.7) * 0.5 + Math.sin(t * 1.9) * 0.1;   // giro del volante (se repite igual en cada grabación)
  KD.steer = steer;                    // los gestos lo usan para mover los brazos
  const GIRO = 0.8;                    // cuánto gira el volante por cada unidad de steer (si lo subes mucho, la mano ya no alcanza el aro)
  const VOL = {x: -0.9, y: 2.1, z: -0.95, tilt: -0.5, r: 0.72};           // centro, inclinación y radio del volante

  // Estado del chasis (lo calcula update() y lo leen los gestos y la cámara): y = altura, p = cabeceo (+ = nariz arriba), r = alabeo (+ = lado derecho arriba)
  const chas = KD.chasis = {y: 0, vy: 0, p: 0, vp: 0, r: 0, vr: 0, ax: 0, ay: 0};
  // Punto del aro donde la mano derecha del conductor agarra el volante (a las 3 en punto, girado con el volante); sigue el movimiento del chasis
  KD.agarre = t => { const a = -steer(t) * GIRO, py = VOL.r * Math.sin(a), x = VOL.x + VOL.r * Math.cos(a), y = VOL.y + py * Math.cos(VOL.tilt), z = VOL.z + py * Math.sin(VOL.tilt);
    return {x, y: y + chas.y - z * chas.p + x * chas.r, z}; };
  KD.apoyo = {x: -1.66, z: -1.15, get y() { return 2.03 + chas.y + 1.15 * chas.p - 1.66 * chas.r; }};   // donde descansa la mano izquierda sobre la puerta
  const CAMPOS = [{id: 'placa', label: 'Placa', value: 'KD-001'}];

  // ---------- Utilidades ----------
  const mat = (c, m = 0.2, r = 0.7) => new THREE.MeshStandardMaterial({color: c, metalness: m, roughness: r});
  const glow = (c, op) => new THREE.MeshBasicMaterial(op ? {color: c, transparent: true, opacity: op} : {color: c});
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const put = (padre, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); padre.add(o); return o; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function rbox(w, h, d, b = 0.1) {    // caja con bordes redondeados (carrocería)
    b = Math.min(b, w / 2.01, h / 2.01, d / 2.01);
    const x = (w - 2 * b) / 2, y = (h - 2 * b) / 2, s = new THREE.Shape();
    s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, {depth: Math.max(0.001, d - 2 * b), bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 4});
    geo.translate(0, 0, -(d - 2 * b) / 2); return geo;
  }
  let semilla = 7;
  const rnd = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;     // aleatorio que se repite igual
  const semillado = s => { let a = s; return () => (a = (a * 16807) % 2147483647) / 2147483647; };
  let ANI = 1;                                                                     // anisotropía: texturas nítidas en ángulos rasantes
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const tx = c => { const t = new THREE.CanvasTexture(c); t.anisotropy = ANI; return t; };
  const CACHE = {}; const una = (k, fn) => CACHE[k] || (CACHE[k] = fn());          // las texturas se dibujan una sola vez

  // Brillo suave (halos de luz, charcos de luz, puntos redondos)
  const texBrillo = () => una('brillo', () => { const c = cv(128, 128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return tx(c); });
  const HALOS = {};
  const halo = (color, size, op = 0.9, fog = true) => {
    const k = color + '|' + op + '|' + fog;
    HALOS[k] = HALOS[k] || new THREE.SpriteMaterial({map: texBrillo(), color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog});
    const s = new THREE.Sprite(HALOS[k]); s.scale.set(size, size, 1); return s;
  };
  let poolMat, hazMat, baliza, balizaHalo;
  function haz(len, rad) {             // haz de luz de unos faros (cono transparente que sale hacia -z)
    const geo = new THREE.ConeGeometry(rad, len, 20, 1, true); geo.translate(0, -len / 2, 0); geo.rotateX(Math.PI / 2);
    return new THREE.Mesh(geo, hazMat);
  }

  // ---------- Texturas ----------
  function texEdificio(seed, estilo) {   // fachada oscura con ventanas (0 = clásica, 1 = muro cortina, 2 = columnas)
    const r = semillado(seed), c = cv(256, 512), g = c.getContext('2d');
    const f = g.createLinearGradient(0, 0, 0, 512); f.addColorStop(0, '#0b0f18'); f.addColorStop(1, '#161c2b'); g.fillStyle = f; g.fillRect(0, 0, 256, 512);
    const cols = estilo === 1 ? 4 : 8, rows = estilo === 1 ? 32 : 20, cw = 256 / cols, ch = 512 / rows, luz = ['#ffd98a', '#ffe9b8', '#ffcf7a', '#9fd0ff', '#ffb27a'];
    for (let y = 0; y < rows; y++) {
      const piso = estilo === 1 ? r() < 0.55 : false;
      for (let x = 0; x < cols; x++) {
        const on = estilo === 1 ? piso && r() < 0.92 : r() < 0.42;
        const wx = x * cw + (estilo === 1 ? 2 : cw * 0.18), wy = y * ch + ch * 0.2, ww = estilo === 1 ? cw - 4 : cw * 0.64, wh = ch * 0.6;
        if (on) { const col = luz[Math.floor(r() * luz.length)]; g.shadowColor = col; g.shadowBlur = 8; g.fillStyle = col; g.fillRect(wx, wy, ww, wh); g.shadowBlur = 0;
                  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(wx, wy, ww, wh * (0.1 + r() * 0.35)); }          // persiana a medio bajar
        else { g.fillStyle = '#1a2233'; g.fillRect(wx, wy, ww, wh); g.fillStyle = 'rgba(120,160,255,0.08)'; g.fillRect(wx, wy, ww, wh * 0.4); }   // vidrio apagado con reflejo
      }
      g.fillStyle = '#06080d'; g.fillRect(0, y * ch + ch * 0.88, 256, ch * 0.12);                                // losa entre pisos
    }
    if (estilo === 2) { g.fillStyle = '#06080d'; for (let x = 0; x <= cols; x++) g.fillRect(x * cw - 2, 0, 4, 512); }
    return tx(c);
  }
  function texTiendas(seed) {          // planta baja: locales con vitrinas y letreros de neón
    const r = semillado(seed), c = cv(512, 96), g = c.getContext('2d');
    const nombres = ['CAFE', 'PIZZA', 'FARMACIA', 'BAR', 'TACOS', 'MODA', '24 HRS', 'KD', 'HOTEL', 'SUSHI'], neon = ['#ff3b5c', '#35d8ff', '#ffd23b', '#6bff8a', '#ff8a3b', '#c06bff'];
    g.fillStyle = '#080a10'; g.fillRect(0, 0, 512, 96);
    for (let i = 0; i < 3; i++) {
      const x0 = i * 170 + 4, col = neon[Math.floor(r() * neon.length)], nom = nombres[Math.floor(r() * nombres.length)];
      const v = g.createLinearGradient(0, 30, 0, 96); v.addColorStop(0, '#ffdca0'); v.addColorStop(1, '#8a5a30'); g.fillStyle = v; g.fillRect(x0, 34, 160, 62);        // vitrina iluminada
      g.fillStyle = 'rgba(0,0,0,0.45)'; for (let k = 0; k < 4; k++) g.fillRect(x0 + 10 + k * 38, 52, 22, 44);                                                           // siluetas dentro
      g.fillStyle = col; g.fillRect(x0, 28, 160, 6);                                                                                                                       // toldo
      g.shadowColor = col; g.shadowBlur = 14; g.fillStyle = '#fff'; g.font = '900 24px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(nom, x0 + 80, 14); g.shadowBlur = 0;
    }
    return tx(c);
  }
  function texValla() {                // espectacular de la marca
    const c = cv(1024, 512), g = c.getContext('2d'), f = g.createLinearGradient(0, 0, 1024, 512); f.addColorStop(0, '#0a1a3a'); f.addColorStop(1, '#050507'); g.fillStyle = f; g.fillRect(0, 0, 1024, 512);
    g.strokeStyle = ROJO_S; g.lineWidth = 14; g.strokeRect(10, 10, 1004, 492);
    g.fillStyle = '#050507'; g.beginPath(); g.arc(200, 256, 130, 0, 6.2832); g.fill(); g.strokeStyle = ROJO_S; g.lineWidth = 14; g.beginPath(); g.arc(200, 256, 122, 0, 6.2832); g.stroke();
    g.fillStyle = ROJO_S; g.font = 'italic 900 120px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('KD', 200, 262);
    g.textAlign = 'left'; g.fillStyle = ROJO_S; g.font = '900 110px "Arial Black", Arial, sans-serif'; g.fillText('KROM', 380, 190); g.fillStyle = '#fff'; g.fillText('DIGITAL', 380, 310);
    g.fillStyle = '#b8bcc6'; g.font = '600 46px Arial, sans-serif'; g.fillText('Marketing que se nota', 384, 412);
    return tx(c);
  }
  function texCartel() {               // letrero verde de carretera
    const c = cv(1024, 256), g = c.getContext('2d'); g.fillStyle = '#0b6b3a'; g.fillRect(0, 0, 1024, 256);
    g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(10, 10, 1004, 236);
    g.fillStyle = '#fff'; g.font = '900 78px Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('KROM DIGITAL', 50, 100);
    g.font = '700 54px Arial, sans-serif'; g.fillText('Centro  ·  8 km', 50, 190);
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(900, 40); g.lineTo(980, 130); g.lineTo(930, 130); g.lineTo(930, 220); g.lineTo(870, 220); g.lineTo(870, 130); g.lineTo(820, 130); g.closePath(); g.fill();
    return tx(c);
  }
  function texAsfalto() {              // asfalto con grano, parches y grietas (se desplaza para dar sensación de velocidad)
    const r = semillado(11), c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#6f7380'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4200; i++) { const v = 90 + Math.floor(r() * 90); g.fillStyle = `rgb(${v},${v},${v + 8})`; g.fillRect(r() * 256, r() * 256, 1 + r() * 1.6, 1 + r() * 1.6); }
    g.fillStyle = 'rgba(0,0,0,0.18)'; for (let i = 0; i < 6; i++) g.fillRect(r() * 200, r() * 200, 30 + r() * 50, 20 + r() * 40);
    g.strokeStyle = 'rgba(20,20,26,0.8)'; g.lineWidth = 1.2; for (let i = 0; i < 4; i++) { g.beginPath(); let x = r() * 256, y = r() * 256; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 30; y += (r() - 0.3) * 24; g.lineTo(x, y); } g.stroke(); }
    const t = tx(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function texAcera() {                // baldosas
    const c = cv(128, 128), g = c.getContext('2d'); g.fillStyle = '#7d8190'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#2a2d38'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128);
    const r = semillado(5); for (let i = 0; i < 700; i++) { const v = 110 + Math.floor(r() * 50); g.fillStyle = `rgb(${v},${v},${v + 6})`; g.fillRect(r() * 128, r() * 128, 2, 2); }
    const t = tx(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function texCielo() {                // degradado: cenit oscuro, horizonte con el resplandor de la ciudad
    const c = cv(8, 512), g = c.getContext('2d'), f = g.createLinearGradient(0, 0, 0, 512);
    [[0, '#02040a'], [0.3, '#07102a'], [0.42, '#16255a'], [0.48, '#4a3a6c'], [0.5, '#7a4a62'], [0.52, '#0b1226'], [1, '#0b1226']].forEach(([p, col]) => f.addColorStop(p, col));
    g.fillStyle = f; g.fillRect(0, 0, 8, 512); return tx(c);
  }
  function texSkyline(seed, claro) {   // siluetas de la ciudad lejana con ventanitas
    const r = semillado(seed), c = cv(2048, 256), g = c.getContext('2d'); let x = 0;
    while (x < 2048) {
      const w = 30 + r() * 70, h = 40 + r() * 170 * (r() < 0.2 ? 1.5 : 1);
      g.fillStyle = claro ? '#101a38' : '#080e22'; g.fillRect(x, 256 - h, w, h);
      if (r() < 0.25) g.fillRect(x + w / 2 - 1.5, 256 - h - 30, 3, 30);
      for (let i = 0; i < h * w / 240; i++) { g.fillStyle = r() < 0.7 ? '#ffd98a' : '#9fd0ff'; g.globalAlpha = 0.35 + r() * 0.5; g.fillRect(x + 3 + r() * (w - 6), 256 - h + 4 + r() * (h - 8), 2, 3); }
      g.globalAlpha = 1; x += w + 2 + r() * 8;
    }
    return tx(c);
  }
  function placaTex(texto) {           // placa con franja roja de marca
    const c = cv(512, 256), g = c.getContext('2d'); g.scale(2, 2);
    g.fillStyle = '#f2f2f0'; g.fillRect(0, 0, 256, 128);
    g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(5, 5, 246, 118);
    g.fillStyle = ROJO_S; g.fillRect(8, 8, 240, 26);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#fff'; g.font = '700 20px Arial, sans-serif'; g.fillText('KROM DIGITAL', 128, 21);
    let px = 66; g.font = `900 ${px}px "Arial Black", Arial, sans-serif`;
    const w = g.measureText(texto).width; if (w > 216) { px = Math.floor(px * 216 / w); g.font = `900 ${px}px "Arial Black", Arial, sans-serif`; }
    g.fillStyle = '#111'; g.fillText(texto, 128, 76);
    g.fillStyle = '#555'; g.font = '600 14px Arial, sans-serif'; g.fillText('MARKETING 3D', 128, 111);
    return tx(c);
  }
  function tablero() {                 // instrumentos: velocímetro, tacómetro y velocidad digital (se anima)
    const c = cv(1024, 384), g = c.getContext('2d'), tex = tx(c);
    const reloj = (cx, cy, r, v, txt) => {
      g.lineWidth = 8; g.strokeStyle = '#2a2f3d'; g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.25); g.stroke();
      g.strokeStyle = ROJO_S; g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * v)); g.stroke();
      g.lineWidth = 2; g.strokeStyle = '#9aa3b5';
      for (let i = 0; i <= 10; i++) { const a = Math.PI * (0.75 + 1.5 * i / 10); g.beginPath(); g.moveTo(cx + Math.cos(a) * (r - 16), cy + Math.sin(a) * (r - 16)); g.lineTo(cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6)); g.stroke(); }
      const a = Math.PI * (0.75 + 1.5 * v); g.lineWidth = 4; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * (r - 20), cy + Math.sin(a) * (r - 20)); g.stroke();
      g.fillStyle = '#9aa3b5'; g.font = '700 16px Arial, sans-serif'; g.textAlign = 'center'; g.fillText(txt, cx, cy + r * 0.66);
    };
    const dibujar = t => {
      g.setTransform(2, 0, 0, 2, 0, 0);
      g.fillStyle = '#05060a'; g.fillRect(0, 0, 512, 192);
      const kmh = 108 + Math.sin(t * 1.3) * 4 + chas.ax * 2.2, rpm = 0.52 + Math.sin(t * 2.1) * 0.05 + Math.sin(t * 7) * 0.01 + chas.ax * 0.02;
      reloj(120, 100, 78, clamp(kmh / 260, 0, 1), 'km/h'); reloj(392, 100, 78, clamp(rpm, 0, 1), 'x1000 rpm');
      g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '900 54px Arial, sans-serif'; g.fillText(String(Math.round(kmh)), 256, 105);
      g.fillStyle = '#9aa3b5'; g.font = '600 18px Arial, sans-serif'; g.fillText('km/h', 256, 132);
      g.fillStyle = ROJO_S; g.font = '900 28px Arial, sans-serif'; g.fillText('D', 256, 168);
      tex.needsUpdate = true;
    };
    dibujar(0);
    return {tex, dibujar};
  }
  function mapaTex() {                 // pantalla central: navegación
    const c = cv(512, 384), g = c.getContext('2d'); g.scale(2, 2);
    g.fillStyle = '#0d1420'; g.fillRect(0, 0, 256, 192);
    g.strokeStyle = '#1c2740'; g.lineWidth = 2;
    for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 192); g.stroke(); g.beginPath(); g.moveTo(0, i * 32); g.lineTo(256, i * 32); g.stroke(); }
    g.strokeStyle = '#2a3b63'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 120); g.lineTo(256, 70); g.stroke(); g.beginPath(); g.moveTo(90, 0); g.lineTo(150, 192); g.stroke();
    g.strokeStyle = ROJO_S; g.lineWidth = 6; g.beginPath(); g.moveTo(30, 185); g.lineTo(100, 110); g.lineTo(190, 85); g.lineTo(225, 40); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(225, 28); g.lineTo(238, 52); g.lineTo(212, 52); g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, 0, 256, 26); g.fillRect(0, 166, 256, 26);
    g.fillStyle = ROJO_S; g.font = '900 16px Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('KD NAV', 10, 13);
    g.fillStyle = '#fff'; g.font = '700 15px Arial, sans-serif'; g.fillText('12 min · 8.4 km', 10, 179);
    return tx(c);
  }

  // ---------- Ciudad ----------
  function edificio(g, lado, zc, texs, conTienda, k) {
    const w = 9 + rnd() * 5, h = 20 + rnd() * 55, d = 14 + rnd() * 2.5, z = zc + (rnd() - 0.5) * 1.2, x = lado * (CAMINO + ACERA + w / 2);
    const t = texs.edif[Math.floor(rnd() * texs.edif.length)].clone(); t.needsUpdate = true;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(Math.max(1, Math.round(d / 9)), Math.max(1, Math.round(h / 18)));
    const tinte = [0xffffff, 0xcfe0ff, 0xffe6c8][Math.floor(rnd() * 3)];
    put(g, B(w, h, d), new THREE.MeshStandardMaterial({color: 0xffffff, map: t, emissive: tinte, emissiveMap: t, emissiveIntensity: 0.85, roughness: 0.9}), x, h / 2, z);
    const hc = 2 + rnd() * 4, oscuro = mat(0x10131c, 0.3, 0.7);
    put(g, B(w * 0.7, hc, d * 0.7), oscuro, x, h + hc / 2, z);                                        // remate escalonado
    put(g, B(2.2, 1.2, 2.2), oscuro, x + (rnd() - 0.5) * 2, h + hc + 0.6, z + (rnd() - 0.5) * 4);         // equipo de azotea
    if (rnd() < 0.5) { const tq = put(g, new THREE.CylinderGeometry(1, 1, 1.8, 12), mat(0x2a2f3a), x - 1.5, h + hc + 0.9, z + 2); tq.castShadow = false; }
    if (rnd() < 0.65) { put(g, B(0.14, 7, 0.14), oscuro, x, h + hc + 3.5, z); const b = put(g, new THREE.SphereGeometry(0.22, 8, 6), baliza, x, h + hc + 7, z);   // antena con baliza roja
                        const hh = new THREE.Sprite(balizaHalo); hh.scale.set(3, 3, 1); hh.position.set(x, h + hc + 7, z); g.add(hh); }
    if (conTienda) { const p = put(g, new THREE.PlaneGeometry(d * 0.95, 3.4), new THREE.MeshBasicMaterial({map: texs.tiendas[Math.floor(rnd() * texs.tiendas.length)], transparent: true}), lado * (CAMINO + ACERA) - lado * 0.04, 1.8, z);
                     p.rotation.y = -lado * Math.PI / 2; }                                                // locales: neón al nivel de la calle
    if (k % 3 === 0) put(g, B(0.2, 0.5, d * 0.8), glow(ROJO), lado * (CAMINO + ACERA) - lado * 0.1, 7, z);  // tira de neón rojo
  }

  function tramo(k, texs) {            // un tramo de 40 unidades: edificios, postes, rayas, árboles, cruces, espectaculares...
    const g = new THREE.Group(), cruce = k % 4 === 1;
    [-1, 1].forEach(lado => {
      [-10, 10].forEach((zc, j) => {
        const hayCalle = cruce && j === 1;
        if (!hayCalle) edificio(g, lado, zc, texs, true, k + j);
        if (!hayCalle && rnd() < 0.75) {                                                                  // árbol de la acera
          const x = lado * (CAMINO + 2.4), zz = zc + (rnd() - 0.5) * 6;
          put(g, new THREE.CylinderGeometry(0.15, 0.2, 2.6, 8), mat(0x2b1d14), x, 1.3, zz);
          const fol = mat(0x1d5a34, 0, 0.9); fol.emissive = new THREE.Color(0x07180e);
          put(g, new THREE.SphereGeometry(1.25, 10, 8), fol, x, 3.2, zz); put(g, new THREE.SphereGeometry(0.9, 10, 8), fol, x + 0.5, 4.0, zz + 0.3);
        }
      });
      // edificios lejanos (rellenan los huecos de los cruces y dan profundidad)
      for (let q = 0; q < 2; q++) {
        const w = 12 + rnd() * 8, h = 40 + rnd() * 70, x = lado * (CAMINO + ACERA + 34 + rnd() * 26), z = (q - 0.5) * 24 + (rnd() - 0.5) * 6;
        const t = texs.edif[Math.floor(rnd() * texs.edif.length)].clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, Math.max(2, Math.round(h / 18)));
        put(g, B(w, h, 16), new THREE.MeshStandardMaterial({color: 0xffffff, map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.8, roughness: 0.9}), x, h / 2, z);
      }
      [0, -20].forEach(zz => {                                                                            // postes de luz con halo y charco de luz
        const px = lado * (CAMINO + 0.6);
        put(g, B(0.25, 9, 0.25), mat(0x20242d), px, 4.5, zz);
        put(g, B(2.2, 0.2, 0.25), mat(0x20242d), px - lado, 9, zz);
        put(g, B(1.4, 0.22, 0.6), glow(0xffe2b8), px - lado * 1.9, 8.85, zz);
        const h = halo(0xffd9a0, 5); h.position.set(px - lado * 1.9, 8.7, zz); g.add(h);
        put(g, new THREE.PlaneGeometry(10, 10), poolMat, px - lado * 1.9, 0.03, zz).rotation.x = -Math.PI / 2;
      });
      if (k % 4 === 0 && lado === 1) {                                                                    // paradero de autobús con anuncio iluminado
        const x = CAMINO + 2.6, m = mat(0x20242d);
        put(g, B(1.8, 0.12, 5.4), m, x, 3.1, 6); [-2.4, 2.4].forEach(dz => put(g, B(0.12, 3.1, 0.12), m, x + 0.8, 1.55, 6 + dz));
        put(g, B(0.05, 2.5, 5), glow(0x9fd0ff, 0.35), x + 0.9, 1.6, 6);
        put(g, new THREE.PlaneGeometry(2.4, 1.4), new THREE.MeshBasicMaterial({map: texs.valla}), x + 0.84, 1.7, 8.2).rotation.y = -Math.PI / 2;
        put(g, B(2.2, 0.08, 0.5), mat(0x3a3f4c), x, 0.55, 6);
      }
    });
    if (cruce) {                                                                                          // cruce: calle perpendicular, cebra y semáforos
      const asf = mat(0x14161c, 0.5, 0.4);
      [-1, 1].forEach(s => put(g, new THREE.PlaneGeometry(70, 16), asf, s * (CAMINO + 35), 0.215, 10).rotation.x = -Math.PI / 2);
      for (let x = -13; x <= 13; x += 1.7) put(g, B(0.8, 0.02, 3), glow(0xf2f2f2), x, 0.03, 0.2);
      for (let x = -66; x < 66; x += 8) if (Math.abs(x) > CAMINO) put(g, B(3, 0.02, 0.25), glow(0xffc83a), x, 0.23, 10);
      [-1, 1].forEach(lado => {
        const px = lado * (CAMINO + 0.5), pz = -1.5, m = mat(0x20242d);
        put(g, B(0.22, 6, 0.22), m, px, 3, pz); put(g, B(6, 0.2, 0.2), m, px - lado * 3, 6, pz);
        put(g, B(0.5, 1.4, 0.4), mat(0x0a0a0c), px - lado * 5.5, 5.8, pz);
        [[0xff2a3a, 6.3, 0.35], [0xffc83a, 5.8, 0.35], [0x3aff7a, 5.3, 1]].forEach(([c, y, op]) => { put(g, new THREE.SphereGeometry(0.17, 10, 8), glow(c, op < 1 ? op : 0), px - lado * 5.5, y, pz + 0.22);
          if (op === 1) { const h = halo(c, 3); h.position.set(px - lado * 5.5, y, pz + 0.3); g.add(h); } });
      });
    }
    if (k % 4 === 3) {                                                                                    // espectacular de KROM DIGITAL sobre postes
      const lado = k % 8 === 3 ? 1 : -1, x = lado * (CAMINO + 2.6), m = mat(0x20242d);
      put(g, B(0.4, 12, 0.4), m, x, 6, 0);
      const v = new THREE.Group(); v.position.set(x, 13.6, 0); v.rotation.y = -0.5 * lado; g.add(v);
      put(v, B(10.6, 5.6, 0.4), mat(0x050507, 0.5, 0.3), 0, 0, -0.06); put(v, new THREE.PlaneGeometry(10, 5), new THREE.MeshBasicMaterial({map: texs.valla}), 0, 0, 0.16);
      put(v, B(10.8, 0.15, 0.2), glow(ROJO), 0, 2.85, 0.1); put(v, B(10.8, 0.15, 0.2), glow(ROJO), 0, -2.85, 0.1);
    }
    if (k % 6 === 2) {                                                                                    // pórtico de carretera con letrero verde
      const m = mat(0x8a909c, 0.6, 0.4);
      [-1, 1].forEach(s => put(g, B(0.5, 9.5, 0.5), m, s * (CAMINO - 0.5), 4.75, -3));
      put(g, B(CAMINO * 2, 0.6, 0.6), m, 0, 9.4, -3);
      put(g, B(11.4, 3.3, 0.2), mat(0x0a3a22), 0, 7.6, -3.1); put(g, new THREE.PlaneGeometry(11, 2.75), new THREE.MeshBasicMaterial({map: texs.cartel}), 0, 7.6, -2.98);
      put(g, B(11.4, 0.1, 0.3), glow(0xe8fff0), 0, 9.1, -2.8);
    }
    [-5, -25].forEach(zz => { put(g, B(0.3, 0.02, 8), glow(0xf2f2f2), -3, 0.02, zz); put(g, B(0.3, 0.02, 8), glow(0xf2f2f2), 9, 0.02, zz); });   // rayas de carril
    put(g, B(0.2, 0.02, L), glow(0xffc83a), 3.0, 0.02, 0); put(g, B(0.2, 0.02, L), glow(0xffc83a), 3.4, 0.02, 0);                               // doble línea amarilla
    return g;
  }

  // ---------- Otros autos ----------
  function otroAuto(tipo, color, dir) {     // tipo: sedan | taxi | camion | bus. dir -1 = mismo sentido (vemos sus luces rojas); 1 = viene de frente (vemos sus faros)
    const g = new THREE.Group(), cu = mat(color, 0.5, 0.35), vid = mat(0x0d111a, 0.6, 0.2), neg = mat(0x0a0a0c);
    let largo = 7.6, ancho = 3.2, ejes = [-2.4, 2.4];
    if (tipo === 'bus') {
      largo = 12; ancho = 3.4; ejes = [-3.8, 3.8];
      put(g, rbox(3.4, 3.0, 12, 0.25), cu, 0, 2.1, 0); put(g, B(3.44, 0.9, 10.6), glow(0xdfeaff, 0.85), 0, 2.75, 0.2); put(g, B(3.44, 0.22, 12.02), glow(ROJO), 0, 1.45, 0);
    } else if (tipo === 'camion') {
      largo = 10; ejes = [-3.4, 1.6, 3.4];
      put(g, rbox(3.2, 2.6, 2.8, 0.2), cu, 0, 1.9, -3.6); put(g, B(2.6, 0.9, 0.1), vid, 0, 2.5, -5.0); put(g, rbox(3.4, 3.4, 6.4, 0.1), mat(0xe9eef5, 0.1, 0.6), 0, 2.4, 1.6);
    } else {
      put(g, rbox(3.2, 1.1, 7.6, 0.2), cu, 0, 0.95, 0); put(g, rbox(2.7, 0.9, 3.6, 0.25), vid, 0, 1.95, 0.5);
      if (tipo === 'taxi') put(g, B(0.9, 0.3, 0.4), glow(0xfff2c8), 0, 2.55, 0.5);
    }
    ejes.forEach(z => [-1, 1].forEach(s => { const w = new THREE.CylinderGeometry(0.6, 0.6, 0.5, 20); w.rotateZ(Math.PI / 2); put(g, w, neg, s * (ancho / 2 - 0.05), 0.6, z); }));
    const zf = -largo / 2 - 0.02, zr = largo / 2 + 0.02;
    [-1, 1].forEach(s => {
      put(g, B(0.9, 0.28, 0.1), glow(0xfff2c8), s * ancho * 0.28, 1.1, zf); put(g, B(0.9, 0.22, 0.1), glow(0xff2a3a), s * ancho * 0.28, 1.1, zr);
      const hz = haz(26, 2.4); hz.position.set(s * ancho * 0.28, 1.0, zf); g.add(hz);
      const a = halo(0xfff2c8, 5); a.position.set(s * ancho * 0.28, 1.1, zf - 0.4); g.add(a);
      const b = halo(0xff2a3a, 3.4); b.position.set(s * ancho * 0.28, 1.1, zr + 0.4); g.add(b);
    });
    if (dir > 0) g.rotation.y = Math.PI;
    return g;
  }

  // ---------- Detalles del auto ----------
  function emblema(esc) {              // disco negro con aro rojo y KD (como la cabeza del personaje)
    const g = new THREE.Group();
    const d = new THREE.CylinderGeometry(0.24 * esc, 0.24 * esc, 0.04, 32); d.rotateX(Math.PI / 2);
    put(g, d, mat(0x050507, 0.6, 0.2), 0, 0, 0);
    put(g, new THREE.TorusGeometry(0.225 * esc, 0.025 * esc, 8, 32), glow(ROJO), 0, 0, 0.022);
    const kd = KD.makeKD(glow(KD.config.LOGO)); KD.italic(kd, 0.09 * esc, 0.03); g.add(kd);
    return g;
  }
  function rueda() {                   // neumático, rin de 5 rayos dobles, disco de freno y pinza roja
    const g = new THREE.Group(), giro = new THREE.Group(); g.add(giro);
    const llanta = new THREE.CylinderGeometry(0.7, 0.7, 0.55, 48); llanta.rotateZ(Math.PI / 2);
    const aro = new THREE.CylinderGeometry(0.47, 0.47, 0.58, 36); aro.rotateZ(Math.PI / 2);
    const cromo = mat(0xd7dbe0, 0.9, 0.25), oscuro = mat(0x20242d, 0.6, 0.4);
    put(giro, llanta, mat(0x0a0a0c, 0.1, 0.9), 0, 0, 0); put(giro, aro, cromo, 0, 0, 0);
    [-1, 1].forEach(s => { const lb = new THREE.TorusGeometry(0.47, 0.035, 8, 40); lb.rotateY(Math.PI / 2); put(giro, lb, cromo, s * 0.29, 0, 0);          // labio del rin
                           const fl = new THREE.TorusGeometry(0.64, 0.05, 8, 40); fl.rotateY(Math.PI / 2); put(giro, fl, mat(0x050507, 0.1, 0.8), s * 0.26, 0, 0); });   // hombro del neumático
    for (let i = 0; i < 5; i++) put(giro, B(0.12, 0.88, 0.12), oscuro, 0.08, 0, 0).rotation.x = i * Math.PI / 5;                                          // 10 rayos
    const hub = new THREE.CylinderGeometry(0.15, 0.15, 0.62, 16); hub.rotateZ(Math.PI / 2); put(giro, hub, cromo, 0, 0, 0);
    const disco = new THREE.CylinderGeometry(0.36, 0.36, 0.04, 36); disco.rotateZ(Math.PI / 2); put(giro, disco, mat(0x6a6f7a, 0.9, 0.35), -0.08, 0, 0);
    put(g, B(0.2, 0.3, 0.2), mat(0xd6202f, 0.4, 0.4), -0.08, 0.04, -0.31);                                                                               // pinza de freno (no gira)
    return {g, giro};
  }

  function deportivo(placa) {
    const g = new THREE.Group(), pint = mat(0xb3121f, 0.75, 0.22), negro = mat(0x0e0f14, 0.5, 0.35), asiento = mat(0x2a2d38, 0.1, 0.7), blanco = mat(0xf2f2f2, 0.1, 0.5), cromo = mat(0xb8bcc6, 0.9, 0.25);
    const rec = o => { o.receiveShadow = true; return o; };
    // carrocería (bordes redondeados)
    put(g, rbox(3.6, 1.25, 2.3, 0.18), pint, 0, 0.775, -3.05);        // frente
    put(g, rbox(3.4, 0.3, 2.4, 0.12), pint, 0, 1.55, -3.2);           // cofre
    put(g, rbox(3.6, 1.25, 3.0, 0.18), pint, 0, 0.775, 2.7);          // parte trasera
    put(g, rbox(3.4, 0.4, 3.0, 0.14), pint, 0, 1.6, 2.7);             // cajuela
    [-1, 1].forEach(s => put(g, rbox(0.3, 1.75, 3.1, 0.1), pint, s * 1.65, 1.025, -0.35));   // puertas / costados
    rec(put(g, B(3.0, 0.3, 3.1), negro, 0, 1.15, -0.35));             // piso del habitáculo
    put(g, B(3.2, 0.5, 0.7), negro, 0, 1.65, -1.6);                   // tablero
    [-0.3, 0.3].forEach(x => { put(g, B(0.22, 0.02, 2.4), blanco, x, 1.71, -3.2); put(g, B(0.22, 0.02, 3.0), blanco, x, 1.81, 2.7); });   // franjas de carreras
    // asientos
    [-0.9, 0.9].forEach(x => { rec(put(g, B(1.2, 0.25, 1.1), asiento, x, 1.42, 0.2)); put(g, B(1.2, 1.1, 0.25), asiento, x, 1.95, 0.55).rotation.x = 0.12; });
    // parabrisas con marco y espejos
    const vidrio = new THREE.MeshStandardMaterial({color: 0x9fd0ff, transparent: true, opacity: 0.22, metalness: 0.9, roughness: 0.05});
    put(g, new THREE.PlaneGeometry(3.1, 1.28), vidrio, 0, 2.4, -1.6).rotation.x = 0.675;
    [-1, 1].forEach(s => { put(g, B(0.1, 1.3, 0.12), negro, s * 1.55, 2.4, -1.6).rotation.x = 0.675; });
    put(g, B(3.2, 0.08, 0.1), negro, 0, 2.9, -1.2);
    // spoiler, faros, luces traseras
    put(g, rbox(3.2, 0.1, 0.8, 0.04), pint, 0, 2.25, 3.7); [-1, 1].forEach(s => put(g, B(0.12, 0.6, 0.5), negro, s * 1.2, 1.95, 3.7));
    [-1, 1].forEach(s => { put(g, B(0.8, 0.25, 0.12), glow(0xfff2c8), s * 1.2, 1.5, -4.41); put(g, B(1.0, 0.2, 0.12), glow(0xff2a3a), s * 1.2, 1.5, 4.22); });
    put(g, B(3.0, 0.07, 0.1), glow(0xff2a3a), 0, 1.34, 4.22);
    put(g, new THREE.PlaneGeometry(3.9, 9.3), glow(ROJO, 0.4), 0, 0.04, 0).rotation.x = -Math.PI / 2;     // luz roja bajo el auto
    // ruedas + arcos + aletas (los arcos oscuros dan profundidad)
    const ruedas = {};
    [['fl', -1, -2.9], ['fr', 1, -2.9], ['rl', -1, 2.9], ['rr', 1, 2.9]].forEach(([n, s, z]) => {
      const r = rueda(); r.g.position.set(s * 1.85, 0.7, z); g.add(r.g); ruedas[n] = r; r.x = s * 1.85; r.z = z;
      const arco = new THREE.CylinderGeometry(0.8, 0.8, 0.06, 32); arco.rotateZ(Math.PI / 2); put(g, arco, mat(0x030304, 0.2, 0.9), s * 1.78, 0.7, z);
      const aleta = new THREE.TorusGeometry(0.84, 0.07, 8, 32, Math.PI); aleta.rotateY(Math.PI / 2); put(g, aleta, pint, s * 1.8, 0.7, z);
    });
    // volante (justo frente al conductor)
    const col = new THREE.Group(); col.position.set(VOL.x, VOL.y, VOL.z); col.rotation.x = VOL.tilt; g.add(col);
    const volante = new THREE.Group(); col.add(volante);
    put(volante, new THREE.TorusGeometry(VOL.r, 0.07, 14, 48), mat(0x0a0a0c, 0.2, 0.6), 0, 0, 0);
    put(volante, B(1.3, 0.08, 0.06), mat(0x0a0a0c), 0, 0, 0); put(volante, B(0.08, 0.7, 0.06), mat(0x0a0a0c), 0, -0.35, 0);
    put(volante, B(0.12, 0.2, 0.1), glow(ROJO), 0, 0.72, 0);          // marca roja arriba (se nota el giro)

    // ===== Detalles exteriores =====
    const pt = new THREE.MeshBasicMaterial({map: placaTex(placa)});
    put(g, B(2.0, 0.4, 0.08), negro, 0, 1.05, -4.22);                                    // parrilla
    for (let i = 0; i < 5; i++) put(g, B(2.0, 0.03, 0.1), mat(0x4a4f5c, 0.8, 0.3), 0, 0.89 + i * 0.08, -4.25);
    put(g, rbox(3.5, 0.1, 0.6, 0.04), negro, 0, 0.2, -4.35);                             // spoiler delantero
    put(g, new THREE.PlaneGeometry(1.15, 0.575), pt, 0, 0.58, -4.225).rotation.y = Math.PI;   // placa delantera
    put(g, new THREE.PlaneGeometry(1.15, 0.575), pt, 0, 0.85, 4.215);                    // placa trasera
    const e1 = emblema(0.65); e1.position.set(0, 1.55, -4.405); e1.rotation.y = Math.PI; g.add(e1);   // KD en el cofre
    const e2 = emblema(0.8); e2.position.set(0, 1.6, 4.205); g.add(e2);                  // KD en la cajuela
    [-1, 1].forEach(s => {
      put(g, B(0.9, 0.05, 0.1), glow(0xcfe3ff), s * 1.2, 1.64, -4.41);                   // luces de día
      const pr = new THREE.CylinderGeometry(0.11, 0.11, 0.05, 20); pr.rotateX(Math.PI / 2); put(g, pr, glow(0xffffff), s * 1.0, 1.5, -4.45);   // proyectores de los faros
      put(g, B(0.5, 0.03, 1.0), negro, s * 0.85, 1.71, -3.2);                            // tomas de aire del cofre
      put(g, B(0.04, 0.3, 0.9), negro, s * 1.81, 0.9, -2.2);                             // branquias laterales
      put(g, B(0.06, 0.06, 0.35), cromo, s * 1.83, 1.6, 0.5);                            // manijas de puerta
      put(g, B(0.3, 0.05, 0.05), negro, s * 1.7, 2.0, -1.75); put(g, rbox(0.3, 0.2, 0.14, 0.05), pint, s * 1.95, 2.05, -1.75);   // espejos laterales
      put(g, B(0.15, 0.3, 3.6), negro, s * 1.8, 0.32, 0);                                // faldón lateral
      put(g, B(0.02, 1.25, 0.02), negro, s * 1.81, 1.1, -1.9); put(g, B(0.02, 1.25, 0.02), negro, s * 1.81, 1.1, 1.2);    // líneas de puerta
      const esc = new THREE.CylinderGeometry(0.16, 0.16, 0.5, 20); esc.rotateX(Math.PI / 2);                              // escapes
      put(g, esc, cromo, s * 0.8, 0.5, 4.3); const ci = new THREE.CylinderGeometry(0.11, 0.11, 0.52, 20); ci.rotateX(Math.PI / 2); put(g, ci, mat(0x050507), s * 0.8, 0.5, 4.31);
      const arco = new THREE.TorusGeometry(0.55, 0.05, 8, 24, Math.PI); put(g, arco, cromo, s * 0.9, 1.95, 1.35);                                   // barras antivuelco
      put(g, rbox(1.1, 0.35, 1.5, 0.15), pint, s * 0.9, 1.98, 2.1);                                                                              // jorobas tras los asientos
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
    put(g, new THREE.CylinderGeometry(0.05, 0.07, 0.4, 12), negro, 0, 1.95, -0.15);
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

    // Colgante del retrovisor: un péndulo que se balancea con las curvas, frenadas y baches
    const pend = new THREE.Group(); pend.position.set(0.22, 2.68, -1.28); g.add(pend);
    put(pend, B(0.015, 0.45, 0.015), negro, 0, -0.225, 0); const em = emblema(0.5); em.position.set(0, -0.5, 0); pend.add(em);

    // Flamas del escape (aparecen en los "pops")
    const fmat = new THREE.MeshBasicMaterial({color: 0xff9a2a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false});
    const fmat2 = new THREE.MeshBasicMaterial({color: 0x78b4ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false});
    const llamas = [-1, 1].map(s => { const gr = new THREE.Group(); gr.position.set(s * 0.8, 0.5, 4.56); g.add(gr);
      [[0.16, 1.2, fmat], [0.08, 0.7, fmat2]].forEach(([rd, lg, m]) => { const cg = new THREE.ConeGeometry(rd, lg, 10, 1, true); cg.translate(0, lg / 2, 0); cg.rotateX(Math.PI / 2); gr.add(new THREE.Mesh(cg, m)); });
      gr.scale.set(1, 1, 0.001); return gr; });
    return {g, ruedas, volante, tablero: tab, pend, llamas};
  }

  // ---------- Partículas con física ----------
  function sistema(max, size, op, grav, rebote) {
    const pos = new Float32Array(max * 3), col = new Float32Array(max * 3), vel = new Float32Array(max * 3), base = new Float32Array(max * 3), vida = new Float32Array(max), vida0 = new Float32Array(max);
    for (let i = 0; i < max; i++) pos[i * 3 + 1] = -100;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({size, vertexColors: true, map: texBrillo(), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false}));
    pts.frustumCulled = false; let n = 0;
    return {pts,
      spawn(x, y, z, vx, vy, vz, life, r, g, b) { const i = n; n = (n + 1) % max; const k = i * 3;
        pos[k] = x; pos[k + 1] = y; pos[k + 2] = z; vel[k] = vx; vel[k + 1] = vy; vel[k + 2] = vz; base[k] = r; base[k + 1] = g; base[k + 2] = b; vida[i] = vida0[i] = life; },
      step(dt) {
        for (let i = 0; i < max; i++) { if (vida[i] <= 0) continue; const k = i * 3; vida[i] -= dt;
          if (vida[i] <= 0) { pos[k + 1] = -100; col[k] = col[k + 1] = col[k + 2] = 0; continue; }
          vel[k + 2] += (VEL - vel[k + 2]) * 1.5 * dt; vel[k] *= 1 - 0.8 * dt; vel[k + 1] -= grav * dt;                // el aire las arrastra hacia atrás
          pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt;
          if (rebote && pos[k + 1] < 0.02) { pos[k + 1] = 0.02; vel[k + 1] = -vel[k + 1] * 0.38; }                      // rebotan en el pavimento
          const f = vida[i] / vida0[i]; col[k] = base[k] * f; col[k + 1] = base[k + 1] * f; col[k + 2] = base[k + 2] * f; }
        geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; },
      limpiar() { vida.fill(0); for (let i = 0; i < max; i++) { pos[i * 3 + 1] = -100; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; } }};
  }
  function sistemaLluvia(n) {          // gotas como rayitas: caen y, como el auto avanza, se ven inclinadas
    const pos = new Float32Array(n * 6), ini = new Float32Array(n * 3), r = semillado(99);
    for (let i = 0; i < n; i++) { ini[i * 3] = (r() - 0.5) * 50; ini[i * 3 + 1] = r() * 30; ini[i * 3 + 2] = -75 + r() * 95; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const ls = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({color: 0xa9bcff, transparent: true, opacity: 0.4})); ls.frustumCulled = false;
    return {ls, step(t) {
      for (let i = 0; i < n; i++) {
        const y = ((ini[i * 3 + 1] - 30 * t) % 30 + 30) % 30, z = ((ini[i * 3 + 2] + 48 * t + 75) % 95 + 95) % 95 - 75, x = ini[i * 3], k = i * 6;
        pos[k] = x; pos[k + 1] = y; pos[k + 2] = z; pos[k + 3] = x; pos[k + 4] = y + 0.9; pos[k + 5] = z - 1.6;
      }
      geo.attributes.position.needsUpdate = true; } };
  }

  // ---------- Física del camino ----------
  const BACHES = [{u: 205, lado: -1}, {u: 510, lado: 1}, {u: 810, lado: 0}, {u: 1180, lado: -1}];   // baches: posición en el camino y lado (0 = ambos)
  const CAMBIOS = [2.2, 6.8, 11.5, 16.0, 20.5];                                                       // cambios de velocidad (jalón + pop del escape)
  const accel = t => 1.2 * Math.sin(t * 0.9) + CAMBIOS.reduce((s, c) => s + 5 * Math.exp(-Math.pow((t - c - 0.15) / 0.28, 2)) - 2 * Math.exp(-Math.pow((t - c + 0.3) / 0.2, 2)), 0);
  function alturaCamino(u, lado) {     // relieve del pavimento bajo una rueda (u = distancia recorrida, lado -1 izquierda / 1 derecha)
    let h = 0.012 * Math.sin(u * 1.3 + lado * 0.9) * Math.sin(u * 0.31) + 0.006 * Math.sin(u * 3.1 + lado * 2);
    const m = ((u % 13) + 13) % 13; h += 0.035 * Math.exp(-Math.pow((m - 6.5) / 0.2, 2));              // juntas del pavimento cada 13 unidades
    BACHES.forEach(b => { if ((b.lado === 0 || b.lado === lado) && Math.abs(u - b.u) < 8) h -= 0.2 * Math.exp(-Math.pow((u - b.u) / 2.5, 2)); });
    return h;
  }

  // ---------- Cámaras ----------
  // Cada toma coloca la cámara (c) en el instante t. El auto está en el origen mirando hacia -z; el conductor está en x = -0.9.
  const TOMAS = {
    persecucion: (t, c) => { c.fov = 50; c.position.set(Math.sin(t * 0.4) * 2.5, 4.6 + Math.sin(t * 0.7) * 0.3, 11.5); c.lookAt(0, 2.2, -5); },
    primera:     (t, c) => { c.fov = 78; c.position.set(-0.9 + Math.sin(t * 9) * 0.015, 2.98 + Math.sin(t * 11) * 0.02, -0.1); c.lookAt(-0.9 + steer(t) * 1.5, 2.55, -14); },
    conductor:   (t, c) => { c.fov = 42; c.position.set(-5.2 + Math.sin(t * 0.6) * 0.6, 3.6, -5.8 + Math.sin(t * 0.5) * 0.8); c.lookAt(-0.9, 2.8, -0.2); },
    frontal:     (t, c) => { c.fov = 44; c.position.set(0.8, 2.8, -10 + Math.sin(t * 0.5)); c.lookAt(-0.9, 2.8, 0); },
    lateral:     (t, c) => { c.fov = 55; c.position.set(-17, 2.6 + Math.sin(t * 0.5) * 0.3, Math.sin(t * 0.4) * 1.5); c.lookAt(0, 1.8, 0); },
    lateralDer:  (t, c) => { c.fov = 55; c.position.set(17, 2.4 + Math.sin(t * 0.5) * 0.3, Math.sin(t * 0.4) * 1.5); c.lookAt(0, 1.6, 0); },
    dron:        (t, c) => { const a = t * 0.35; c.fov = 50; c.position.set(Math.sin(a) * 9, 24, 8 + Math.cos(a) * 9); c.lookAt(0, 0, -6); },
    cenital:     (t, c) => { c.fov = 48; c.position.set(Math.sin(t * 0.3) * 2, 30, -2); c.up.set(Math.sin(t * 0.25), 0, -Math.cos(t * 0.25)); c.lookAt(0, 0, -2); },
    tablero:     (t, c) => { c.fov = 45; c.position.set(-0.9 + Math.sin(t * 0.8) * 0.15, 2.5, -0.45); c.lookAt(-0.9, 2.12, -1.49); },
    trasera:     (t, c) => { c.fov = 48; c.position.set(0.5 + Math.sin(t * 0.6) * 0.3, 1.1, 6.6); c.lookAt(0, 0.9, 4.2); },
    escape:      (t, c) => { c.fov = 58; c.position.set(2.4 + Math.sin(t * 0.7) * 0.3, 0.6, 6.5); c.lookAt(0.6, 0.55, 4.6); },
    capo:        (t, c) => { c.fov = 70; c.position.set(0.3, 0.85, -4.9); c.lookAt(0, 1.7, -40); },
    rueda:       (t, c) => { c.fov = 55; c.position.set(-3.6, 0.6, -4.6); c.lookAt(-1.85, 0.75, -2.9); },
    orbita:      (t, c) => { const a = t * 0.6; c.fov = 42; c.position.set(Math.sin(a) * 13, 4.5, Math.cos(a) * 13); c.lookAt(0, 2, 0); },
    heroe:       (t, c) => { c.fov = 40; c.position.set(6 - Math.sin(t * 0.4) * 1.2, 1.2 + Math.sin(t * 0.6) * 0.15, -9); c.lookAt(-0.2, 1.6, -1); },                 // 3/4 frontal bajo, estilo anuncio de autos
    rasante:     (t, c) => { c.fov = 62; c.position.set(Math.sin(t * 0.5) * 2.5, 0.45, -7 + Math.sin(t * 0.4)); c.up.set(0.12, 1, 0); c.lookAt(0, 1.4, 0); },       // a ras del suelo, inclinada
    helicoptero: (t, c) => { const a = t * 0.5; c.fov = 48; c.position.set(Math.sin(a) * 15, 7 + 6 * Math.sin(t * 0.4) + 4, Math.cos(a) * 15 - 2); c.lookAt(0, 1.5, -2); },
    grua:        (t, c) => { const u = 0.5 + 0.5 * Math.sin(t * 0.5 - 1.57); c.fov = 46; c.position.set(Math.sin(t * 0.3) * 3, 1.4 + u * 8, 9.5 + u * 2); c.lookAt(0, 2 - u, -1); },
    copiloto:    (t, c) => { c.fov = 42; c.position.set(5.2 - Math.sin(t * 0.6) * 0.6, 3.6, -5.8 + Math.sin(t * 0.5) * 0.8); c.lookAt(0.9, 3.0, -0.2); },     // 3/4 al copiloto (espejo de 'conductor')
    pasajero:    (t, c) => { c.fov = 38; c.position.set(1.15 + Math.sin(t * 0.7) * 0.06, 3.15, -1.1); c.lookAt(-0.9, 2.95, 0); },
    hombro:      (t, c) => { c.fov = 64; c.position.set(0.2, 3.7, 1.0); c.lookAt(-0.9 + steer(t) * 1.2, 2.2, -5); },
    ojoDePez:    (t, c) => { c.fov = 102; c.position.set(1.7 + Math.sin(t) * 0.1, 0.8, -5.0); c.lookAt(-0.4, 1.5, -0.5); }
  };
  const INTERIOR = new Set(['primera', 'tablero', 'pasajero', 'hombro']);           // cámaras dentro del auto: sienten el chasis
  // Cortes automáticos: [segundo, toma]
  const AUTO = [[0, 'persecucion'], [2.5, 'heroe'], [4.7, 'hombro'], [6.6, 'primera'], [8.2, 'tablero'], [9.4, 'pasajero'], [11, 'rasante'], [12.6, 'escape'],
                [13.8, 'rueda'], [15.2, 'lateral'], [17, 'helicoptero'], [19.5, 'cenital'], [20.8, 'grua'], [23, 'persecucion']];
  const OPCIONES = [['auto', 'Automática (cortes)'], ['persecucion', 'Persecución'], ['primera', 'Primera persona'], ['hombro', 'Sobre el hombro'], ['conductor', 'Al conductor (3/4)'],
                    ['pasajero', 'Desde el copiloto'], ['copiloto', 'Al copiloto (3/4)'], ['frontal', 'De frente al conductor'], ['heroe', 'Héroe (3/4 frontal bajo)'], ['rasante', 'Rasante (a ras del piso)'], ['ojoDePez', 'Ojo de pez'],
                    ['lateral', 'Lateral izquierda'], ['lateralDer', 'Lateral derecha'], ['dron', 'Dron'], ['helicoptero', 'Helicóptero (espiral)'], ['cenital', 'Cenital (desde arriba)'],
                    ['grua', 'Grúa (sube desde atrás)'], ['tablero', 'Tablero (detalle)'], ['trasera', 'Trasera y placa'], ['escape', 'Escapes'], ['capo', 'Cofre (bajo)'], ['rueda', 'Rueda'], ['orbita', 'Órbita']];

  // Qué expresión pone el copiloto y cuándo (segundos de la escena). Krom lo mira entre 9.5 y 11 (gesto mirarDer).
  // Expresiones: neutro, burlon, hablar, molesto, sorpresa, feliz
  const GUION_COP = [{at: 1.5, expr: 'hablar', dur: 2.5}, {at: 4.5, expr: 'burlon', dur: 2.0}, {at: 8.8, expr: 'hablar', dur: 2.4}, {at: 11.4, expr: 'burlon', dur: 2.2}, {at: 13.8, expr: 'feliz', dur: 1.1},
                     {at: 15.0, expr: 'sorpresa', dur: 1.2}, {at: 16.5, expr: 'hablar', dur: 2.5}, {at: 19.5, expr: 'molesto', dur: 2.5}, {at: 22.2, expr: 'hablar', dur: 1.6}];

  let mundo, tramos, trafico, rayas, deport, ultimoTablero, ultT, asfalto, acera, chispas, rocio, lluvia, avion, estVuelo, wet, hAnt, luzFreno;

  KD.scenes.conduccion = {
    title: 'KD conduciendo',
    duration: 24,
    background: 0x0b1226,
    fog: [40, 220],                    // la ciudad lejana se pierde en la neblina
    ownBackground: true,               // ignora el menú Fondo: esta escena trae su propia ciudad
    hideFloor: true,
    pop: false,
    sway: 0.2,                         // el conductor casi no se balancea (así las manos no se despegan del volante ni de la puerta)
    fields: CAMPOS,
    toggles: [{id: 'lluvia', label: 'Lluvia', value: false}, {id: 'faros', label: 'Faros encendidos', value: true}, {id: 'copiloto', label: 'Copiloto', value: false}],
    selects: [{id: 'camara', label: 'Cámara', value: 'auto', options: OPCIONES}],
    timeline: [
      {at: 0.01, gesture: 'conducir', dur: 24},
      {at: 9.5, gesture: 'mirarDer', dur: 1.5},         // mira al copiloto (cámara del copiloto)
      {at: 15.3, gesture: 'mirarIzq', dur: 2.0}         // gira la cabeza hacia la cámara lateral
    ],

    setup(S) {
      semilla = 7; ultimoTablero = -1; ultT = 0; ANI = S.renderer.capabilities.getMaxAnisotropy();
      S.camera.far = 600; S.camera.updateProjectionMatrix();         // la ciudad llega muy lejos: la cámara debe ver más allá de lo normal
      wet = S.on('lluvia'); const faros = S.on('faros');
      // iluminación de noche + sombras de alta resolución alrededor del auto
      const Lz = S.lights; Lz.amb.intensity = 0.3; Lz.key.color.set(0x9db4ff); Lz.key.intensity = 0.6; Lz.back.intensity = 1.6;
      const sh = Lz.key.shadow.camera; Object.assign(sh, {left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40}); sh.updateProjectionMatrix();
      // el conductor va sentado: más chico, de espaldas al giro base y dentro del auto
      Object.assign(S.rig.base, {x: -0.9, y: 0.15, z: 0, yaw: Math.PI, scale: 0.7});

      poolMat = new THREE.MeshBasicMaterial({map: texBrillo(), color: 0xffd9a0, transparent: true, opacity: wet ? 0.7 : 0.38, blending: THREE.AdditiveBlending, depthWrite: false});
      hazMat = new THREE.MeshBasicMaterial({color: 0xfff2c8, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide});
      baliza = new THREE.MeshBasicMaterial({color: 0xff2a3a}); balizaHalo = new THREE.SpriteMaterial({map: texBrillo(), color: 0xff2a3a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false});

      mundo = new THREE.Group(); S.props.add(mundo);
      // cielo, skyline lejano, luna y estrellas (fijos, no les afecta la neblina)
      put(mundo, new THREE.SphereGeometry(480, 32, 16), new THREE.MeshBasicMaterial({map: una('cielo', texCielo), side: THREE.BackSide, fog: false}), 0, 0, -100);
      put(mundo, new THREE.PlaneGeometry(1100, 130), new THREE.MeshBasicMaterial({map: una('glowH', () => { const c = cv(4, 128), g = c.getContext('2d'), f = g.createLinearGradient(0, 0, 0, 128);
        f.addColorStop(0, 'rgba(255,120,90,0)'); f.addColorStop(1, 'rgba(255,130,90,0.55)'); g.fillStyle = f; g.fillRect(0, 0, 4, 128); return tx(c); }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false}), 0, 55, -348);
      put(mundo, new THREE.PlaneGeometry(1000, 125), new THREE.MeshBasicMaterial({map: una('sky2', () => texSkyline(31, true)), transparent: true, fog: false}), 0, 60, -335);
      put(mundo, new THREE.PlaneGeometry(800, 100), new THREE.MeshBasicMaterial({map: una('sky1', () => texSkyline(17, false)), transparent: true, fog: false}), 0, 46, -300);
      // lo mismo detrás del auto (giradas hacia él), para las cámaras que miran hacia atrás: antes solo había ciudad lejana hacia adelante
      const detras = (geo, mat, y, z) => { const m = put(mundo, geo, mat, 0, y, z); m.rotation.y = Math.PI; return m; };
      detras(new THREE.PlaneGeometry(1100, 130), new THREE.MeshBasicMaterial({map: una('glowH'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false}), 55, 348);
      detras(new THREE.PlaneGeometry(1000, 125), new THREE.MeshBasicMaterial({map: una('sky2'), transparent: true, fog: false}), 60, 335);
      detras(new THREE.PlaneGeometry(800, 100), new THREE.MeshBasicMaterial({map: una('sky1'), transparent: true, fog: false}), 46, 300);
      put(mundo, new THREE.CircleGeometry(12, 48), new THREE.MeshBasicMaterial({color: 0xdfe8ff, fog: false}), 30, 95, -330);
      const lh = new THREE.Sprite(new THREE.SpriteMaterial({map: texBrillo(), color: 0x9db4ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false})); lh.scale.set(90, 90, 1); lh.position.set(30, 95, -331); mundo.add(lh);
      const pos = []; for (let i = 0; i < 420; i++) { const a = rnd() * 6.283, r = 300 + rnd() * 40; pos.push(Math.cos(a) * r, 60 + rnd() * 160, Math.sin(a) * r - 40); }   // estrellas en todo el cielo (antes solo delante)
      const geoE = new THREE.BufferGeometry(); geoE.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      mundo.add(new THREE.Points(geoE, new THREE.PointsMaterial({color: 0xffffff, size: 1.6, fog: false})));
      avion = new THREE.Sprite(new THREE.SpriteMaterial({map: texBrillo(), color: 0xff4a4a, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false})); avion.scale.set(6, 6, 1); mundo.add(avion);

      // piso: terreno, calle con asfalto que se desplaza (mojado si llueve) y aceras con baldosas
      asfalto = una('asfalto', texAsfalto).clone(); asfalto.needsUpdate = true; asfalto.repeat.set(4, 74);
      acera = una('acera', texAcera).clone(); acera.needsUpdate = true; acera.repeat.set(3, 493);
      put(mundo, B(300, 0.2, 740), mat(0x0b0d12, 0.1, 0.9), 0, -0.2, -110);
      put(mundo, B(CAMINO * 2, 0.2, 740), mat(0x14161c, 0.5, 0.4), 0, -0.1, -110);
      const ruta = put(mundo, new THREE.PlaneGeometry(CAMINO * 2, 740), new THREE.MeshStandardMaterial({map: asfalto, color: wet ? 0x8a93a8 : 0xb8bcc8, metalness: wet ? 0.85 : 0.35, roughness: wet ? 0.16 : 0.5}), 0, 0.005, -110);
      ruta.rotation.x = -Math.PI / 2; ruta.receiveShadow = true;
      [-1, 1].forEach(s => { put(mundo, B(ACERA, 0.3, 740), new THREE.MeshStandardMaterial({map: acera, roughness: 0.8, metalness: 0.1}), s * (CAMINO + ACERA / 2), 0.05, -110);
                             put(mundo, B(0.25, 0.02, 740), glow(0xf2f2f2), s * (CAMINO - 0.6), 0.02, -110); });
      // tramos de ciudad
      const texs = {edif: [[1, 0], [2, 0], [3, 1], [4, 2], [5, 0]].map(([sd, es], i) => una('ed' + i, () => texEdificio(sd, es))),
                    tiendas: [una('ti0', () => texTiendas(3)), una('ti1', () => texTiendas(8)), una('ti2', () => texTiendas(21))], valla: una('valla', texValla), cartel: una('cartel', texCartel)};
      tramos = []; for (let k = 0; k < N; k++) { const t = tramo(k, texs); mundo.add(t); tramos.push(t); }
      // otros autos (los de un mismo carril van a la misma velocidad: nunca se atraviesan)
      trafico = [[-6, -1, 34, -90, 'sedan', 0x2a6df4], [-6, -1, 34, -210, 'taxi', 0xffc107], [-6, -1, 34, -340, 'bus', 0xe8edf5], [-12, -1, 28, -150, 'camion', 0xc9ced8],
                 [6, 1, 40, -150, 'sedan', 0xf2f2f2], [6, 1, 40, -330, 'sedan', 0x7a5cff], [12, 1, 45, -60, 'sedan', 0x2ecc71], [12, 1, 45, -250, 'bus', 0xd6202f]]
        .map(([x, dir, v, z0, tipo, color]) => { const m = otroAuto(tipo, color, dir); m.position.x = x; mundo.add(m); return {m, u0: z0 + 460, rel: dir < 0 ? VEL - v : VEL + v}; });
      // líneas de velocidad
      rayas = []; for (let i = 0; i < 42; i++) { const m = put(mundo, B(0.04, 0.04, 6), glow(0xcfe3ff, 0.45), (rnd() - 0.5) * 28, 0.5 + rnd() * 9, 0); rayas.push({m, u0: rnd() * 280}); }

      // el deportivo (no se mueve con el mundo)
      deport = deportivo(String(KD.fields.get(S.sceneName, CAMPOS[0])).toUpperCase()); S.props.add(deport.g);
      deport.g.traverse(o => { if (o.isMesh && !o.material.isMeshBasicMaterial && !o.material.transparent) o.castShadow = true; });
      // copiloto opcional: va dentro del auto (deport.g), así sube, baja y se ladea con la suspensión
      S.cop = null;
      if (S.on('copiloto')) {
        if (KD.buildCopiloto) { S.cop = KD.buildCopiloto(); S.cop.setGuion(GUION_COP, 0); deport.g.add(S.cop.root); }
        else if (S.onError) S.onError('Falta js/character/copiloto.js (y su <script> en index.html)');
      }
      // luces del auto: faros con haz real, luz roja de abajo y luz de freno
      if (faros) [-1, 1].forEach(s => {
        const sp = new THREE.SpotLight(0xfff2d0, 1.7, 80, 0.45, 0.6, 1); sp.position.set(s * 1.2, 1.5, -4.3); sp.target.position.set(s * 0.8, 0, -35); deport.g.add(sp, sp.target);
        const hz = haz(30, 3.2); hz.position.set(s * 1.2, 1.5, -4.45); deport.g.add(hz);
        const hl = halo(0xfff2c8, 4.5); hl.position.set(s * 1.2, 1.5, -4.7); deport.g.add(hl);
      });
      [-1, 1].forEach(s => { const hl = halo(0xff2a3a, 3.2); hl.position.set(s * 1.2, 1.5, 4.45); deport.g.add(hl); });
      const ug = new THREE.PointLight(ROJO, 1.1, 9); ug.position.set(0, 0.3, 0); deport.g.add(ug);
      luzFreno = new THREE.PointLight(0xff2a3a, 0.3, 9); luzFreno.position.set(0, 1.4, 5.6); deport.g.add(luzFreno);

      // partículas
      chispas = sistema(260, 0.38, 1, 9, true); rocio = sistema(260, 0.9, wet ? 0.5 : 0.22, 14, false); S.props.add(chispas.pts, rocio.pts);
      lluvia = wet ? sistemaLluvia(700) : null; if (lluvia) S.props.add(lluvia.ls);
      Object.assign(chas, {y: 0, vy: 0, p: 0, vp: 0, r: 0, vr: 0, ax: 0, ay: 0}); hAnt = null; estVuelo = {a: 0, v: 0, b: 0, w: 0};
    },

    update(t, S) {
      const dist = VEL * t, st = steer(t);
      if (t < ultT - 0.001) { Object.assign(chas, {y: 0, vy: 0, p: 0, vp: 0, r: 0, vr: 0}); hAnt = null; estVuelo.a = estVuelo.v = estVuelo.b = estVuelo.w = 0; chispas.limpiar(); rocio.limpiar(); ultT = t; }
      const dt = clamp(t - ultT, 1 / 240, 1 / 20), t0 = ultT; ultT = t;

      // ===== ciudad que se mueve =====
      tramos.forEach((g, k) => { g.position.z = ((((k * L + dist - (N - 1) * L + ATRAS) % (N * L)) + N * L) % (N * L)) - ATRAS; });   // el anillo de tramos va de -240 a +240: hay ciudad delante y detrás
      trafico.forEach((a, i) => { a.m.position.z = ((a.u0 + a.rel * t) % 700) - 460; a.m.position.y = Math.sin(t * 8 + i * 1.7) * 0.012; });
      rayas.forEach(r => { r.m.position.z = -160 + ((r.u0 + dist * 1.4) % 280); });
      asfalto.offset.y = dist / 10; acera.offset.y = dist / 1.5;                  // el asfalto y las baldosas corren bajo las ruedas
      mundo.rotation.y = st * 0.03;                                               // la calle gira un poco con el volante
      baliza.color.setHex(Math.sin(t * 5) > 0.2 ? 0xff2a3a : 0x2a0a0e); balizaDim(Math.sin(t * 5) > 0.2 ? 0.9 : 0.05);
      avion.position.set(-260 + ((t * 9 + 130) % 520), 130 + Math.sin(t * 0.3) * 6, -320); avion.material.opacity = Math.sin(t * 6) > 0.6 ? 1 : 0.25;

      // ===== física del chasis: resortes sobre el relieve del camino + aceleración y curvas =====
      const D = {fl: [-1.85, -2.9], fr: [1.85, -2.9], rl: [-1.85, 2.9], rr: [1.85, 2.9]}, h = {};
      for (const k in D) h[k] = alturaCamino(dist - D[k][1], D[k][0] < 0 ? -1 : 1);       // la rueda delantera llega primero al bache (z negativa)
      const hA = (h.fl + h.fr + h.rl + h.rr) / 4, pIn = ((h.fl + h.fr) / 2 - (h.rl + h.rr) / 2) / 5.8, rIn = ((h.fr + h.rr) / 2 - (h.fl + h.rl) / 2) / 3.7;
      const ax = accel(t), ay = st * 10; chas.ax = ax; chas.ay = ay;
      const pT = pIn + 0.007 * ax, rT = rIn + 0.045 * st + 0.004 * Math.cos(t * 0.7);
      if (!hAnt) hAnt = {a: hA, p: pT, r: rT};
      const vh = (hA - hAnt.a) / dt, vpT = (pT - hAnt.p) / dt, vrT = (rT - hAnt.r) / dt; hAnt = {a: hA, p: pT, r: rT};
      const n = Math.ceil(dt * 240), hh = dt / n;
      for (let i = 0; i < n; i++) {
        chas.vy += (110 * (hA - chas.y) + 11 * (vh - chas.vy)) * hh; chas.y += chas.vy * hh;
        chas.vp += (90 * (pT - chas.p) + 7 * (vpT - chas.vp)) * hh; chas.p += chas.vp * hh;
        chas.vr += (100 * (rT - chas.r) + 8 * (vrT - chas.vr)) * hh; chas.r += chas.vr * hh;
      }
      chas.y = clamp(chas.y, -0.25, 0.25); chas.p = clamp(chas.p, -0.08, 0.08); chas.r = clamp(chas.r, -0.08, 0.08);
      const vib = Math.sin(t * 37) * 0.004 + Math.sin(t * 53) * 0.002;                // vibración del motor
      deport.g.position.y = chas.y + vib; deport.g.rotation.x = chas.p; deport.g.rotation.z = chas.r;
      S.rig.base.y = 0.15 + chas.y + vib - 0.9 * chas.r;                               // el conductor sube y baja con el asiento
      if (S.cop) S.cop.update(t, {steer: st});                                         // el copiloto cabecea con baches y curvas

      // ===== ruedas: giran, giran con el volante y suben/bajan con la suspensión =====
      const spin = -dist / 0.7;
      for (const k in D) { const r = deport.ruedas[k], cEsq = chas.y - D[k][1] * chas.p + D[k][0] * chas.r;
        r.giro.rotation.x = spin; r.g.position.y = 0.7 + clamp(h[k] - cEsq, -0.2, 0.2); }
      deport.ruedas.fl.g.rotation.y = deport.ruedas.fr.g.rotation.y = -st * 0.4;
      deport.volante.rotation.z = -st * GIRO;
      const dt10 = Math.floor(t * 10); if (dt10 !== ultimoTablero) { ultimoTablero = dt10; deport.tablero.dibujar(t); }       // los instrumentos se mueven

      // ===== péndulo del retrovisor =====
      const e = estVuelo, G = 28, l = 0.5, hp = Math.min(dt, 1 / 60);
      e.v += (-(G / l) * (e.a + ay / G) - 2.2 * e.v) * hp; e.a += e.v * hp;
      e.w += (-(G / l) * (e.b + ax / G) - 2.2 * e.w) * hp; e.b += e.w * hp;
      e.a = clamp(e.a, -1.1, 1.1); e.b = clamp(e.b, -1.1, 1.1);
      deport.pend.rotation.z = e.a; deport.pend.rotation.x = e.b;
      luzFreno.intensity = 0.3 + Math.max(0, -ax) * 0.5;

      // ===== escape: pops con flama y chispas =====
      let fl = 0; CAMBIOS.forEach(c => { const tp = c + 0.3; if (t >= tp && t < tp + 0.5) fl = Math.max(fl, Math.exp(-(t - tp) * 9) * (0.7 + 0.3 * Math.sin(t * 90))); });
      deport.llamas.forEach(f => { f.scale.set(1, 1, Math.max(0.001, fl * 1.1)); });
      CAMBIOS.forEach(c => { const tp = c + 0.3; if (t0 < tp && t >= tp) [-1, 1].forEach(s => { for (let i = 0; i < 26; i++)
        chispas.spawn(s * 0.8, 0.5 + Math.random() * 0.15, 4.7, (Math.random() - 0.5) * 3, Math.random() * 3, 8 + Math.random() * 26, 0.6 + Math.random() * 0.7, 1, 0.5 + Math.random() * 0.2, 0.1); }); });
      // rocío / polvo de las llantas traseras (más y más fuerte si llueve)
      const tasa = (wet ? 70 : 12) * dt; for (let i = 0; i < tasa + Math.random(); i++) { const s = Math.random() < 0.5 ? -1 : 1;
        rocio.spawn(s * 1.9, 0.15, 3.4, s * (0.5 + Math.random() * 2.2), 1.5 + Math.random() * 3, Math.random() * 6, 0.5 + Math.random() * 0.6, 0.32, 0.38, 0.5); }
      // baches: golpe + rocío + chispas al rascar abajo
      BACHES.forEach(b => { const tb = (b.u - 2.9) / VEL; if (t0 < tb && t >= tb) {
        for (let i = 0; i < 40; i++) { const s = b.lado || (Math.random() < 0.5 ? -1 : 1); rocio.spawn(s * 1.85, 0.1, -2.9, s * Math.random() * 3, 3 + Math.random() * 5, Math.random() * 10, 0.7 + Math.random() * 0.6, 0.5, 0.55, 0.7); }
        if (b.lado === 0) for (let i = 0; i < 30; i++) chispas.spawn((Math.random() - 0.5) * 1.5, 0.25, -1 + Math.random() * 2, (Math.random() - 0.5) * 4, 1 + Math.random() * 3, 6 + Math.random() * 20, 0.5 + Math.random() * 0.6, 1, 0.6, 0.15);
        if (KD.audio && KD.audio.sfx) KD.audio.sfx('thump', 8); } });
      chispas.step(dt); rocio.step(dt); if (lluvia) lluvia.step(t);
    },

    camera(t, cam, S) {
      const sel = S.opt('camara') || 'auto';
      let nombre = sel === 'auto' ? AUTO[0][1] : sel;                    // (t puede salir un instante negativo justo al pulsar Reiniciar: parte de la primera toma)
      if (sel === 'auto') { AUTO.forEach(([desde, toma]) => { if (t >= desde) nombre = toma; }); if (S.cop && nombre === 'pasajero') nombre = 'copiloto'; }   // con copiloto, ese corte lo muestra a él
      cam.up.set(0, 1, 0);
      (TOMAS[nombre] || TOMAS.persecucion)(t, cam);                      // si el menú guardó una toma que ya no existe, usa la de persecución
      S.rig.head.visible = nombre !== 'primera';                        // en primera persona no se ve la cabeza por dentro
      if (INTERIOR.has(nombre)) { cam.position.y += chas.y; cam.position.x += Math.sin(t * 31) * 0.004; cam.rotateZ(-chas.r * 1.6); }   // dentro del auto: la cámara sufre baches y curvas
      cam.fov += Math.max(0, chas.ax) * 0.3;                            // golpe de FOV al acelerar
      cam.updateProjectionMatrix();
    }
  };
  function balizaDim(o) { balizaHalo.opacity = o; }
})();