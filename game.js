import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const $ = s => document.querySelector(s);
const gameRoot = $('#game');

let scene, camera, renderer, clock, car, carBody;
let roadCurve, roadMesh, roadPoints = [];
let terrain, sky, sun, headlights = [], wheels = [];

let running = false;
let paused = false;
let startedAt = 0;
let elapsed = 0;
let distance = 0;
let nitro = 100;
let speed = 0;
let rpm = 900;
let gear = 1;
let steering = 0;
let yaw = 0;
let lateral = 0;
let vertical = 0;
let drift = 0;
let cameraMode = 0;

let weather = 'clear';
let timeOfDay = 'day';
let assists = true;
let selectedCar = 0;
let paintColor = '#e65b25';
let rimStyle = 'sport';

const keys = {};
const traffic = [];

const carSpecs = [
  {
    name: 'Vortex R',
    brand: 'AWD COUPE',
    desc: 'All-wheel drive • Balanced performance',
    power: 8.4,
    grip: 1.08,
    top: 285,
    color: '#e65b25'
  },
  {
    name: 'Apex GT',
    brand: 'MID-ENGINE',
    desc: 'Mid-engine • Razor-sharp response',
    power: 9.5,
    grip: .96,
    top: 318,
    color: '#d9dce2'
  },
  {
    name: 'Falcon RS',
    brand: 'TRACK SPECIAL',
    desc: 'Rear-engine • High-speed stability',
    power: 8.8,
    grip: 1.15,
    top: 302,
    color: '#1976d2'
  },
  {
    name: 'R35 Kuro',
    brand: 'TWIN TURBO',
    desc: 'Twin turbo • Strong launch control',
    power: 9.1,
    grip: 1.02,
    top: 295,
    color: '#292e37'
  },
  {
    name: 'M4 Competition',
    brand: 'SPORT SEDAN',
    desc: 'Front-engine • Confident handling',
    power: 8.1,
    grip: 1.12,
    top: 275,
    color: '#a8b4c5'
  },
  {
    name: 'AMG Blackline',
    brand: 'GRAND TOURER',
    desc: 'V8 character • Stable grand touring',
    power: 8.7,
    grip: 1.06,
    top: 290,
    color: '#d8d0bd'
  },
  {
    name: 'Mistral 720',
    brand: 'SUPERCAR',
    desc: 'Lightweight • Explosive acceleration',
    power: 9.8,
    grip: .99,
    top: 330,
    color: '#1b9a6c'
  }
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

init();

function init() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x91b6cf);
  scene.fog = new THREE.FogExp2(0x91b6cf, .0015);

  camera = new THREE.PerspectiveCamera(
    68,
    innerWidth / innerHeight,
    .1,
    1800
  );

  renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance'
  });

  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  gameRoot.appendChild(renderer.domElement);

  clock = new THREE.Clock();

  const hemi = new THREE.HemisphereLight(
    0xd9edff,
    0x303b32,
    2.0
  );

  scene.add(hemi);

  sun = new THREE.DirectionalLight(0xffe4c2, 3.1);
  sun.position.set(-120, 180, 70);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -130;
  sun.shadow.camera.right = 130;
  sun.shadow.camera.top = 130;
  sun.shadow.camera.bottom = -130;

  scene.add(sun);

  makeSky();
  makeWorld();
  makeCar();
  makeTraffic();
  setupUI();
  resize();
  animate();
}

function makeSky() {
  const g = new THREE.SphereGeometry(1500, 32, 18);

  const m = new THREE.MeshBasicMaterial({
    color: 0x86b2d0,
    side: THREE.BackSide
  });

  sky = new THREE.Mesh(g, m);
  scene.add(sky);

  const sunBall = new THREE.Mesh(
    new THREE.SphereGeometry(13, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0xffe0a5 })
  );

  sunBall.position.set(-400, 260, -800);
  scene.add(sunBall);
}

function heightAt(x, z) {
  return (
    2.4 * Math.sin(z * .0035) +
    1.6 * Math.sin(z * .009 + x * .004) +
    Math.sin(x * .018 + z * .006) * 1.1
  );
}

function centerAt(z) {
  return Math.sin(z * .0021) * 34 +
         Math.sin(z * .006) * 8;
}

