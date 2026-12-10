/* =========================================================================
   DONA NICE — modelos provisórios feitos em código
   Ficam no ar até os .glb do Tripo3D chegarem em assets/models/.
   ========================================================================= */
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/* ---------- utilidades ---------- */
let semente = 20261208;
function rnd() {
  semente = (semente + 0x6d2b79f5) | 0;
  let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const entre = (a, b) => a + (b - a) * rnd();
const TAU = Math.PI * 2;

function tela(l, a = l) {
  const c = document.createElement('canvas');
  c.width = l;
  c.height = a;
  return [c, c.getContext('2d')];
}

function ruido(x, y, z) {
  return (
    Math.sin(x * 3.1 + y * 1.7 + 0.3) * Math.sin(y * 4.3 - z * 2.1 + 1.9) * Math.sin(z * 3.7 + x * 2.3 + 4.1) * 0.65 +
    Math.sin(x * 9.3 + z * 7.1) * Math.sin(y * 8.7 + x * 5.3 + 2.0) * Math.sin(z * 10.1 - y * 6.3) * 0.35
  );
}

/* ---------- texturas ---------- */
export function texBrilho() {
  const [c, g] = tela(128);
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.22, 'rgba(255,255,255,.55)');
  r.addColorStop(0.55, 'rgba(255,255,255,.13)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function texFumaca() {
  const [c, g] = tela(128);
  for (let i = 0; i < 30; i++) {
    const a = rnd() * TAU;
    const d = rnd() * 20;
    const x = 64 + Math.cos(a) * d;
    const y = 64 + Math.sin(a) * d;
    const r = entre(14, 36);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,.15)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  return new THREE.CanvasTexture(c);
}

function texBrasa() {
  const [c, g] = tela(256, 128);
  g.fillStyle = '#1c0603';
  g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 280; i++) {
    const x = rnd() * 256;
    const y = rnd() * 128;
    const r = entre(3, 11);
    const q = rnd();
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, q > 0.72 ? 'rgba(255,220,130,.95)' : q > 0.35 ? 'rgba(255,122,32,.9)' : 'rgba(196,44,10,.82)');
    gr.addColorStop(1, 'rgba(120,20,0,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  for (let i = 0; i < 80; i++) {
    g.fillStyle = 'rgba(10,4,2,.78)';
    g.beginPath();
    g.ellipse(rnd() * 256, rnd() * 128, entre(2, 7), entre(2, 4), rnd() * 3, 0, TAU);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function texGrade() {
  const [c, g] = tela(64);
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(0, 32);
  g.lineTo(32, 0);
  g.lineTo(64, 32);
  g.lineTo(32, 64);
  g.closePath();
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function texGrelhado() {
  const [c, g] = tela(256);
  const base = g.createRadialGradient(128, 128, 20, 128, 128, 170);
  base.addColorStop(0, '#7a3a1e');
  base.addColorStop(0.7, '#5c2814');
  base.addColorStop(1, '#3a180c');
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const q = rnd();
    g.fillStyle = q > 0.6 ? 'rgba(160,84,40,.35)' : 'rgba(30,12,6,.35)';
    g.beginPath();
    g.arc(rnd() * 256, rnd() * 256, entre(0.8, 3.2), 0, TAU);
    g.fill();
  }
  // veios de gordura
  g.strokeStyle = 'rgba(236,206,160,.5)';
  g.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    g.lineWidth = entre(1.5, 4);
    g.beginPath();
    const x = entre(40, 216);
    const y = entre(60, 200);
    g.moveTo(x, y);
    g.bezierCurveTo(x + entre(-30, 30), y + entre(-20, 20), x + entre(-40, 40), y + entre(-30, 30), x + entre(-60, 60), y + entre(-40, 40));
    g.stroke();
  }
  // marcas da grelha
  g.save();
  g.translate(128, 128);
  g.rotate(-0.62);
  g.fillStyle = 'rgba(20,8,4,.86)';
  for (let i = -5; i <= 5; i++) g.fillRect(-200, i * 34 - 5, 400, 10);
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.offset.set(0.5, 0.5);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* =========================================================================
   Miolo da câmara: grelha, brasa, clarão e luz de fogo.
   Usado na defumadora provisória e também dentro do GLB do Tripo.
   L = comprimento da câmara, R = raio do tambor.
   ========================================================================= */
export function criarMiolo(L, R, { grelha = true, casca = false, brilhoTex = null } = {}) {
  const g = new THREE.Group();

  if (grelha) {
    const aco = new THREE.MeshStandardMaterial({ color: 0x9c9c9c, metalness: 1, roughness: 0.32 });
    const barra = new THREE.CylinderGeometry(R * 0.02, R * 0.02, 1, 6);
    const n = 12;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(barra, aco);
      m.rotation.z = Math.PI / 2;
      m.scale.y = L * 0.95;
      m.position.set(0, -R * 0.06, THREE.MathUtils.lerp(-R * 0.9, R * 0.9, i / (n - 1)));
      g.add(m);
    }
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(barra, aco);
      m.rotation.x = Math.PI / 2;
      m.scale.y = R * 1.82;
      m.position.set(THREE.MathUtils.lerp(-L * 0.46, L * 0.46, i / 4), -R * 0.085, 0);
      g.add(m);
    }
    const brasa = new THREE.Mesh(
      new THREE.PlaneGeometry(L * 0.94, R * 1.5),
      new THREE.MeshBasicMaterial({ map: texBrasa(), toneMapped: false, fog: false })
    );
    brasa.rotation.x = -Math.PI / 2;
    brasa.position.y = -R * 0.55;
    g.add(brasa);
  }

  if (casca) {
    // forro escuro para o interior de um GLB oco
    const escuro = new THREE.MeshStandardMaterial({ color: 0x080606, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    const geo = new THREE.CylinderGeometry(R * 0.96, R * 0.96, L * 0.98, 32, 1, false, Math.PI * 0.82, Math.PI * 1.36);
    geo.rotateZ(Math.PI / 2);
    g.add(new THREE.Mesh(geo, escuro));
  }

  const brilho = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: brilhoTex || texBrilho(),
      color: 0xff6a1a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    })
  );
  brilho.scale.set(R * 4.2, R * 3.2, 1);
  brilho.position.set(0, -R * 0.15, R * 0.2);
  g.add(brilho);

  const luz = new THREE.PointLight(0xff7a2e, 0, 0, 2);
  luz.position.set(0, R * 0.2, R * 0.25);
  g.add(luz);

  return { grupo: g, brilho, luz };
}

