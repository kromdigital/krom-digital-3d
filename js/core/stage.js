// Escenario: renderer, cámara, luces, suelo, personaje y reproductor de escenas.
KD.createStage = function (host) {
  const C = KD.config;
  const renderer = new THREE.WebGLRenderer({antialias: true});
  renderer.setPixelRatio(1); renderer.setSize(C.W, C.H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, C.W / C.H, 0.1, 60);
  const amb = new THREE.AmbientLight(0xffffff, 0.35); scene.add(amb);
  const key = new THREE.DirectionalLight(0xffffff, 0.9); key.position.set(4, 8, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; scene.add(key);
  const back = new THREE.PointLight(C.TIE, 2.2, 22); back.position.set(-4, 4, -4); scene.add(back);
  const rimLight = new THREE.PointLight(0x6f8cff, 1.1, 22); rimLight.position.set(5, 3, -3); scene.add(rimLight);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 64), new THREE.MeshStandardMaterial({color: 0x101016, metalness: 0.6, roughness: 0.35}));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const lights = {amb, key, back, rim: rimLight};       // las escenas pueden cambiar la iluminación (se restaura al cambiar de escena)

  const rig = KD.buildCharacter(); scene.add(rig.root);
  const props = new THREE.Group(); scene.add(props);   // aquí cada escena pone sus objetos
  const S = {renderer, scene, camera, rig, props, lights, current: null, sceneName: '', t0: performance.now(), last: performance.now(), extra: [], fired: new Set(), ended: new Set()};

  // Ganchos opcionales (main.js los usa para el audio): S.onCue(cue), S.onReset()
  S.reset = () => { S.t0 = performance.now(); S.extra = []; S.fired = new Set(); S.ended = new Set(); rig.reset(); if (KD.props) KD.props.hideAll(rig); if (S.onReset) S.onReset(); };

  let bgGroup = null; S.bgName = 'auto';
  S.setBackground = name => {                     // cambia el fondo (ver js/backgrounds.js)
    S.bgName = name; const sc = S.current;
    const b = sc.ownBackground ? KD.backgrounds.auto : (KD.backgrounds[name] || KD.backgrounds.auto);   // ownBackground: la escena trae su propio fondo
    if (bgGroup) { scene.remove(bgGroup); bgGroup = null; }
    scene.background = new THREE.Color(b.color ?? sc.background ?? C.BG);
    scene.fog = sc.fog ? new THREE.Fog(scene.background.clone(), sc.fog[0], sc.fog[1])
                       : (b.fog === false ? null : new THREE.Fog(scene.background.clone(), 9, 22));
    floor.visible = !(b.hideFloor || sc.hideFloor);
    if (b.build) { bgGroup = b.build(S); scene.add(bgGroup); }
  };

  S.load = name => {
    const sc = S.current = KD.scenes[name]; S.sceneName = name;
    props.clear(); rig.clearExtras();
    rig.root.visible = !sc.hideCharacter;          // escena "vacía": sin personaje
    rig.head.visible = true; Object.assign(rig.base, {x: 0, y: 0, z: 0, yaw: 0, scale: 1});      // posición base del personaje
    amb.color.set(0xffffff); amb.intensity = 0.35; key.color.set(0xffffff); key.intensity = 0.9; back.intensity = 2.2; rimLight.intensity = 1.1;   // luces de siempre
    Object.assign(key.shadow.camera, {left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 500}); key.shadow.camera.updateProjectionMatrix();   // sombra de siempre
    camera.up.set(0, 1, 0); camera.fov = 38; camera.near = 0.1; camera.far = 60; key.position.set(4, 8, 6); key.castShadow = true; camera.updateProjectionMatrix();
    S.setBackground(S.bgName);                    // el fondo elegido se conserva al cambiar de escena
    if (sc.setup) sc.setup(S);
    S.reset();
  };
  S.refresh = () => { props.clear(); rig.clearExtras(); if (S.current.setup) S.current.setup(S); };   // reconstruye la escena (textos nuevos) sin reiniciar
  S.parts = id => { const f = (S.current.fields || []).find(x => x.id === id); return KD.fields.parts(S.sceneName, f); };
  S.opt = id => { const o = (S.current.selects || []).find(x => x.id === id); return o ? KD.fields.get(S.sceneName, o) : null; };   // valor de un menú de la escena
  S.on = id => { const t = (S.current.toggles || []).find(x => x.id === id); return t ? !!KD.fields.get(S.sceneName, t) : false; };   // ¿casilla marcada?

  S.play = (gesture, dur = 2) => S.extra.push({gesture, at: (performance.now() - S.t0) / 1000, dur});

  S.update = now => {
    const dt = Math.min(Math.max((now - S.last) / 1000, 1 / 240), 1 / 20); S.last = now;
    const t = (now - S.t0) / 1000, sc = S.current, r = rig;
    r.rest();
    // movimiento base (siempre activo): respiración y balanceo suave
    r.bob = Math.sin(t * 2) * 0.06;
    r.to(r.root, 'y', Math.sin(t * 0.8) * 0.12 * (sc.sway ?? 1), 1);              // sc.sway: cuánto se balancea el cuerpo (0 = nada)
    r.to(r.head, 'y', Math.sin(t * 1.3) * 0.2, 1); r.to(r.head, 'z', Math.sin(t * 1.7) * 0.05, 1);
    // gestos de la escena + los que pruebes con el botón
    [...(sc.timeline || []), ...S.extra].forEach(c => {
      const lt = t - c.at; if (lt < 0) return;
      const g = KD.gestures[c.gesture];
            if (!g) { if (!c.avisado && S.onError) { c.avisado = true; S.onError('Falta el gesto "' + c.gesture + '" en gestures.js'); } return; }   // no congela la página
      if (lt > c.dur) {                           // el gesto ya terminó: avisa una sola vez (g.end)
        if (S.fired.has(c) && !S.ended.has(c)) { S.ended.add(c); if (typeof g !== 'function' && g.end) g.end(r); }
        return;
      }
      const p = lt / c.dur, w = KD.env(p);
      if (!S.fired.has(c)) { S.fired.add(c); if (S.onCue) S.onCue(c); if (typeof g !== 'function' && g.start) g.start(r); }
      if (typeof g === 'function') g(r, lt, w, p); else if (g.update) g.update(r, lt, w, p);
    });
    r.pop = sc.pop !== false ? Math.max(KD.easeOutBack(t), 0.001) : 1;
    r.step(dt);                                   // aquí actúa la física
    if (KD.props) KD.props.update(r);             // los dispositivos miran a la cámara
    if (sc.update) sc.update(t, S);
    if (sc.camera) sc.camera(t, camera, S);
    else { const a = Math.sin(t * 0.45) * 0.55, d = 12 - Math.min(t, 2) * 0.6;
           camera.position.set(Math.sin(a) * d, 3.8 + Math.sin(t * 0.5) * 0.4, Math.cos(a) * d); camera.lookAt(0, 3.3, 0); }
    renderer.render(scene, camera);
  };
  return S;
};