function makeWorld() {
  const geo = new THREE.PlaneGeometry(
    1800,
    2400,
    150,
    190
  );

  geo.rotateX(-Math.PI / 2);

  const p = geo.attributes.position;

  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);

    const ridge =
      Math.abs(x) * .12 +
      Math.sin(x * .018 + z * .004) * 13 +
      Math.sin(z * .011) * 9;

    p.setY(
      i,
      Math.max(-2, ridge + heightAt(x, z) - 10)
    );
  }

  geo.computeVertexNormals();

  terrain = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      color: 0x435e48,
      roughness: 1,
      flatShading: false
    })
  );

  terrain.receiveShadow = true;
  scene.add(terrain);

  const pts = [];

  for (let i = 0; i <= 260; i++) {
    const z = 90 - i * 7.4;

    pts.push(
      new THREE.Vector3(
        centerAt(z),
        heightAt(centerAt(z), z) + .7,
        z
      )
    );
  }

  roadCurve = new THREE.CatmullRomCurve3(pts);
  roadPoints = pts;

  const roadGeo = new THREE.BufferGeometry();
  const verts = [];
  const uv = [];
  const indices = [];
  const seg = 1800;

  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const pt = roadCurve.getPoint(t);
    const tan = roadCurve.getTangent(t);

    const side = new THREE.Vector3(
      -tan.z,
      0,
      tan.x
    ).normalize();

    for (const s of [-1, 1]) {
      const v = pt.clone().addScaledVector(side, s * 7);
      v.y += .04;

      verts.push(v.x, v.y, v.z);
      uv.push(s === -1 ? 0 : 1, t * 80);
    }

    if (i < seg) {
      const a = i * 2;

      indices.push(
        a, a + 1, a + 2,
        a + 1, a + 3, a + 2
      );
    }
  }

  roadGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(verts, 3)
  );

  roadGeo.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(uv, 2)
  );

  roadGeo.setIndex(indices);
  roadGeo.computeVertexNormals();

  const roadMat = new THREE.MeshStandardMaterial({
    map: makeAsphaltTexture(),
    color: 0xffffff,
    roughness: .94,
    metalness: .02
  });

  roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  addRoadDetails();

  for (let i = 0; i < 620; i++) {
    const z = 70 - Math.random() * 1900;
    const side = Math.random() < .5 ? -1 : 1;

    const x = centerAt(z) + side * (16 + Math.random() * 90);
    const y = heightAt(x, z);

    if (Math.abs(x - centerAt(z)) < 14) continue;

    if (Math.random() < .72) {
      makeTree(x, y, z, Math.random() * .8 + .7);
    } else {
      makeRock(x, y, z);
    }
  }

  for (let i = 0; i < 22; i++) {
    const z = 40 - i * 85;

    makeSign(
      centerAt(z) + 13,
      heightAt(centerAt(z), z),
      z,
      i
    );
  }

  makeBridge(roadCurve.getPoint(.37));
  makeTunnel(roadCurve.getPoint(.68));
  makeWaterfall(-75, -4, -590);
}

function makeNoiseTexture(base, speckle, repeatX, repeatY, size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;

  const x = c.getContext('2d');

  x.fillStyle = base;
  x.fillRect(0, 0, size, size);

  for (let i = 0; i < 26000; i++) {
    const r = Math.random() * 2.2 + .25;

    x.globalAlpha = .035 + Math.random() * .12;
    x.fillStyle = speckle;
    x.beginPath();
    x.arc(
      Math.random() * size,
      Math.random() * size,
      r,
      0,
      Math.PI * 2
    );
    x.fill();
  }

  x.globalAlpha = 1;

  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;

  return t;
}

function makeAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;

  const x = c.getContext('2d');

  x.fillStyle = '#303438';
  x.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 42000; i++) {
    const v = 25 + Math.random() * 55;

    x.fillStyle =
      `rgba(${v},${v + 2},${v + 4},${Math.random() * .22})`;

    const r = Math.random() * 1.5 + .2;

    x.fillRect(
      Math.random() * 512,
      Math.random() * 512,
      r,
      r
    );
  }

  for (let i = 0; i < 22; i++) {
    x.strokeStyle = 'rgba(12,15,17,.16)';
    x.lineWidth = 1 + Math.random() * 2;
    x.beginPath();

    let px = Math.random() * 512;
    let py = Math.random() * 512;

    x.moveTo(px, py);

    for (let j = 0; j < 5; j++) {
      px += Math.random() * 30 - 15;
      py += Math.random() * 40;
      x.lineTo(px, py);
    }

    x.stroke();
  }

  const t = new THREE.CanvasTexture(c);

  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 80);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;

  return t;
}