/* =========================================================================
   Defumadora provisória (inspirada na da casa: tambor preto, aros vermelhos,
   chaminé, fornalha lateral, prateleira de tela e reboque com rodas).
   Comprimento no eixo X, tampa abrindo para +Z.
   ========================================================================= */
export function criarDefumadora({ brilhoTex = null } = {}) {
  const g = new THREE.Group();
  const R = 0.42;
  const L = 1.5;
  const Y = 1.05;
  const T1 = Math.PI * 0.6; // onde a tampa termina (dobradiça)
  const X0 = -0.45; // início da tampa
  const X1 = 0.7; // fim da tampa
  const Lt = X1 - X0;
  const Xc = (X0 + X1) / 2;

  const preto = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.82, roughness: 0.4, side: THREE.DoubleSide });
  const fosco = new THREE.MeshStandardMaterial({ color: 0x0f0f11, metalness: 0.5, roughness: 0.78 });
  const vermelho = new THREE.MeshStandardMaterial({ color: 0xd0151d, metalness: 0.3, roughness: 0.36 });
  const aco = new THREE.MeshStandardMaterial({ color: 0xb4b4b4, metalness: 1, roughness: 0.28 });
  const borracha = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, metalness: 0, roughness: 0.92 });
  const tela = new THREE.MeshStandardMaterial({ color: 0x55555a, metalness: 0.9, roughness: 0.45, map: texGrade(), alphaTest: 0.5, side: THREE.DoubleSide });
  const casca = new THREE.MeshStandardMaterial({ color: 0x4a2e1b, roughness: 0.95 });
  const lenho = new THREE.MeshStandardMaterial({ color: 0xc09058, roughness: 0.85 });
  const fogo = new THREE.MeshBasicMaterial({ color: 0xff7a1f, toneMapped: false, fog: false });

  const add = (geo, mat, x = 0, y = 0, z = 0, pai = g) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    pai.add(m);
    return m;
  };

  /* tambor */
  const corpoGeo = new THREE.CylinderGeometry(R, R, L, 56, 1, true, T1, TAU - T1);
  corpoGeo.rotateZ(Math.PI / 2);
  add(corpoGeo, preto, 0, Y, 0);
  const fixoGeo = new THREE.CylinderGeometry(R, R, X0 + L / 2, 28, 1, true, 0, T1);
  fixoGeo.rotateZ(Math.PI / 2);
  add(fixoGeo, preto, (X0 - L / 2) / 2, Y, 0);
  const fixo2Geo = new THREE.CylinderGeometry(R, R, L / 2 - X1, 28, 1, true, 0, T1);
  fixo2Geo.rotateZ(Math.PI / 2);
  add(fixo2Geo, preto, (X1 + L / 2) / 2, Y, 0);
  for (const sx of [-1, 1]) {
    const disco = add(new THREE.CircleGeometry(R, 48), preto, (sx * L) / 2, Y, 0);
    disco.rotation.y = (sx * Math.PI) / 2;
  }
  for (const x of [-L / 2 + 0.02, X0, L / 2 - 0.02]) {
    const anel = add(new THREE.TorusGeometry(R + 0.004, 0.04, 14, 56), vermelho, x, Y, 0);
    anel.rotation.y = Math.PI / 2;
  }

  /* tampa (gira na dobradiça) */
  const hy = R * Math.sin(T1);
  const hz = R * Math.cos(T1);
  const tampa = new THREE.Group();
  tampa.position.set(Xc, Y + hy, hz);
  g.add(tampa);
  const Rt = R + 0.012;
  const tampaGeo = new THREE.CylinderGeometry(Rt, Rt, Lt - 0.06, 44, 1, true, 0, T1);
  tampaGeo.rotateZ(Math.PI / 2);
  tampaGeo.translate(0, -hy, -hz);
  add(tampaGeo, preto, 0, 0, 0, tampa);
  // puxador
  const th = Math.PI * 0.09;
  const rp = Rt + 0.085;
  const puxador = add(new THREE.CylinderGeometry(0.02, 0.02, Lt * 0.72, 12), vermelho, 0, rp * Math.sin(th) - hy, rp * Math.cos(th) - hz, tampa);
  puxador.rotation.z = Math.PI / 2;
  for (const sx of [-1, 1]) {
    const rb = Rt + 0.04;
    const b = add(new THREE.CylinderGeometry(0.012, 0.012, 0.09, 8), aco, sx * Lt * 0.3, rb * Math.sin(th) - hy, rb * Math.cos(th) - hz, tampa);
    b.rotation.x = Math.PI / 2 - th;
  }
  // termômetro
  const tt = Math.PI * 0.27;
  const termo = new THREE.Group();
  termo.position.set(Lt * 0.2, (Rt + 0.012) * Math.sin(tt) - hy, (Rt + 0.012) * Math.cos(tt) - hz);
  termo.rotation.x = Math.PI / 2 - tt;
  tampa.add(termo);
  add(new THREE.CylinderGeometry(0.058, 0.058, 0.02, 24), aco, 0, 0, 0, termo);
  add(new THREE.CylinderGeometry(0.047, 0.047, 0.024, 24), new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.5 }), 0, 0, 0, termo);
  add(new THREE.BoxGeometry(0.006, 0.026, 0.04), vermelho, 0, 0, -0.012, termo);

  /* interior */
  const miolo = criarMiolo(Lt - 0.04, R, { brilhoTex });
  miolo.grupo.position.set(Xc, Y, 0);
  g.add(miolo.grupo);
  const ancGrelha = new THREE.Object3D();
  ancGrelha.position.set(Xc, Y + 0.06, 0.02);
  g.add(ancGrelha);

  /* chaminé */
  const cx = (X0 - L / 2) / 2;
  add(new THREE.CylinderGeometry(0.068, 0.068, 0.82, 22), preto, cx, Y + R + 0.38, 0);
  const cAnel = add(new THREE.TorusGeometry(0.07, 0.013, 8, 22), vermelho, cx, Y + R + 0.62, 0);
  cAnel.rotation.x = Math.PI / 2;
  add(new THREE.ConeGeometry(0.115, 0.07, 22), preto, cx, Y + R + 0.86, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    add(new THREE.CylinderGeometry(0.006, 0.006, 0.07, 6), aco, cx + Math.cos(a) * 0.06, Y + R + 0.805, Math.sin(a) * 0.06);
  }
  const ancChamine = new THREE.Object3D();
  ancChamine.position.set(cx, Y + R + 0.84, 0);
  g.add(ancChamine);

  /* fornalha */
  const fx = L / 2 + 0.3;
  const fy = Y - 0.2;
  add(new THREE.BoxGeometry(0.52, 0.5, 0.56), preto, fx, fy, 0);
  add(new THREE.BoxGeometry(0.56, 0.03, 0.6), preto, fx, fy + 0.265, 0);
  add(new THREE.BoxGeometry(0.1, 0.3, 0.4), preto, L / 2 + 0.02, fy + 0.02, 0);
  const porta = add(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 30), preto, fx + 0.265, fy, 0);
  porta.rotation.z = Math.PI / 2;
  const pAnel = add(new THREE.TorusGeometry(0.17, 0.016, 8, 30), vermelho, fx + 0.28, fy, 0);
  pAnel.rotation.y = Math.PI / 2;
  add(new THREE.BoxGeometry(0.03, 0.03, 0.14), aco, fx + 0.3, fy, 0);
  for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.09, 0.022, 0.012), fogo, fx - 0.13 + i * 0.13, fy - 0.16, 0.283);
  add(new THREE.BoxGeometry(0.03, 0.03, 0.3), vermelho, fx, fy + 0.3, 0.2);

  /* prateleira frontal de tela */
  const pz = R + 0.17;
  const py = Y - 0.03;
  const prat = add(new THREE.PlaneGeometry(Lt, 0.3), tela.clone(), Xc, py, pz);
  prat.rotation.x = -Math.PI / 2;
  prat.material.map = tela.map.clone();
  prat.material.map.repeat.set(Lt / 0.055, 0.3 / 0.055);
  add(new THREE.BoxGeometry(Lt + 0.04, 0.025, 0.025), fosco, Xc, py, pz + 0.15);
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(0.025, 0.025, 0.32), fosco, Xc + (sx * Lt) / 2, py, pz);
    const mao = add(new THREE.BoxGeometry(0.02, 0.02, 0.36), fosco, Xc + sx * (Lt / 2 - 0.1), py - 0.12, pz - 0.03);
    mao.rotation.x = 0.72;
  }

  /* chassi do reboque */
  const yc = 0.44;
  for (const sz of [-1, 1]) add(new THREE.BoxGeometry(2.42, 0.05, 0.05), fosco, 0.14, yc, sz * 0.3);
  for (const x of [-1.05, -0.35, 0.45, 1.33]) add(new THREE.BoxGeometry(0.05, 0.05, 0.65), fosco, x, yc, 0);
  const hPe = Y - 0.295 - yc;
  for (const sx of [-0.56, 0.56]) for (const sz of [-0.3, 0.3]) add(new THREE.BoxGeometry(0.05, hPe, 0.05), fosco, sx, yc + hPe / 2, sz);
  for (const sz of [-0.2, 0.2]) add(new THREE.BoxGeometry(0.05, fy - 0.25 - yc, 0.05), fosco, fx, yc + (fy - 0.25 - yc) / 2, sz);
  // lenha na prateleira de baixo
  const rack = add(new THREE.PlaneGeometry(1.25, 0.58), tela.clone(), 0.05, yc + 0.03, 0);
  rack.rotation.x = -Math.PI / 2;
  rack.material.map = tela.map.clone();
  rack.material.map.repeat.set(1.25 / 0.055, 0.58 / 0.055);
  const toras = [
    [-0.42, 0.085, 0.08], [-0.24, 0.08, 0.075], [-0.06, 0.09, 0.085], [0.13, 0.08, 0.075], [0.31, 0.085, 0.08], [0.49, 0.075, 0.07],
    [-0.33, 0.235, 0.07], [-0.15, 0.24, 0.075], [0.04, 0.245, 0.07], [0.22, 0.235, 0.072],
  ];
  for (const [x, dy, r] of toras) {
    const t = add(new THREE.CylinderGeometry(r, r * entre(0.9, 1.05), entre(0.44, 0.54), 10), [casca, lenho, lenho], x, yc + 0.03 + dy, entre(-0.02, 0.02));
    t.rotation.x = Math.PI / 2;
    t.rotation.z = entre(-0.08, 0.08);
  }
  // eixo, rodas e para-lamas
  const xr = -0.12;
  const yr = 0.275;
  const eixo = add(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 10), fosco, xr, yr, 0);
  eixo.rotation.x = Math.PI / 2;
  for (const sz of [-1, 1]) {
    add(new THREE.TorusGeometry(0.19, 0.082, 14, 32), borracha, xr, yr, sz * 0.47);
    const cubo = add(new THREE.CylinderGeometry(0.115, 0.115, 0.1, 22), vermelho, xr, yr, sz * 0.47);
    cubo.rotation.x = Math.PI / 2;
    const calota = add(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 14), aco, xr, yr, sz * 0.47);
    calota.rotation.x = Math.PI / 2;
    const paraGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.2, 22, 1, true, Math.PI / 2, Math.PI);
    paraGeo.rotateX(Math.PI / 2);
    add(paraGeo, preto, xr, yr, sz * 0.47);
    add(new THREE.BoxGeometry(0.3, 0.13, 0.05), fosco, xr, 0.37, sz * 0.3);
  }
  // lança, engate e pé de apoio
  add(new THREE.BoxGeometry(0.6, 0.05, 0.07), fosco, -1.36, yc, 0);
  add(new THREE.BoxGeometry(0.1, 0.07, 0.09), aco, -1.68, yc, 0);
  add(new THREE.CylinderGeometry(0.02, 0.02, yc, 8), aco, -1.5, yc / 2, 0);
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.015, 14), aco, -1.5, 0.008, 0);
  add(new THREE.CylinderGeometry(0.02, 0.02, yc, 8), aco, 1.3, yc / 2, 0.3);
  add(new THREE.CylinderGeometry(0.02, 0.02, yc, 8), aco, 1.3, yc / 2, -0.3);

  return {
    objeto: g,
    tampa,
    angulo: 1.82,
    ancoras: { grelha: ancGrelha, chamine: ancChamine },
    brilho: miolo.brilho,
    luz: miolo.luz,
    medidas: { comprimento: Lt - 0.04, raio: R },
  };
}