function makeGroundTexture() {
  return makeNoiseTexture('#53634d', '#a0a17d', 22, 30);
}

function makeMountainRange() {
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x66777a,
    roughness: 1,
    flatShading: true
  });

  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xe4edf0,
    roughness: .92,
    flatShading: true
  });

  for (let i = 0; i < 34; i++) {
    const side = i % 2 ? 1 : -1;
    const z = -100 - i * 58 - Math.random() * 100;
    const x = side * (180 + Math.random() * 360);
    const h = 85 + Math.random() * 190;
    const r = 65 + Math.random() * 115;

    const g = new THREE.Group();

    const peak = new THREE.Mesh(
      new THREE.ConeGeometry(r, h, 7, 3),
      rockMat
    );

    peak.position.y = h * .48;
    peak.rotation.y = Math.random() * 2;
    peak.castShadow = true;
    g.add(peak);

    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(r * .43, h * .43, 7, 2),
      snowMat
    );

    cap.position.y = h * .82;
    cap.rotation.y = peak.rotation.y;
    g.add(cap);

    g.position.set(x, -8, z);
    scene.add(g);
  }
}

function addRoadDetails() {
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0xe9e5d8,
    roughness: .7
  });

  const yellowMat = new THREE.MeshStandardMaterial({
    color: 0xf3bd35,
    roughness: .8
  });

  const railMat = new THREE.MeshStandardMaterial({
    color: 0x68737b,
    metalness: .7,
    roughness: .35
  });

  for (let i = 0; i < 180; i++) {
    const t = i / 180;
    const p = roadCurve.getPoint(t);
    const tan = roadCurve.getTangent(t);

    const side = new THREE.Vector3(
      -tan.z,
      0,
      tan.x
    ).normalize();

    for (const s of [-1, 1]) {
      const line = new THREE.Mesh(
        new THREE.BoxGeometry(.16, .035, .9),
        edgeMat
      );

      line.position.copy(p).addScaledVector(side, s * 6.65);
      line.position.y += .1;
      line.rotation.y = Math.atan2(tan.x, tan.z);
      scene.add(line);

      if (i % 2 === 0) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(.18, .5, 7),
          railMat
        );

        rail.position.copy(p).addScaledVector(side, s * 8.1);
        rail.position.y += .85;
        rail.rotation.y = Math.atan2(tan.x, tan.z);
        rail.castShadow = true;
        scene.add(rail);

        const post = new THREE.Mesh(
          new THREE.BoxGeometry(.18, .8, .18),
          railMat
        );

        post.position.copy(rail.position);
        post.position.y -= .45;
        scene.add(post);
      }
    }

    if (i % 2 === 0) {
      const dash = new THREE.Mesh(
        new THREE.BoxGeometry(.16, .025, 3.3),
        yellowMat
      );

      dash.position.copy(p);
      dash.position.y += .11;
      dash.rotation.y = Math.atan2(tan.x, tan.z);
      scene.add(dash);
    }
  }
}

function makeTree(x, y, z, s) {
  const group = new THREE.Group();

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(.18 * s, .28 * s, 2.3 * s, 7),
    new THREE.MeshStandardMaterial({ color: 0x55402b })
  );

  trunk.position.y = 1.1 * s;
  group.add(trunk);

  for (let j = 0; j < 3; j++) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry((2.1 - j * .35) * s, 3.2 * s, 8),
      new THREE.MeshStandardMaterial({
        color: j === 0 ? 0x1c4537 : 0x285a43,
        roughness: 1
      })
    );

    cone.position.y = (2.2 + j * 1.3) * s;
    cone.castShadow = true;
    group.add(cone);
  }

  group.position.set(x, y, z);
  group.rotation.y = Math.random() * 6;
  group.scale.setScalar(s);

  scene.add(group);
}

function makeRock(x, y, z) {
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1 + Math.random() * 2, 1),
    new THREE.MeshStandardMaterial({
      color: Math.random() < .3 ? 0x737b80 : 0x4d5c5a,
      roughness: 1
    })
  );

  rock.position.set(x, y + .4, z);
  rock.scale.set(1.5, .8, 1.1);
  rock.rotation.set(Math.random(), Math.random(), Math.random());
  rock.castShadow = true;

  scene.add(rock);
}

function makeSign(x, y, z, i) {
  const g = new THREE.Group();

  const pole = new THREE.Mesh(
    new THREE.BoxGeometry(.12, 2.7, .12),
    new THREE.MeshStandardMaterial({
      color: 0x737a7e,
      metalness: .5
    })
  );

  pole.position.y = 1.3;
  g.add(pole);

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, .9, .12),
    new THREE.MeshStandardMaterial({
      color: i % 3 === 0 ? 0x17634d : 0x24506a,
      roughness: .8
    })
  );

  board.position.y = 2.4;
  g.add(board);

  g.position.set(x, y, z);
  g.lookAt(centerAt(z), y + 2, z - 5);

  scene.add(g);
}

function makeBridge(p) {
  const g = new THREE.Group();

  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(19, .65, 68),
    new THREE.MeshStandardMaterial({
      color: 0x626c70,
      roughness: .85
    })
  );

  deck.position.y = -1;
  g.add(deck);

  for (const x of [-8, 8]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(.25, 1.1, 68),
      new THREE.MeshStandardMaterial({
        color: 0x77838a,
        metalness: .6
      })
    );

    rail.position.set(x, -.2, 0);
    g.add(rail);
  }

  g.position.copy(p);
  g.position.y -= .4;

  scene.add(g);
}

function makeTunnel(p) {
  const g = new THREE.Group();

  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(8.4, 1.1, 10, 36, Math.PI),
    new THREE.MeshStandardMaterial({
      color: 0x626a6b,
      roughness: 1
    })
  );

  arch.rotation.z = Math.PI;
  arch.position.y = 0;
  g.add(arch);

  const dark = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 9),
    new THREE.MeshBasicMaterial({ color: 0x080d12 })
  );

  dark.position.set(0, 4, -.4);
  g.add(dark);

  g.position.copy(p);
  g.position.y += .5;
  g.rotation.y = Math.atan2(
    roadCurve.getTangent(.68).x,
    roadCurve.getTangent(.68).z
  );

  scene.add(g);
}

function makeWaterfall(x, y, z) {
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 34),
    new THREE.MeshStandardMaterial({
      color: 0x9ed9e7,
      transparent: true,
      opacity: .72,
      roughness: .15,
      metalness: .1
    })
  );

  water.position.set(x, 14, z);

  const cliff = new THREE.Mesh(
    new THREE.BoxGeometry(17, 35, 8),
    new THREE.MeshStandardMaterial({
      color: 0x535e5c,
      roughness: 1
    })
  );

  cliff.position.set(x, 12, z - 5);

  scene.add(cliff, water);
}