/* =========================================================================
   Pratos provisórios
   ========================================================================= */

/* Costela bovina defumada (beef ribs): três ossos e casca escura. */
export function criarCostela() {
  const g = new THREE.Group();
  let geo = new THREE.BoxGeometry(1, 1, 1, 34, 12, 20);
  geo.deleteAttribute('uv');
  geo.deleteAttribute('normal');
  geo = mergeVertices(geo, 1e-4);
  const pos = geo.attributes.position;
  const cor = new Float32Array(pos.count * 3);
  const a = 0.52;
  const b = 0.16;
  const c = 0.28;
  const n = 3.4;
  const c1 = new THREE.Color(0x1c0b06);
  const c2 = new THREE.Color(0x57220f);
  const c3 = new THREE.Color(0x9a431c);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * 2;
    let y = pos.getY(i) * 2;
    let z = pos.getZ(i) * 2;
    const k = Math.pow(Math.abs(x) ** n + Math.abs(y) ** n + Math.abs(z) ** n, -1 / n);
    x *= k;
    y *= k;
    z *= k;
    const r = ruido(x * 2.1, y * 2.1, z * 2.1);
    const fino = ruido(x * 6 + 2, y * 6, z * 6 + 5);
    const d = 1 + r * 0.075 + fino * 0.02;
    const gomo = 1 + 0.07 * Math.cos(x * Math.PI * 3.1); // leve ondulação entre os ossos
    pos.setXYZ(i, x * a * d, y * b * d * gomo + 0.035 * Math.sin(x * 2.4 + 0.4), z * c * d);
    const t = 0.5 + 0.5 * fino;
    tmp.copy(c1).lerp(c2, t * 0.85).lerp(c3, Math.max(0, r) * 0.55 + (y > 0.3 ? 0.06 : 0));
    cor[i * 3] = tmp.r;
    cor[i * 3 + 1] = tmp.g;
    cor[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  geo.computeVertexNormals();
  const carne = new THREE.Mesh(
    geo,
    new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.52, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.32 })
  );
  g.add(carne);

  const osso = new THREE.MeshStandardMaterial({ color: 0xe9dcc2, roughness: 0.55 });
  const ponta = new THREE.MeshStandardMaterial({ color: 0xb89c78, roughness: 0.7 });
  for (const x of [-0.3, 0.02, 0.32]) {
    const o = new THREE.Mesh(new THREE.CapsuleGeometry(0.043, 0.56, 6, 14), osso);
    o.rotation.x = Math.PI / 2;
    o.rotation.z = (x - 0.02) * 0.1;
    o.position.set(x, -0.035, 0.1);
    g.add(o);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.047, 14, 10), ponta);
    p.scale.set(1, 0.9, 0.5);
    p.position.set(x + (x - 0.02) * 0.03, -0.035, 0.405);
    g.add(p);
  }
  return g;
}