function buildCar() {
  const group = new THREE.Group();

  const paint = new THREE.MeshPhysicalMaterial({
    color: paintColor,
    metalness: .72,
    roughness: .22,
    clearcoat: 1,
    clearcoatRoughness: .12
  });

  const dark = new THREE.MeshStandardMaterial({
    color: 0x11161b,
    metalness: .6,
    roughness: .25
  });

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x172b3b,
    metalness: .35,
    roughness: .08,
    transparent: true,
    opacity: .78
  });

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(2.05, .62, 4.45),
    paint
  );

  body.position.y = .88;
  body.castShadow = true;
  group.add(body);

  const hood = new THREE.Mesh(
    new THREE.BoxGeometry(1.98, .22, 1.2),
    paint
  );

  hood.position.set(0, 1.18, -1.25);
  group.add(hood);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.62, .78, 1.95),
    glass
  );

  cabin.position.set(0, 1.48, .15);
  cabin.castShadow = true;
  group.add(cabin);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, .12, 1.45),
    paint
  );

  roof.position.set(0, 1.91, .12);
  group.add(roof);

  const front = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, .12, .08),
    dark
  );

  front.position.set(0, .98, -2.24);
  group.add(front);

  const rear = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, .13, .08),
    dark
  );

  rear.position.set(0, .98, 2.24);
  group.add(rear);

  for (const x of [-.72, .72]) {
    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(.48, .16, .08),
      new THREE.MeshStandardMaterial({
        color: 0xeaf7ff,
        emissive: 0xa9dfff,
        emissiveIntensity: 1.8
      })
    );

    lamp.position.set(x, 1.03, -2.25);
    group.add(lamp);
    headlights.push(lamp);

    const tail = new THREE.Mesh(
      new THREE.BoxGeometry(.5, .14, .08),
      new THREE.MeshStandardMaterial({
        color: 0xff2115,
        emissive: 0xff1200,
        emissiveIntensity: 1.2
      })
    );

    tail.position.set(x, 1.05, 2.25);
    group.add(tail);
  }

  for (const x of [-1.08, 1.08]) {
    const mirror = new THREE.Mesh(
      new THREE.BoxGeometry(.22, .16, .34),
      paint
    );

    mirror.position.set(x, 1.35, -.65);
    group.add(mirror);
  }

  const spoiler = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, .09, .35),
    dark
  );

  spoiler.position.set(0, 1.62, 1.88);
  group.add(spoiler);

  wheels = [];

  for (const x of [-1.06, 1.06]) {
    for (const z of [-1.48, 1.48]) {
      const w = new THREE.Group();

      w.position.set(x, .55, z);

      const tire = new THREE.Mesh(
        new THREE.CylinderGeometry(.48, .48, .32, 24),
        new THREE.MeshStandardMaterial({
          color: 0x101215,
          roughness: .95
        })
      );

      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      w.add(tire);

      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(.29, .29, .34, 16),
        new THREE.MeshStandardMaterial({
          color:
            rimStyle === 'dark' ? 0x1b2026 :
            rimStyle === 'bright' ? 0xc5cbd0 :
            0x59636c,
          metalness: .85,
          roughness: .25
        })
      );

      rim.rotation.z = Math.PI / 2;
      w.add(rim);

      for (let k = 0; k < 8; k++) {
        const spoke = new THREE.Mesh(
          new THREE.BoxGeometry(.035, .5, .045),
          new THREE.MeshStandardMaterial({
            color: 0xb4bdc4,
            metalness: .8
          })
        );

        spoke.rotation.x = k * Math.PI / 4;
        spoke.position.x = .18;
        w.add(spoke);
      }

      group.add(w);
      wheels.push(w);
    }
  }

  const grille = new THREE.Mesh(
    new THREE.BoxGeometry(.82, .2, .055),
    new THREE.MeshStandardMaterial({
      color: 0x080b0e,
      metalness: .25,
      roughness: .65
    })
  );

  grille.position.set(0, .72, -2.26);
  group.add(grille);

  for (const x of [-.88, .88]) {
    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(.16, .2, 2.65),
      dark
    );

    skirt.position.set(x, .56, .05);
    group.add(skirt);

    const vent = new THREE.Mesh(
      new THREE.BoxGeometry(.08, .24, .62),
      dark
    );

    vent.position.set(x, .94, -.2);
    group.add(vent);
  }

  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(1.48, .035, 1.08),
    glass
  );

  windshield.position.set(0, 1.72, -.42);
  windshield.rotation.x = -.28;
  group.add(windshield);

  const rearGlass = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, .035, .92),
    glass
  );

  rearGlass.position.set(0, 1.72, .72);
  rearGlass.rotation.x = .3;
  group.add(rearGlass);

  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(.72, .18, .035),
    new THREE.MeshStandardMaterial({
      color: 0xc8d0d4,
      roughness: .7
    })
  );

  plate.position.set(0, .78, 2.27);
  group.add(plate);

  const dash = new THREE.Mesh(
    new THREE.BoxGeometry(1.35, .13, .35),
    dark
  );

  dash.position.set(0, 1.28, -.43);
  group.add(dash);

  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x171b20,
    roughness: .8
  });

  for (const x of [-.42, .42]) {
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(.48, .58, .5),
      seatMat
    );

    seat.position.set(x, 1.22, .68);
    group.add(seat);
  }

  return group;
}

function makeCar() {
  if (car) scene.remove(car);

  headlights = [];
  car = buildCar();
  scene.add(car);

  const spawn = roadCurve.getPointAt(0);

  car.position.set(
    spawn.x,
    spawn.y + .7,
    spawn.z
  );

  car.rotation.y = 0;
  camera.position.set(0, 5, 12);
}