/* Bife ancho grelhado com flor de sal. */
export function criarAncho() {
  const g = new THREE.Group();
  const f = new THREE.Shape();
  f.moveTo(-0.46, -0.05);
  f.bezierCurveTo(-0.5, 0.22, -0.2, 0.36, 0.1, 0.33);
  f.bezierCurveTo(0.38, 0.31, 0.54, 0.14, 0.5, -0.08);
  f.bezierCurveTo(0.46, -0.3, 0.2, -0.36, -0.06, -0.32);
  f.bezierCurveTo(-0.3, -0.29, -0.44, -0.24, -0.46, -0.05);
  const geo = new THREE.ExtrudeGeometry(f, { depth: 0.13, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 6, curveSegments: 30 });
  geo.center();
  geo.rotateX(-Math.PI / 2);
  const topo = new THREE.MeshPhysicalMaterial({ map: texGrelhado(), roughness: 0.5, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const lado = new THREE.MeshPhysicalMaterial({ color: 0x8a4a2a, roughness: 0.55, clearcoat: 0.5, clearcoatRoughness: 0.35 });
  g.add(new THREE.Mesh(geo, [topo, lado]));

  // capa de gordura numa das bordas
  const curva = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.47, 0, 0.1),
    new THREE.Vector3(-0.42, 0, -0.14),
    new THREE.Vector3(-0.2, 0, -0.31),
    new THREE.Vector3(0.1, 0, -0.35),
    new THREE.Vector3(0.36, 0, -0.29),
  ]);
  const gordura = new THREE.Mesh(
    new THREE.TubeGeometry(curva, 30, 0.06, 10, false),
    new THREE.MeshPhysicalMaterial({ color: 0xe7c690, roughness: 0.45, clearcoat: 0.7, clearcoatRoughness: 0.25 })
  );
  gordura.scale.y = 1.25;
  g.add(gordura);

  const sal = new THREE.InstancedMesh(new THREE.BoxGeometry(0.014, 0.009, 0.014), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }), 46);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const um = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < 46; i++) {
    const ang = rnd() * TAU;
    const rr = Math.sqrt(rnd());
    v.set(Math.cos(ang) * rr * 0.36, 0.108, Math.sin(ang) * rr * 0.22 + 0.01);
    e.set(rnd() * 3, rnd() * 3, rnd() * 3);
    q.setFromEuler(e);
    m.compose(v, q, um);
    sal.setMatrixAt(i, m);
  }
  g.add(sal);
  return g;
}

/* Burger defumado. */
export function criarBurger() {
  const g = new THREE.Group();
  const pao = new THREE.MeshPhysicalMaterial({ color: 0xc27a2c, roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.35 });
  const miolo = new THREE.MeshStandardMaterial({ color: 0xe8c98c, roughness: 0.9 });

  const base = new THREE.Mesh(
    new THREE.LatheGeometry([[0, 0], [0.4, 0], [0.46, 0.035], [0.47, 0.09], [0.44, 0.13], [0, 0.13]].map(([x, y]) => new THREE.Vector2(x, y)), 40),
    pao
  );
  g.add(base);
  const corte = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.012, 40), miolo);
  corte.position.y = 0.13;
  g.add(corte);

  // carne
  let cg = new THREE.CylinderGeometry(0.47, 0.46, 0.13, 44, 4);
  cg.deleteAttribute('uv');
  cg.deleteAttribute('normal');
  cg = mergeVertices(cg, 1e-4);
  const cp = cg.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i);
    const y = cp.getY(i);
    const z = cp.getZ(i);
    const d = 1 + ruido(x * 7, y * 7, z * 7) * 0.035;
    cp.setXYZ(i, x * d, y * (1 + ruido(x * 4, 1, z * 4) * 0.12), z * d);
  }
  cg.computeVertexNormals();
  const carne = new THREE.Mesh(cg, new THREE.MeshPhysicalMaterial({ color: 0x3a1a0d, roughness: 0.6, clearcoat: 0.4, clearcoatRoughness: 0.4 }));
  carne.position.y = 0.205;
  g.add(carne);

  // cheddar derretendo
  const qg = new THREE.BoxGeometry(0.86, 0.02, 0.86, 12, 1, 12);
  const qp = qg.attributes.position;
  for (let i = 0; i < qp.count; i++) {
    const x = qp.getX(i);
    const z = qp.getZ(i);
    const fora = Math.max(0, Math.hypot(x, z) - 0.44);
    qp.setY(i, qp.getY(i) - fora * fora * 5.2 - fora * 0.35);
  }
  qg.computeVertexNormals();
  const queijo = new THREE.Mesh(qg, new THREE.MeshPhysicalMaterial({ color: 0xf5a70a, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 }));
  queijo.position.y = 0.285;
  queijo.rotation.y = 0.5;
  g.add(queijo);

  // cebola roxa e rúcula
  const cebola = new THREE.MeshStandardMaterial({ color: 0x8d3a6a, roughness: 0.5 });
  for (const [x, z, r] of [[-0.12, 0.08, 0.2], [0.14, -0.1, 0.17], [0.05, 0.16, 0.13]]) {
    const anel = new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 8, 28), cebola);
    anel.rotation.x = Math.PI / 2;
    anel.position.set(x, 0.315, z);
    g.add(anel);
  }
  const fg = new THREE.CylinderGeometry(0.52, 0.5, 0.02, 48, 1);
  const fp = fg.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    const x = fp.getX(i);
    const z = fp.getZ(i);
    const r = Math.hypot(x, z);
    const ang = Math.atan2(z, x);
    const borda = (r / 0.52) ** 3;
    fp.setY(i, fp.getY(i) + Math.sin(ang * 11) * 0.035 * borda);
    fp.setX(i, x * (1 + Math.sin(ang * 7 + 1) * 0.05 * borda));
    fp.setZ(i, z * (1 + Math.cos(ang * 5) * 0.05 * borda));
  }
  fg.computeVertexNormals();
  const folha = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: 0x4f8f28, roughness: 0.6, side: THREE.DoubleSide }));
  folha.position.y = 0.345;
  g.add(folha);

  // pão de cima com gergelim
  const perfil = [[0, 0], [0.44, 0], [0.48, 0.05], [0.46, 0.15], [0.38, 0.25], [0.24, 0.32], [0.1, 0.35], [0, 0.355]];
  const topo = new THREE.Mesh(new THREE.LatheGeometry(perfil.map(([x, y]) => new THREE.Vector2(x, y)), 44), pao);
  topo.position.y = 0.365;
  g.add(topo);
  const corte2 = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.012, 40), miolo);
  corte2.position.y = 0.362;
  g.add(corte2);

  const semGeo = new THREE.SphereGeometry(0.017, 8, 6);
  semGeo.scale(1, 0.45, 1.7);
  const sementes = new THREE.InstancedMesh(semGeo, new THREE.MeshStandardMaterial({ color: 0xf4e5ba, roughness: 0.6 }), 60);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  const cima = new THREE.Vector3(0, 1, 0);
  const giro = new THREE.Quaternion();
  const um = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < 60; i++) {
    const ang = rnd() * TAU;
    const t = Math.sqrt(rnd()) * 0.86; // 0 = topo, 1 = borda
    // posição aproximada sobre a cúpula (elipsoide)
    const rr = 0.47 * Math.sin((t * Math.PI) / 2);
    const yy = 0.355 * Math.cos((t * Math.PI) / 2);
    v.set(Math.cos(ang) * rr, 0.365 + yy + 0.004, Math.sin(ang) * rr);
    nrm.set((Math.cos(ang) * rr) / 0.47 ** 2, yy / 0.355 ** 2, (Math.sin(ang) * rr) / 0.47 ** 2).normalize();
    q.setFromUnitVectors(cima, nrm);
    giro.setFromAxisAngle(cima, rnd() * TAU);
    q.multiply(giro);
    m.compose(v, q, um);
    sementes.setMatrixAt(i, m);
  }
  g.add(sementes);
  return g;
}