function makeTraffic() {
  for (let i = 0; i < 13; i++) {
    const g = new THREE.Group();

    const c = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, .65, 4),
      new THREE.MeshStandardMaterial({
        color: [
          0x9ca8b0,
          0x263b50,
          0xc4c1b7,
          0x7e2720
        ][i % 4],
        metalness: .4,
        roughness: .35
      })
    );

    c.position.y = .8;
    g.add(c);

    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, .7, 1.8),
      new THREE.MeshStandardMaterial({
        color: 0x263744,
        metalness: .3,
        roughness: .15
      })
    );

    cab.position.set(0, 1.35, .1);
    g.add(cab);

    g.userData = {
      z: -100 - i * 125,
      lane: i % 2 ? 3.3 : -3.3,
      speed: 16 + (i % 4) * 5
    };

    g.position.set(
      centerAt(g.userData.z) + g.userData.lane,
      .4,
      g.userData.z
    );

    scene.add(g);
    traffic.push(g);
  }
}

function setupUI() {
  $('#carList').innerHTML = carSpecs.map((c, i) => `
    <button class="car-option ${i === 0 ? 'active' : ''}" data-car="${i}">
      <span>
        <b>${c.name}</b><br>
        <small>${c.brand}</small>
      </span>
      <b>${String(c.top).padStart(3, '0')}<small> KM/H</small></b>
    </button>
  `).join('');

  $('#carList').addEventListener('click', e => {
    const b = e.target.closest('[data-car]');
    if (!b) return;
    selectCar(+b.dataset.car);
  });

  $('#startBtn').onclick = () => startGame('FREE ROAM');
  $('#garageBtn').onclick = () => showPanel('garage');
  $('#openSettings').onclick = () => showPanel('settings');

  $('#garageDrive').onclick = () => {
    hidePanels();
    startGame('FREE ROAM');
  };

  $('#pauseBtn').onclick = pauseGame;

  $('#resumeBtn').onclick = () => {
    paused = false;
    $('#pauseMenu').classList.add('hidden');
  };

  $('#restartBtn').onclick = () => {
    paused = false;
    $('#pauseMenu').classList.add('hidden');
    startGame('FREE ROAM');
  };

  $('#menuBtn').onclick = () => {
    paused = false;
    running = false;
    $('#pauseMenu').classList.add('hidden');
    $('#hud').classList.add('hidden');
    $('#mainMenu').classList.remove('hidden');
  };

  $('#paint').oninput = e => {
    paintColor = e.target.value;
    makeCar();
  };

  $('#rimStyle').onchange = e => {
    rimStyle = e.target.value;
    makeCar();
  };

  $('#settingsApply').onclick = () => {
    weather = $('#weatherSelect').value;
    timeOfDay = $('#timeSelect').value;
    assists = $('#assistSelect').value === 'on';

    applyAtmosphere();

    $('#weatherLabel').textContent =
      weather.toUpperCase() + ' • ' + timeOfDay.toUpperCase();

    hidePanels();
  };

  $('#mainMenu').addEventListener('click', e => {
    if (e.target.id === 'settingsBtn') {
      showPanel('settings');
    }
  });

  document.querySelectorAll('[data-close]').forEach(b => {
    b.onclick = hidePanels;
  });

  window.addEventListener('keydown', e => {
    keys[e.code] = true;

    if (e.code === 'KeyC' && !e.repeat) {
      cameraMode = (cameraMode + 1) % 2;
    }

    if (e.code === 'Escape') {
      running && !paused ? pauseGame() : null;
    }
  });

  window.addEventListener('keyup', e => {
    keys[e.code] = false;
  });

  document.querySelectorAll('#mobileControls button').forEach(b => {
    const code = b.dataset.key;

    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      keys[code] = true;
    });

    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => {
      b.addEventListener(ev, () => keys[code] = false);
    });
  });

  window.addEventListener('resize', resize);
}

function selectCar(i) {
  selectedCar = i;

  const c = carSpecs[i];

  $('#carName').textContent = c.name;
  $('#carDesc').textContent = c.desc;

  $('#carSwatch').style.background =
    `linear-gradient(145deg,${c.color},#171b20)`;

  document.querySelectorAll('.car-option').forEach(b => {
    b.classList.toggle('active', +b.dataset.car === i);
  });

  paintColor = c.color;
  $('#paint').value = c.color;

  makeCar();
}

function showPanel(id) {
  $('#' + id).classList.remove('hidden');
}

function hidePanels() {
  $('#garage').classList.add('hidden');
  $('#settings').classList.add('hidden');
}

function startGame(mode) {
  running = true;
  paused = false;
  elapsed = 0;
  startedAt = performance.now();
  speed = 0;
  nitro = 100;
  distance = 0;
  yaw = 0;
  lateral = 0;

  makeCar();

  $('#mainMenu').classList.add('hidden');
  $('#hud').classList.remove('hidden');
  $('#mobileControls').classList.remove('hidden');
  $('#modeLabel').textContent = mode;

  toast('FIND YOUR LINE');
}

function pauseGame() {
  if (!running) return;

  paused = true;
  $('#pauseMenu').classList.remove('hidden');
}

function applyAtmosphere() {
  let bg =
    timeOfDay === 'night' ? 0x07101c :
    timeOfDay === 'sunset' ? 0x9d6555 :
    0x91b6cf;

  scene.background.setHex(bg);
  sky.material.color.setHex(bg);

  scene.fog.color.setHex(
    weather === 'fog' ? 0xb8c4c8 : bg
  );

  scene.fog.density =
    weather === 'fog' ? .006 :
    weather === 'rain' ? .0026 :
    .0015;

  sun.intensity =
    timeOfDay === 'night' ? .25 :
    timeOfDay === 'sunset' ? 1.65 :
    3.1;

  sun.color.setHex(
    timeOfDay === 'sunset' ? 0xffa16d : 0xffe4c2
  );

  hemi.intensity = timeOfDay === 'night' ? .45 : 1.9;
}

let toastTimer;

function toast(t) {
  $('#toast').textContent = t;
  $('#toast').classList.add('show');

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    $('#toast').classList.remove('show');
  }, 1700);
}

function getRoad(t) {
  return roadCurve.getPointAt(clamp(t, 0, 1));
}