/* Dadinhos de cupim defumado numa tábua. */
export function criarDadinhos() {
  const g = new THREE.Group();
  const tabua = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.47, 0.055, 56), new THREE.MeshStandardMaterial({ color: 0x8b5a2e, roughness: 0.72 }));
  g.add(tabua);
  const friso = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.006, 6, 56), new THREE.MeshStandardMaterial({ color: 0x5e3a1c, roughness: 0.8 }));
  friso.rotation.x = Math.PI / 2;
  friso.position.y = 0.028;
  g.add(friso);

  let geo = new THREE.BoxGeometry(1, 1, 1, 7, 7, 7);
  geo.deleteAttribute('uv');
  geo.deleteAttribute('normal');
  geo = mergeVertices(geo, 1e-4);
  const pos = geo.attributes.position;
  const cor = new Float32Array(pos.count * 3);
  const casca = new THREE.Color(0x26110a);
  const casca2 = new THREE.Color(0x5e2713);
  const miolo = new THREE.Color(0x96492f);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * 2;
    let y = pos.getY(i) * 2;
    let z = pos.getZ(i) * 2;
    const corte = Math.abs(x) > 0.985; // as duas faces do corte mostram a carne por dentro
    const k = Math.pow(Math.abs(x) ** 6 + Math.abs(y) ** 6 + Math.abs(z) ** 6, -1 / 6);
    x *= k;
    y *= k;
    z *= k;
    const r = ruido(x * 3 + 1, y * 3, z * 3 + 2);
    const d = 0.5 * (1 + r * 0.05);
    pos.setXYZ(i, x * d, y * d, z * d);
    if (corte) tmp.copy(miolo).lerp(casca2, 0.25 + 0.3 * r);
    else tmp.copy(casca).lerp(casca2, 0.5 + 0.5 * r);
    cor[i * 3] = tmp.r;
    cor[i * 3 + 1] = tmp.g;
    cor[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.3 });
  // [x, andar, z, tamanho, giro]
  const cubos = [
    [-0.2, 0, -0.14, 0.2, 0.3], [0.06, 0, -0.22, 0.19, 1.1], [0.27, 0, -0.02, 0.2, 0.6], [0.0, 0, 0.06, 0.19, 2.0],
    [-0.26, 0, 0.13, 0.18, 0.9], [0.17, 0, 0.24, 0.19, 1.6], [-0.07, 0, 0.3, 0.17, 0.2],
    [-0.1, 1, -0.06, 0.19, 0.8], [0.12, 1, 0.04, 0.19, 1.9], [0.0, 1, 0.2, 0.17, 0.4],
    [0.02, 2, 0.05, 0.18, 1.2],
  ];
  for (const [x, andar, z, tam, giro] of cubos) {
    const m = new THREE.Mesh(geo, mat);
    m.scale.setScalar(tam);
    m.position.set(x, 0.0275 + tam / 2 + andar * 0.172, z);
    m.rotation.set(entre(-0.08, 0.08) * andar, giro, entre(-0.08, 0.08) * andar);
    g.add(m);
  }
  return g;
}

/* Churros da Nice: sticks no potinho de doce de leite. */
export function criarChurros() {
  const g = new THREE.Group();
  const louca = new THREE.MeshPhysicalMaterial({ color: 0xf2ece0, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2, side: THREE.DoubleSide });
  const perfil = [[0, 0], [0.19, 0], [0.235, 0.03], [0.265, 0.24], [0.248, 0.24], [0.218, 0.045], [0, 0.045]];
  g.add(new THREE.Mesh(new THREE.LatheGeometry(perfil.map(([x, y]) => new THREE.Vector2(x, y)), 44), louca));
  const doce = new THREE.Mesh(
    new THREE.CylinderGeometry(0.243, 0.235, 0.02, 44),
    new THREE.MeshPhysicalMaterial({ color: 0xb0621c, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1 })
  );
  doce.position.y = 0.19;
  g.add(doce);

  const estrela = new THREE.Shape();
  const pontas = 7;
  for (let i = 0; i < pontas * 2; i++) {
    const a = (i / (pontas * 2)) * TAU;
    const r = i % 2 ? 0.031 : 0.046;
    if (i === 0) estrela.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else estrela.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  estrela.closePath();
  const geo = new THREE.ExtrudeGeometry(estrela, { depth: 0.6, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.01, bevelSegments: 2, curveSegments: 1, steps: 1 });
  geo.rotateX(-Math.PI / 2);
  const massa = new THREE.MeshStandardMaterial({ color: 0xc98a3c, roughness: 0.82 });
  const acucar = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, 0.008, 0.008), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }), 5 * 34);
  const m4 = new THREE.Matrix4();
  const v = new THREE.Vector3();
  let n = 0;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    const haste = new THREE.Group();
    haste.rotation.y = -a;
    const churro = new THREE.Mesh(geo, massa);
    churro.position.set(0.075, 0.1, 0);
    churro.rotation.order = 'ZYX'; // gira no próprio eixo e só depois inclina para fora
    churro.rotation.z = -entre(0.2, 0.36);
    churro.rotation.y = rnd() * 2;
    churro.scale.y = entre(0.88, 1.05);
    haste.add(churro);
    g.add(haste);
    haste.updateMatrixWorld(true);
    for (let k = 0; k < 34; k++) {
      const ang = rnd() * TAU;
      v.set(Math.cos(ang) * 0.046, entre(0.16, 0.6), Math.sin(ang) * 0.046).applyMatrix4(churro.matrixWorld);
      m4.makeRotationFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, rnd() * 3)).setPosition(v);
      acucar.setMatrixAt(n++, m4);
    }
  }
  g.add(acucar);
  return g;
}