function update(dt) {
  if (!running || paused) return;

  elapsed += dt;

  const spec = carSpecs[selectedCar];

  const forward = keys.KeyW || keys.ArrowUp;
  const back = keys.KeyS || keys.ArrowDown;
  const left = keys.KeyA || keys.ArrowLeft;
  const right = keys.KeyD || keys.ArrowRight;
  const hand = keys.Space;

  const boost =
    (keys.ShiftLeft || keys.ShiftRight) &&
    nitro > 0 &&
    forward;

  const accel = spec.power * (boost ? 1.7 : 1);

  speed +=
    (forward ? accel * dt * 5 : 0) -
    (back ? 18 * dt : 0) -
    (forward ? 0 : 5.8 * dt);

  speed = clamp(speed, 0, spec.top + (boost ? 24 : 0));

  if (boost) {
    nitro = Math.max(0, nitro - 28 * dt);
  } else {
    nitro = Math.min(100, nitro + 5.5 * dt);
  }

  const steerInput = (left ? 1 : 0) - (right ? 1 : 0);

  const steerStrength = lerp(
    .85,
    .28,
    clamp(speed / 240, 0, 1)
  );

  steering = lerp(
    steering,
    steerInput * steerStrength,
    dt * 5
  );

  const grip =
    spec.grip *
    (assists ? 1 : 0.84) *
    (weather === 'rain' ? .76 : 1);

  const driftFactor = hand ? 1.8 : 1;

  yaw += steering * speed * .00095 * dt * 60 * driftFactor;

  const move = speed / 3.6 * dt;

  lateral += Math.sin(yaw) * move * 1.7;

  const t = clamp((distance + move) / 1900, 0, .999);

  const road = getRoad(t);
  const tangent = roadCurve.getTangentAt(t);
  const roadHeading = Math.atan2(tangent.x, tangent.z);

  lateral = clamp(
    lateral + steering * move * .52,
    -12,
    12
  );

  const targetX = road.x + lateral;
  const targetZ = road.z;

  distance += move;

  const off = Math.abs(lateral) > 6.4;
  const friction = off ? .48 : grip;

  speed *= off ? Math.max(.90, 1 - dt * .8) : 1;

  car.position.x = lerp(
    car.position.x,
    targetX,
    dt * 2.4
  );

  car.position.z = lerp(
    car.position.z,
    targetZ,
    1
  );

  car.position.y =
    road.y + .62 + Math.sin(elapsed * speed * .015) * .025;

  car.rotation.y = -roadHeading + yaw * .6;

  car.rotation.z = lerp(
    car.rotation.z,
    steering * .12 + (off ? -.1 : 0),
    dt * 3
  );

  wheels.forEach((w, i) => {
    w.rotation.x -= move * 2.2;

    if (i < 2) {
      w.rotation.y = steering * .45;
    }
  });

  drift = lerp(
    drift,
    hand && speed > 45 ? 1 : off ? .7 : 0,
    dt * 4
  );

  rpm = 900 + speed / spec.top * 6200;

  gear = clamp(
    Math.floor(speed / (spec.top / 6)) + 1,
    1,
    6
  );

  traffic.forEach(v => {
    v.userData.z += v.userData.speed * dt;

    const z = v.userData.z;

    if (z > 100) {
      v.userData.z = -1700 - Math.random() * 100;
      v.userData.lane = Math.random() < .5 ? -3.2 : 3.2;
    }

    v.position.z = z;
    v.position.x = centerAt(z) + v.userData.lane;

    if (
      Math.abs(v.position.z - car.position.z) < 3.2 &&
      Math.abs(v.position.x - car.position.x) < 2.2
    ) {
      speed *= .965;
      toast('CONTACT');
    }
  });

  if (boost) {
    car.position.y += .03;
  }

  const behind =
    cameraMode === 0
      ? new THREE.Vector3(
          Math.sin(car.rotation.y) * 11,
          5.1,
          Math.cos(car.rotation.y) * 11
        )
      : new THREE.Vector3(0, 1.55, -.25);

  const desired = car.position.clone().add(behind);

  if (cameraMode === 0) {
    desired.z += 2.5;

    camera.position.lerp(
      desired,
      1 - Math.pow(.001, dt)
    );

    camera.lookAt(
      car.position.clone()
        .add(new THREE.Vector3(0, 1, 0))
        .addScaledVector(
          new THREE.Vector3(
            Math.sin(car.rotation.y),
            0,
            Math.cos(car.rotation.y)
          ),
          -8
        )
    );
  } else {
    camera.position.lerp(
      desired,
      1 - Math.pow(.001, dt)
    );

    const look = car.position.clone().add(
      new THREE.Vector3(
        Math.sin(car.rotation.y) * 30,
        1.4,
        Math.cos(car.rotation.y) * 30
      )
    );

    camera.lookAt(look);
  }

  $('#speed').textContent =
    String(Math.round(speed)).padStart(3, '0');

  $('#gear').textContent = gear;

  $('#rpmFill').style.width =
    clamp((rpm - 900) / 6200 * 100, 0, 100) + '%';

  $('#nitroFill').style.width = nitro + '%';
  $('#nitroPct').textContent = Math.round(nitro) + '%';
  $('#timer').textContent = formatTime(elapsed);

  $('#checkpoint').textContent =
    off
      ? 'OFF ROAD • FIND THE ASPHALT'
      : 'ALPINE PASS • ' + Math.round(distance) + ' M';

  drawMap();
}

function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = (t % 60).toFixed(1).padStart(4, '0');

  return String(m).padStart(2, '0') + ':' + s;
}

function drawMap() {
  const c = $('#map');
  const ctx = c.getContext('2d');

  ctx.clearRect(0, 0, 150, 150);
  ctx.strokeStyle = '#56616d';
  ctx.lineWidth = 7;
  ctx.beginPath();

  for (let i = 0; i <= 100; i++) {
    const p = getRoad(i / 100);

    const x = 75 + (p.x - centerAt(0)) * 1.15;
    const y = 75 + p.z * .09;

    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }

  ctx.stroke();

  ctx.fillStyle = '#ff642e';
  ctx.beginPath();
  ctx.arc(75, 75, 5, 0, Math.PI * 2);
  ctx.fill();
}

function resize() {
  if (!renderer) return;

  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
}

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), .04);

  update(dt);
  renderer.render(scene, camera);
}