/* =========================================================================
   Peças de cena
   ========================================================================= */

/* Carvão em brasa: casca escura facetada com um miolo aceso aparecendo nas frestas. */
export function criarCarvao() {
  const g = new THREE.Group();
  let geo = new THREE.IcosahedronGeometry(0.5, 3);
  geo.deleteAttribute('uv');
  geo.deleteAttribute('normal');
  geo = mergeVertices(geo, 1e-4);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const r = 0.5 * (0.8 + 0.36 * ruido(v.x * 1.7 + 4, v.y * 1.7, v.z * 1.7 + 1) + 0.1 * ruido(v.x * 4.6, v.y * 4.6 + 2, v.z * 4.6));
    pos.setXYZ(i, v.x * r * 1.25, v.y * r * 0.82, v.z * r * 0.98);
  }
  geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x17140f, roughness: 0.88, metalness: 0.12, flatShading: true })));
  const brasa = new THREE.Mesh(new THREE.SphereGeometry(0.362, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff5a14, toneMapped: false, fog: false }));
  brasa.name = 'brasa';
  brasa.scale.set(1.25, 0.82, 0.98);
  g.add(brasa);
  return g;
}

function criarCabo(g) {
  const madeira = new THREE.MeshPhysicalMaterial({ color: 0x3b2114, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const aco = new THREE.MeshStandardMaterial({ color: 0xdcdcdc, metalness: 1, roughness: 0.2 });
  const cabo = new THREE.Mesh(new THREE.CapsuleGeometry(0.043, 0.3, 6, 16), madeira);
  cabo.scale.z = 0.52;
  cabo.position.y = -0.215;
  g.add(cabo);
  const guarda = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.036, 0.034), aco);
  guarda.position.y = -0.012;
  g.add(guarda);
  for (const y of [-0.11, -0.215, -0.32]) {
    const rebite = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.05, 12), aco);
    rebite.rotation.x = Math.PI / 2;
    rebite.position.y = y;
    g.add(rebite);
  }
  return aco;
}

/* Faca de churrasco (em pé, ponta para cima). */
export function criarFaca() {
  const g = new THREE.Group();
  const aco = criarCabo(g);
  const s = new THREE.Shape();
  s.moveTo(-0.046, 0);
  s.lineTo(0.05, 0);
  s.lineTo(0.056, 0.34);
  s.quadraticCurveTo(0.05, 0.53, -0.04, 0.62);
  s.lineTo(-0.046, 0.3);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.009, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.006, bevelSegments: 2, curveSegments: 14 });
  geo.translate(0, 0, -0.0045);
  g.add(new THREE.Mesh(geo, aco));
  return g;
}
