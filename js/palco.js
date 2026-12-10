/* =========================================================================
   DONA NICE — palco 3D

   Duas telas sobrepostas ao site:
     • fundo  (WebGL, atrás do conteúdo)  — a cena inteira: defumadora, fogo,
       fumaça, brasas e todas as peças;
     • frente (2D, na frente do conteúdo) — uma segunda cópia só das peças
       que estão mais perto da tela do que o texto (z > 0).
   Quando uma peça cruza o plano do conteúdo, a cópia da frente aparece ou
   some aos poucos: o texto nunca corta a peça ao meio, ele só se dissolve
   por cima (ou por baixo) dela.
   ========================================================================= */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MODELOS } from './dados.js';
import { DEFUMADORA_HERO, DEFUMADORA_FINAL, CARNE, BRASEIRO, FLUTUANTES, ANEL, TEMPOS, TEMPOS_CELULAR, FOGO } from './coreografia.js';
import * as P from './placeholders.js';

const CAM_Z = 12;
const FOV = 30;
const TAN = Math.tan((FOV * Math.PI) / 360);
const FRENTE = 1; // camada dos pratos; cada peça de cena ganha a sua (2, 3, 4…) para ir à frente sozinha
const LONGE = 20; // camada dos carvões desfocados que flutuam no fundo (vão para uma tela à parte)
const FAIXA_TROCA = 0.3; // quanto antes e depois de cruzar o plano a peça se dissolve (em tamanhos dela)
const FATOR_GRELHA = 0.17; // tamanho da carne dentro da defumadora (relativo a ela): tem de passar folgada pela porta
const TENSAO = 0.72;
const GRAUS = Math.PI / 180;

// versões provisórias (feitas em código) que ficam no ar só se o .glb não existir
const PRATOS = { costela: P.criarCostela, picanha: P.criarAncho, burger: P.criarBurger, dadinhos: P.criarDadinhos, churros: P.criarChurros };
const PECAS = {
  carvao1: P.criarCarvao,
  carvao2: P.criarCarvao,
  faca: () => {
    const f = P.criarFaca();
    f.rotation.z = 2.6; // mesma pose do modelo do Tripo: diagonal, ponta para baixo e para a esquerda
    return f;
  },
};

const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const v3 = new THREE.Vector3();
const v4 = new THREE.Vector3();
const q1 = new THREE.Quaternion();
const q2 = new THREE.Quaternion();
const e1 = new THREE.Euler();

const limitar = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const suave = (a, b, x) => {
  const t = limitar((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const janela = (J, u) => suave(J[0], J[1], u) * (1 - suave(J[2], J[3], u));
const chega = (t) => 1 - (1 - t) ** 3; // desacelera ao pousar
const parte = (t) => t * t * t; // acelera ao sair
const mola = (t) => {
  const c = 1.70158;
  const p = limitar(t) - 1;
  return 1 + (c + 1) * p * p * p + c * p * p;
};

/* ---------- trilhas ---------- */
function resolver(trilha, campos, retrato) {
  return trilha.map((k) => {
    const a = retrato ? k.m || k.d : k.d;
    const p = { u: k.u };
    campos.forEach((c, i) => (p[c] = a[i] ?? 0));
    return p;
  });
}

function amostrar(tr, campos, u, out) {
  const n = tr.length;
  if (u <= tr[0].u) {
    for (const c of campos) out[c] = tr[0][c];
    return out;
  }
  if (u >= tr[n - 1].u) {
    for (const c of campos) out[c] = tr[n - 1][c];
    return out;
  }
  let i = 0;
  while (i < n - 2 && u > tr[i + 1].u) i++;
  const a = tr[i];
  const b = tr[i + 1];
  const p = tr[i - 1] || a;
  const q = tr[i + 2] || b;
  const h = b.u - a.u;
  const t = (u - a.u) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  for (const c of campos) {
    const m0 = ((b[c] - p[c]) / (b.u - p.u || 1)) * h * TENSAO;
    const m1 = ((q[c] - a[c]) / (q.u - a.u || 1)) * h * TENSAO;
    out[c] = (2 * t3 - 3 * t2 + 1) * a[c] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b[c] + (t3 - t2) * m1;
  }
  return out;
}

const CAMPOS_DEF = ['x', 'y', 'z', 's', 'ry'];
const CAMPOS_CARNE = ['x', 'y', 'z', 's', 'rx', 'rz'];

/* ---------- normalização: centro na origem, maior dimensão = 1 ---------- */
function normalizar(modelo, centroFixo = null) {
  const raiz = new THREE.Group();
  const norm = new THREE.Group();
  raiz.add(norm);
  norm.add(modelo);
  raiz.updateMatrixWorld(true);
  const caixa = new THREE.Box3();
  const cx = new THREE.Box3();
  modelo.traverse((o) => {
    if (o.isMesh && o.geometry) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      cx.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
      caixa.union(cx);
    }
  });
  const tam = caixa.getSize(new THREE.Vector3());
  const c = caixa.getCenter(new THREE.Vector3());
  if (centroFixo) {
    if (centroFixo.x != null) c.x = centroFixo.x;
    if (centroFixo.z != null) c.z = centroFixo.z;
  }
  const k = 1 / Math.max(tam.x, tam.y, tam.z, 1e-6);
  norm.scale.setScalar(k);
  norm.position.copy(c).multiplyScalar(-k);
  raiz.updateMatrixWorld(true);
  return { raiz, k, piso: (caixa.min.y - c.y) * k };
}

function acharNo(cena, nomes) {
  let achado = null;
  cena.traverse((o) => {
    if (achado || !o.name) return;
    const n = o.name.toLowerCase();
    if (nomes.some((s) => n.includes(s.toLowerCase()))) achado = o;
  });
  return achado;
}

/* Recorta de uma malha tudo que fica do lado negativo de "dist" (função que recebe a posição
   de um vértice, no espaço da malha, e devolve a distância com sinal até o plano de corte).
   Os triângulos que cruzam o plano são partidos, para a borda sair reta.
   Devolve a geometria recortada e deixa na malha o que sobrou. */
function recortarMalha(malha, dist) {
  const g = malha.geometry.index ? malha.geometry.toNonIndexed() : malha.geometry;
  const nomes = Object.keys(g.attributes);
  const attrs = nomes.map((n) => g.attributes[n]);
  const dentro = nomes.map(() => []);
  const fora = nomes.map(() => []);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  const d = [0, 0, 0];
  const ler = (i) =>
    attrs.map((a) => {
      const o = [];
      for (let k = 0; k < a.itemSize; k++) o.push(a.getComponent(i, k));
      return o;
    });
  const entre = (A, B, t) => A.map((a, j) => a.map((x, k) => x + (B[j][k] - x) * t));
  const por = (destino, vertices) => {
    for (const V of vertices) V.forEach((a, j) => destino[j].push(...a));
  };
  for (let i = 0; i < pos.count; i += 3) {
    const V = [ler(i), ler(i + 1), ler(i + 2)];
    let neg = 0;
    for (let k = 0; k < 3; k++) {
      d[k] = dist(v.fromBufferAttribute(pos, i + k));
      if (d[k] < 0) neg++;
    }
    if (neg === 3) por(dentro, V);
    else if (neg === 0) por(fora, V);
    else {
      // um vértice ficou sozinho de um lado: ele vira um triângulo, os outros dois um quadrilátero
      const a = neg === 1 ? d.findIndex((x) => x < 0) : d.findIndex((x) => x >= 0);
      const b = (a + 1) % 3;
      const c = (a + 2) % 3;
      const ab = entre(V[a], V[b], d[a] / (d[a] - d[b]));
      const ac = entre(V[a], V[c], d[a] / (d[a] - d[c]));
      por(neg === 1 ? dentro : fora, [V[a], ab, ac]);
      por(neg === 1 ? fora : dentro, [ab, V[b], V[c], ab, V[c], ac]);
    }
  }
  const montar = (dados) => {
    const ng = new THREE.BufferGeometry();
    nomes.forEach((n, j) => ng.setAttribute(n, new THREE.BufferAttribute(new Float32Array(dados[j]), attrs[j].itemSize)));
    return ng;
  };
  malha.geometry = montar(fora);
  if (!fora[0].length) malha.visible = false;
  return dentro[0].length ? montar(dentro) : null;
}

/* Sombreamento "de fábrica": o modelo do Tripo vem com a cor chapada, sem sombra própria, e por
   isso parece um adesivo colado em cima da página. Aqui a cor de cada vértice é escurecida
   conforme a altura (perto do chão chega menos luz) e conforme a face olha para baixo.
   É feito uma vez, ao carregar: não custa nada por quadro. Só age em malhas com cor por vértice.
     piso    altura do chão, no espaço do modelo
     altura  até que altura acima do chão o escurecimento alcança
     fundo   quanto de luz sobra rente ao chão (0 = preto, 1 = sem efeito)
     baixo   quanto de luz sobra numa face virada para baixo */
function sombrear(raiz, { piso, altura = 0.42, fundo = 0.45, baixo = 0.7 }) {
  raiz.updateMatrixWorld(true);
  const inversa = raiz.matrixWorld.clone().invert();
  const m = new THREE.Matrix4();
  const mn = new THREE.Matrix3();
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  raiz.traverse((o) => {
    if (!o.isMesh) return;
    const { color: cor, position: pos, normal: nor } = o.geometry.attributes;
    if (!cor || !pos) return;
    m.multiplyMatrices(inversa, o.matrixWorld);
    mn.getNormalMatrix(m);
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(m);
      let f = mix(fundo, 1, suave(piso, piso + altura, p.y));
      if (nor) {
        n.fromBufferAttribute(nor, i).applyMatrix3(mn).normalize();
        f *= mix(baixo, 1, limitar(n.y * 0.5 + 0.5));
      }
      cor.setXYZ(i, cor.getX(i) * f, cor.getY(i) * f, cor.getZ(i) * f);
    }
    cor.needsUpdate = true;
  });
}

/* Junta várias malhas numa só (um único comando de desenho em vez de dezenas). O modelo do
   Tripo vem em muitas peças — a defumadora tem mais de 80 — e a cena é desenhada algumas vezes
   por quadro, então cada peça a mais custa caro. Só entram malhas coloridas por vértice e sem
   textura; as outras ficam como estão. A malha nova nasce dentro de "destino", no lugar certo. */
function fundir(malhas, destino, nome) {
  const boas = malhas.filter((m) => m.geometry?.attributes?.position && m.geometry.attributes.color && !Array.isArray(m.material) && !m.material.map);
  if (boas.length < 2) return null;
  destino.updateMatrixWorld(true);
  const inversa = destino.matrixWorld.clone().invert();
  let nv = 0;
  let ni = 0;
  for (const m of boas) {
    nv += m.geometry.attributes.position.count;
    ni += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count;
  }
  const pos = new Float32Array(nv * 3);
  const nor = new Float32Array(nv * 3);
  const cor = new Float32Array(nv * 3);
  const idx = new Uint32Array(ni);
  const mat = new THREE.Matrix4();
  const matN = new THREE.Matrix3();
  const v = new THREE.Vector3();
  let ov = 0;
  let oi = 0;
  for (const m of boas) {
    const g = m.geometry;
    const P = g.attributes.position;
    const N = g.attributes.normal;
    const C = g.attributes.color;
    const tinta = m.material.color || { r: 1, g: 1, b: 1 };
    m.updateWorldMatrix(true, false);
    mat.multiplyMatrices(inversa, m.matrixWorld);
    matN.getNormalMatrix(mat);
    for (let i = 0; i < P.count; i++) {
      const k = (ov + i) * 3;
      v.fromBufferAttribute(P, i).applyMatrix4(mat);
      pos[k] = v.x;
      pos[k + 1] = v.y;
      pos[k + 2] = v.z;
      if (N) {
        v.fromBufferAttribute(N, i).applyMatrix3(matN).normalize();
        nor[k] = v.x;
        nor[k + 1] = v.y;
        nor[k + 2] = v.z;
      }
      cor[k] = C.getX(i) * tinta.r;
      cor[k + 1] = C.getY(i) * tinta.g;
      cor[k + 2] = C.getZ(i) * tinta.b;
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[oi++] = g.index.getX(i) + ov;
    else for (let i = 0; i < P.count; i++) idx[oi++] = ov + i;
    ov += P.count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  const material = boas[0].material.clone();
  material.color.set(0xffffff);
  material.vertexColors = true;
  const unica = new THREE.Mesh(geo, material);
  unica.name = nome;
  destino.add(unica);
  for (const m of boas) {
    m.parent?.remove(m);
    m.geometry.dispose();
    m.material.dispose();
  }
  return unica;
}

function listarPecas(nome, cena) {
  const nomes = [];
  cena.traverse((o) => nomes.push(`${o.type}: "${o.name}"`));
  console.log(`[Dona Nice] peças de ${nome}.glb:\n` + nomes.join('\n'));
}

/* ---------- partículas (fumaça e faíscas) ---------- */
class Particulas {
  constructor(n, mapa, { aditivo = false, cor = [0.62, 0.57, 0.53], corQuente = [0.95, 0.52, 0.26], cresce = [0.3, 1], arrasto = 0.5 } = {}) {
    this.n = n;
    this.arrasto = arrasto;
    this.pos = new Float32Array(n * 3);
    this.dados = new Float32Array(n * 4); // vida 0..1, semente, tamanho, alfa
    this.vel = new Float32Array(n * 3);
    this.idade = new Float32Array(n).fill(1e6);
    this.duracao = new Float32Array(n).fill(1);
    this.cursor = 0;
    for (let i = 0; i < n; i++) this.dados[i * 4] = 1;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aDados', new THREE.BufferAttribute(this.dados, 4).setUsage(THREE.DynamicDrawUsage));
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uMapa: { value: mapa },
        uEscalaPx: { value: 1000 },
        uCor: { value: new THREE.Color(...cor) },
        uCorQuente: { value: new THREE.Color(...corQuente) },
        uCresce: { value: new THREE.Vector2(...cresce) },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aDados;
        uniform float uEscalaPx;
        uniform vec2 uCresce;
        varying float vVida;
        varying float vSemente;
        varying float vAlfa;
        void main() {
          vVida = aDados.x;
          vSemente = aDados.y;
          vAlfa = aDados.w;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float cresce = mix(uCresce.x, uCresce.y, sqrt(clamp(vVida, 0.0, 1.0)));
          gl_PointSize = vVida >= 1.0 ? 0.0 : max(1.5, aDados.z * cresce * uEscalaPx / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMapa;
        uniform vec3 uCor;
        uniform vec3 uCorQuente;
        varying float vVida;
        varying float vSemente;
        varying float vAlfa;
        void main() {
          if (vVida >= 1.0) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float a = vSemente * 6.2831 + vVida * (vSemente - 0.5) * 2.6;
          float c = cos(a), s = sin(a);
          uv = mat2(c, -s, s, c) * uv * 0.98 + 0.5;
          float m = texture2D(uMapa, uv).a;
          float some = smoothstep(0.0, 0.1, vVida) * (1.0 - smoothstep(0.4, 1.0, vVida));
          vec3 cor = mix(uCorQuente, uCor, smoothstep(0.0, 0.3, vVida));
          gl_FragColor = vec4(cor, m * some * vAlfa);
        }`,
      transparent: true,
      depthWrite: false,
      blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.pontos = new THREE.Points(geo, this.material);
    this.pontos.frustumCulled = false;
    this.pontos.renderOrder = aditivo ? 6 : 5;
  }

  emitir(origem, vx, vy, vz, tamanho, duracao, alfa) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.n;
    this.pos[i * 3] = origem.x;
    this.pos[i * 3 + 1] = origem.y;
    this.pos[i * 3 + 2] = origem.z;
    this.vel[i * 3] = vx;
    this.vel[i * 3 + 1] = vy;
    this.vel[i * 3 + 2] = vz;
    this.idade[i] = 0;
    this.duracao[i] = duracao;
    this.dados[i * 4] = 0;
    this.dados[i * 4 + 1] = Math.random();
    this.dados[i * 4 + 2] = tamanho;
    this.dados[i * 4 + 3] = alfa;
  }

  atualizar(dt, vento) {
    const { pos, vel, idade, duracao, dados, n } = this;
    const arrasto = Math.exp(-dt * this.arrasto);
    for (let i = 0; i < n; i++) {
      if (idade[i] >= duracao[i]) {
        dados[i * 4] = 1;
        continue;
      }
      idade[i] += dt;
      const vida = idade[i] / duracao[i];
      vel[i * 3] = vel[i * 3] * arrasto + vento * dt * (0.4 + vida);
      vel[i * 3 + 2] *= arrasto;
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      dados[i * 4] = Math.min(1, vida);
    }
    this.pontos.geometry.attributes.position.needsUpdate = true;
    this.pontos.geometry.attributes.aDados.needsUpdate = true;
  }
}

/* ---------- brasas voando ---------- */
function criarBrasas(n) {
  const pos = new Float32Array(n * 3);
  const sem = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 20;
    pos[i * 3 + 1] = Math.random() * 12;
    pos[i * 3 + 2] = -1 - Math.random() * 9;
    sem[i * 3] = Math.random();
    sem[i * 3 + 1] = Math.random();
    sem[i * 3 + 2] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSemente', new THREE.BufferAttribute(sem, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: { uTempo: { value: 0 }, uRolagem: { value: 0 }, uEscalaPx: { value: 1000 }, uForca: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec3 aSemente;
      uniform float uTempo;
      uniform float uRolagem;
      uniform float uEscalaPx;
      varying float vBrilho;
      void main() {
        vec3 p = position;
        float sobe = uTempo * (0.12 + aSemente.x * 0.28) + uRolagem * (0.5 + aSemente.y);
        p.y = mod(p.y + sobe, 12.0) - 6.0;
        p.x += sin(uTempo * (0.3 + aSemente.y * 0.6) + aSemente.z * 6.2831) * 0.35;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vBrilho = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTempo * (1.5 + aSemente.x * 4.0) + aSemente.z * 31.0));
        vBrilho *= smoothstep(-6.0, -4.0, p.y) * (1.0 - smoothstep(4.0, 6.0, p.y));
        gl_PointSize = max(1.5, (0.03 + aSemente.y * 0.06) * uEscalaPx / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uForca;
      varying float vBrilho;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vec3(1.0, 0.46, 0.13) * (0.6 + a), a * a * vBrilho * uForca);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pontos = new THREE.Points(geo, material);
  pontos.frustumCulled = false;
  return pontos;
}

/* ---------- fogo (feito em shader: nenhum modelo 3D fica tão vivo quanto) ---------- */
function criarChama(tipo) {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.translate(0, 0.5, 0); // a base da chama fica na origem
  const material = new THREE.ShaderMaterial({
    uniforms: { uTempo: { value: 0 }, uForca: { value: 0 }, uLargura: { value: 1 }, uSemente: { value: Math.random() * 10 }, uTipo: { value: tipo } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTempo;
      uniform float uForca;
      uniform float uLargura;
      uniform float uSemente;
      uniform float uTipo; // 0 = faixa larga no pé da tela · 1 = labareda única
      varying vec2 vUv;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float ruido(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * ruido(p); p = p * 2.03 + vec2(3.1, 1.7); a *= 0.5; }
        return v;
      }
      void main() {
        float x = vUv.x * uLargura * (uTipo > 0.5 ? 1.0 : 2.3) + uSemente;
        float y = vUv.y;
        float onda = fbm(vec2(x * 1.4, y * 1.3 - uTempo * 0.8)) - 0.5;
        float n = fbm(vec2(x * 2.7 + onda * 1.4, y * 2.2 - uTempo * 1.8));
        float altura = uForca * (0.12 + 1.35 * n);
        if (uTipo > 0.5) {
          float corpo = 1.0 - abs(vUv.x - 0.5 + onda * 0.3) * 2.0;
          altura *= smoothstep(0.0, 0.85, corpo);
        }
        float f = (1.0 - smoothstep(altura * 0.15, altura, y)) * smoothstep(0.0, 0.03, altura);
        // línguas: um segundo ruído, que sobe mais depressa, rasga as pontas
        float lingua = fbm(vec2(x * 5.5 - onda, y * 3.2 - uTempo * 2.9));
        f *= smoothstep(0.2, 0.6, lingua + (1.0 - y / max(altura, 0.001)) * 0.6);
        float miolo = 1.0 - smoothstep(0.0, altura * 0.42, y);
        vec3 cor = mix(vec3(0.82, 0.09, 0.02), vec3(1.0, 0.44, 0.05), f);
        cor = mix(cor, vec3(1.0, 0.86, 0.44), miolo * miolo * f);
        // clarão que sobe além da ponta das labaredas
        float clarao = uTipo > 0.5 ? 0.0 : pow(1.0 - y, 4.0) * uForca * 0.36;
        float a = clamp(f + clarao, 0.0, 1.0);
        vec3 total = (cor * f + vec3(0.85, 0.16, 0.03) * clarao) / max(a, 0.001);
        gl_FragColor = vec4(total, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const m = new THREE.Mesh(geo, material);
  m.frustumCulled = false;
  m.visible = false;
  return m;
}

/* =========================================================================
   Palco
   ========================================================================= */
export class Palco {
  constructor({ fundo, frente, longe = null, chao = null, hero, estacoes, debug = false }) {
    this.chao = chao; // o rodapé: no fim da página a defumadora fica apoiada na borda de cima dele
    this.telaFundo = fundo;
    this.telaFrente = frente;
    this.telaLonge = longe;
    this.ctxLonge = longe ? longe.getContext('2d') : null;
    this.hero = hero;
    this.estacoes = estacoes;
    this.debug = debug;
    this.movel = matchMedia('(pointer: coarse)').matches;

    // em tela de alta densidade o serrilhado já quase não aparece: o antisserrilhado só pesaria
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: fundo, alpha: true, antialias: (window.devicePixelRatio || 1) < 1.75, powerPreference: 'high-performance' }));
    r.setClearColor(0x000000, 0);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.08;
    r.outputColorSpace = THREE.SRGBColorSpace;
    this.ctxFrente = frente.getContext('2d');

    this.scene = new THREE.Scene();
    // a cena é desenhada várias vezes por quadro (fundo, frente, carvões desfocados): as posições
    // são recalculadas uma vez só, em quadro(), e não a cada desenho
    this.scene.matrixWorldAutoUpdate = false;
    this.scene.fog = new THREE.Fog(0x090706, 13.5, 27);
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80);
    this.camera.position.set(0, 0, CAM_Z);

    // luz
    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.5;
    pmrem.dispose();
    const chave = new THREE.DirectionalLight(0xffe6cf, 2.5);
    chave.position.set(5, 7, 9);
    const contra = new THREE.DirectionalLight(0xff4a1c, 3.4);
    contra.position.set(-7, 3, -6);
    const contra2 = new THREE.DirectionalLight(0xffb070, 1.3);
    contra2.position.set(8, 2, -5);
    const amb = new THREE.HemisphereLight(0x6b5f58, 0x120a08, 0.75);
    this.luzBrasa = new THREE.PointLight(0xff6a22, 0, 0, 2);
    for (const l of [chave, contra, contra2, amb, this.luzBrasa]) {
      l.layers.enableAll();
      this.scene.add(l);
    }

    this.texBrilho = P.texBrilho();
    this.texFumaca = P.texFumaca();
    this.fumaca = new Particulas(this.movel ? 110 : 190, this.texFumaca);
    this.faiscas = new Particulas(this.movel ? 40 : 70, this.texBrilho, { aditivo: true, cor: [1, 0.28, 0.05], corQuente: [1, 0.86, 0.5], cresce: [1, 0.3], arrasto: 0.9 });
    this.brasas = criarBrasas(this.movel ? 50 : 90);
    this.faixaFogo = criarChama(0);
    this.faixaFogo.renderOrder = -2;
    this.chamas = [criarChama(1), criarChama(1), criarChama(1)];
    this.scene.add(this.fumaca.pontos, this.faiscas.pontos, this.brasas, this.faixaFogo, ...this.chamas);

    // estado
    this.sy = window.scrollY;
    this.syAnt = this.sy;
    this.velFogo = 0;
    this.u = 0;
    this.entrada = 0;
    this.pont = { x: 0, y: 0, ax: 0, ay: 0 };
    this.poseDef = {};
    this.poseCarne = {};
    this.vaga = { x: 0.5, y: 0, z: 0.9, s: 0.4, visivel: false }; // onde ficam os pratos da vitrine (na tela)
    this.destaque = 'costela'; // a estrela da vez na vitrine
    this.pesoAnel = 0; // 0 = a costela segue o caminho dela · 1 = pousada na vitrine
    this.pesoEstrela = 0;
    this.tempos = TEMPOS;
    this.giro = 0;
    this.giroAlvo = 0;
    this.yaw = 0; // giro livre do prato (fora da vitrine)
    this.uAnt = 0;
    this.flutuantes = []; // carvões desfocados do fundo
    this.quadroN = 0;
    this.sujo = { x0: 0, y0: 0, x1: 0, y1: 0 }; // o que foi desenhado na tela da frente no quadro anterior
    this.pausado = false; // main.js pausa o 3D enquanto o vídeo está aberto
    // desempenho: se a máquina não der conta, a resolução do 3D baixa sozinha (ver vigiar())
    this.qualidade = 1;
    this.vigiando = false;
    this.mediaQuadro = 16;
    this.relogioQualidade = 0;
    this.filaTexturas = [];
    this.aAnt = 0;
    this.acCh = 0;
    this.acCam = 0;
    this.acFaisca = 0;
    this.escPrato = 1;
    this.frenteSuja = false;
    this.pts = [{ y: 0, u: 0 }, { y: 1, u: 1 }];
    this.anel = { ...ANEL, el: document.querySelector(ANEL.seletor) };
    this.cenas = BRASEIRO.map((c, i) => ({ ...c, obj: null, escala: 1, fase: i * 1.7, frente: { camada: FRENTE + 1 + i, alfa: 0, z: 0 } }));
    this.frenteCostela = { camada: FRENTE, alfa: 0, z: 0 };
    this.frenteVitrine = { camada: FRENTE + 2 + BRASEIRO.length, alfa: 0, z: 0 }; // os pratos da vitrine têm a camada deles
    this.frentes = []; // o que vai para a tela da frente neste quadro
    // faca do golpe que troca o prato na vitrine, e o risco de luz que ela deixa
    this.faca = { obj: null, escala: 1, t: 1, estourou: true, frente: { camada: FRENTE + 1 + BRASEIRO.length, alfa: 0, z: 0 } };
    this.rastro = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: this.texBrilho, color: 0xffb46a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false, fog: false })
    );
    this.rastro.layers.set(this.faca.frente.camada);
    this.rastro.visible = false;
    this.scene.add(this.rastro);
    this.brasaPedida = false; // a estrela da vez pede braseiro?
    this.brasaP = 0; // 0 = carvões fora de cena · 1 = braseiro montado
    this.pecas = {};
    this.matBrasa = [];

    this.montarDefumadoraProvisoria();
    this.montarPratos();
    for (const id of Object.keys(PECAS)) this.instalarPeca(id, PECAS[id](), false);

    addEventListener(
      'pointermove',
      (e) => {
        this.pont.ax = (e.clientX / innerWidth) * 2 - 1;
        this.pont.ay = (e.clientY / innerHeight) * 2 - 1;
      },
      { passive: true }
    );

    this.redimensionar();
    let larguraAnt = innerWidth;
    addEventListener('resize', () => {
      // no celular a barra de endereço muda a altura o tempo todo: só refaz se a largura mudar
      if (this.movel && innerWidth === larguraAnt) return this.medir();
      larguraAnt = innerWidth;
      this.redimensionar();
    });
    if ('ResizeObserver' in window) {
      let t;
      new ResizeObserver(() => {
        clearTimeout(t);
        t = setTimeout(() => this.medir(), 120);
      }).observe(document.body);
    }

    if (debug) {
      this.hud = document.createElement('div');
      this.hud.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;font:12px/1.4 monospace;color:#f7c41f;background:rgba(0,0,0,.7);padding:6px 9px;border-radius:6px;pointer-events:none;white-space:pre';
      document.body.append(this.hud);
    }
  }

  /* ---------- geometria da tela ---------- */
  meiaAltura(z) {
    return TAN * (CAM_Z - z);
  }
  unidade(z) {
    const hh = this.meiaAltura(z);
    return this.retrato ? 2 * hh * this.aspecto * 1.12 : 2 * hh * Math.min(1, this.aspecto / 1.55);
  }
  unidadePx() {
    return this.retrato ? this.largura * 1.12 : this.altura * Math.min(1, this.aspecto / 1.55);
  }
  telaParaMundo(x, y, z, out) {
    const hh = this.meiaAltura(z);
    return out.set(x * hh * this.aspecto, y * hh, z);
  }

  redimensionar() {
    const w = this.telaFundo.clientWidth || innerWidth;
    const h = this.telaFundo.clientHeight || innerHeight;
    this.largura = w;
    this.altura = h;
    this.aspecto = w / h;
    this.retrato = this.aspecto < 0.82;
    // resolução do 3D: a densidade da tela, limitada por um orçamento de pixels (telas enormes ou
    // de altíssima densidade custariam muito e não ficariam melhores) e pela "qualidade", que
    // vigiar() baixa quando a máquina não está dando conta
    const densidade = Math.min(window.devicePixelRatio || 1, this.movel ? 1.5 : 2);
    const teto = Math.sqrt((this.movel ? 1.7e6 : 2.6e6) / Math.max(1, w * h));
    const dpr = Math.max(0.5, Math.min(densidade, teto) * this.qualidade);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.telaFrente.width = this.telaFundo.width;
    this.telaFrente.height = this.telaFundo.height;
    this.sujo.x0 = this.sujo.y0 = this.sujo.x1 = this.sujo.y1 = 0; // mudar o tamanho já limpa a tela
    if (this.telaLonge) {
      // tela pequena de propósito: esticada na página, ela já sai desfocada
      const k = 1 / (w > 900 ? 5 : 4);
      this.telaLonge.width = Math.max(2, Math.round(w * k));
      this.telaLonge.height = Math.max(2, Math.round(h * k));
      this.desfoqueLonge = Math.max(1.2, (w * k) / 150);
    }
    this.camera.aspect = this.aspecto;
    this.camera.updateProjectionMatrix();
    const escalaPx = this.telaFundo.height / (2 * TAN);
    this.fumaca.material.uniforms.uEscalaPx.value = escalaPx;
    this.faiscas.material.uniforms.uEscalaPx.value = escalaPx;
    this.brasas.material.uniforms.uEscalaPx.value = escalaPx;
    this.trDefHero = resolver(DEFUMADORA_HERO, CAMPOS_DEF, this.retrato);
    this.trDefFinal = resolver(DEFUMADORA_FINAL, CAMPOS_DEF, this.retrato);
    this.trCarne = resolver(CARNE, CAMPOS_CARNE, this.retrato);
    this.tempos = this.retrato ? { ...TEMPOS, ...TEMPOS_CELULAR } : TEMPOS;

    // faixa de fogo: de ponta a ponta no pé da tela, logo atrás do conteúdo
    const zf = -1;
    const hh = this.meiaAltura(zf);
    const larg = 2 * hh * this.aspecto * 1.1;
    const alt = 2 * hh * 0.62;
    this.faixaFogo.scale.set(larg, alt, 1);
    this.faixaFogo.position.set(0, -hh - 0.14, zf);
    this.faixaFogo.material.uniforms.uLargura.value = larg / alt;
    this.medir();
  }

  /* rolagem (px) → u */
  medir() {
    const vh = innerHeight;
    this.vh = vh;
    const rolado = window.scrollY;
    const pts = [{ y: 0, u: 0 }];
    const hr = this.hero.getBoundingClientRect();
    this.yHeroFim = Math.max(1, hr.top + rolado + hr.height - vh);
    pts.push({ y: this.yHeroFim, u: 1 });
    const n = this.estacoes.length;
    this.estacoes.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      const topo = r.top + rolado;
      const k = 2 + i;
      pts.push({ y: topo - vh * 0.35, u: k - 0.35 });
      if (i < n - 1) pts.push({ y: topo + r.height - vh * 0.65, u: k + 0.35 });
    });
    const max = Math.max(document.documentElement.scrollHeight - vh, this.yHeroFim + 2);
    pts.push({ y: max, u: 2 + n });
    for (let i = 1; i < pts.length; i++) if (pts[i].y <= pts[i - 1].y) pts[i].y = pts[i - 1].y + 1;
    this.pts = pts;
  }

  mapearU(y) {
    const p = this.pts;
    if (y <= p[0].y) return p[0].u;
    for (let i = 1; i < p.length; i++) {
      if (y <= p[i].y) return mix(p[i - 1].u, p[i].u, (y - p[i - 1].y) / (p[i].y - p[i - 1].y));
    }
    return p[p.length - 1].u;
  }

  /* ---------- defumadora ---------- */
  montarDefumadoraProvisoria() {
    const d = P.criarDefumadora({ brilhoTex: this.texBrilho });
    const n = normalizar(d.objeto, { x: 0, z: 0 });
    // guarda as proporções para servirem de padrão ao GLB
    const pos = (o) => n.raiz.worldToLocal(o.getWorldPosition(new THREE.Vector3())).toArray();
    this.padrao = {
      grelha: pos(d.ancoras.grelha),
      chamine: pos(d.ancoras.chamine),
      comprimento: d.medidas.comprimento * n.k,
      raio: d.medidas.raio * n.k,
    };
    // boca da câmara: por onde a costela passa ao sair e ao voltar (um pouco acima e à frente da grelha)
    const r = this.padrao.raio;
    this.padrao.saida = [this.padrao.grelha[0], this.padrao.grelha[1] + r * 1.1, this.padrao.grelha[2] + r * 1.1];
    this.padrao.passagem = [this.padrao.grelha[0], this.padrao.grelha[1] + r * 1.3, this.padrao.grelha[2]];
    const saida = new THREE.Object3D();
    saida.position.fromArray(this.padrao.saida);
    const passagem = new THREE.Object3D();
    passagem.position.fromArray(this.padrao.passagem);
    n.raiz.add(saida, passagem);
    this.instalarDefumadora({
      raiz: n.raiz,
      piso: n.piso,
      tampas: [{ grupo: d.tampa, angulo: d.angulo, atraso: 0 }],
      ancoras: { ...d.ancoras, saida, passagem },
      brilho: d.brilho,
      luz: d.luz,
      escalaBrilho: d.brilho.scale.clone(),
    });
  }

  montarDefumadoraGLB(gltf) {
    const cfg = MODELOS.defumadora;
    const modelo = new THREE.Group();
    modelo.add(gltf.scene);
    modelo.rotation.set(...(cfg.rotacao || [0, 0, 0]).map((g) => g * GRAUS));
    const n = normalizar(modelo);
    const raiz = n.raiz;
    modelo.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of [].concat(o.material)) {
        if (cfg.duplaFace) m.side = THREE.DoubleSide;
        if (cfg.material?.metalness != null) m.metalness = cfg.material.metalness;
        if (cfg.material?.roughness != null) m.roughness = cfg.material.roughness;
        if (cfg.material?.reflexo != null) m.envMapIntensity = cfg.material.reflexo;
      }
    });
    if (cfg.sombra) sombrear(raiz, { piso: n.piso, ...cfg.sombra });
    if (this.debug) listarPecas('defumadora', gltf.scene);

    // tampas: cada uma é um grupo de peças do GLB que gira junto em torno da dobradiça
    const tampas = [];
    for (const t of cfg.tampas || []) {
      const nos = [];
      gltf.scene.traverse((o) => {
        if (t.pecas.includes(o.name)) nos.push(o);
      });
      if (!nos.length) continue;
      const grupo = new THREE.Group();
      if (t.pivo) grupo.position.fromArray(t.pivo);
      else {
        const cx = new THREE.Box3();
        for (const o of nos) cx.expandByObject(o);
        grupo.position.set((cx.min.x + cx.max.x) / 2, cx.min.y, cx.min.z); // aresta de baixo/atrás
      }
      raiz.add(grupo);
      raiz.updateMatrixWorld(true);
      if (t.corte) {
        // a peça é maior que a porta (no modelo do Tripo ela é a metade de cima inteira do
        // tambor): só gira o que fica entre a frente (0°) e o ângulo "ate", medido em volta
        // do eixo do tambor. O resto continua preso ao corpo.
        const [yc, zc] = t.corte.eixo;
        const cos = Math.cos(t.corte.ate * GRAUS);
        const sen = Math.sin(t.corte.ate * GRAUS);
        const paraRaiz = new THREE.Matrix4();
        const inversa = raiz.matrixWorld.clone().invert();
        const malhas = [];
        for (const o of nos) o.traverse((m) => m.isMesh && malhas.push(m));
        for (const m of malhas) {
          paraRaiz.multiplyMatrices(inversa, m.matrixWorld);
          const geo = recortarMalha(m, (p) => {
            p.applyMatrix4(paraRaiz);
            return (p.y - yc) * cos - (p.z - zc) * sen;
          });
          if (!geo) continue;
          const porta = new THREE.Mesh(geo, m.material);
          porta.name = `${m.name || 'peca'}_porta`;
          m.parent.add(porta);
          porta.position.copy(m.position);
          porta.quaternion.copy(m.quaternion);
          porta.scale.copy(m.scale);
          porta.updateMatrixWorld(true);
          grupo.attach(porta);
        }
      } else for (const o of nos) grupo.attach(o);
      if (this.debug) grupo.add(new THREE.AxesHelper(0.12));
      tampas.push({ grupo, angulo: (t.angulo || 75) * GRAUS * (t.inverter ? -1 : 1), atraso: t.atraso || 0 });
    }
    if (!tampas.length) console.info('[Dona Nice] defumadora.glb sem peças de tampa configuradas: a carne sai num clarão.');

    // junta as peças: o corpo inteiro vira uma malha só, e cada porta outra (de ~85 comandos de
    // desenho por passada para 2)
    const malhasDe = (no) => {
      const lista = [];
      no.traverse((o) => {
        if (!o.isMesh) return;
        if (o.visible && o.geometry.attributes.position?.count) lista.push(o);
        else if (o.geometry.attributes.position && !o.geometry.attributes.position.count) o.visible = false;
      });
      return lista;
    };
    for (const tp of tampas) fundir(malhasDe(tp.grupo), tp.grupo, 'porta');
    fundir(malhasDe(gltf.scene), raiz, 'corpo');

    // âncoras
    const ancora = (nome) => {
      const o = new THREE.Object3D();
      o.position.fromArray(cfg.ancoras?.[nome] || this.padrao[nome]);
      raiz.add(o);
      if (this.debug) {
        const cor = { grelha: 0x00ff88, passagem: 0xff7a00, saida: 0xffd400 }[nome] ?? 0x00aaff;
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.008), new THREE.MeshBasicMaterial({ color: cor, depthTest: false }));
        o.add(s);
      }
      return o;
    };
    const ancoras = { grelha: ancora('grelha'), passagem: ancora('passagem'), saida: ancora('saida'), chamine: ancora('chamine') };

    // miolo (grelha, brasa, luz de fogo)
    const mi = cfg.miolo || {};
    const L = mi.comprimento || this.padrao.comprimento;
    const R = mi.raio || this.padrao.raio;
    const miolo = P.criarMiolo(L, R, { grelha: tampas.length > 0 && mi.ativo !== false, casca: false, brilhoTex: this.texBrilho });
    if (mi.centro) miolo.grupo.position.fromArray(mi.centro);
    else {
      miolo.grupo.position.copy(ancoras.grelha.position);
      miolo.grupo.position.y -= R * 0.14;
    }
    raiz.add(miolo.grupo);
    if (!tampas.length) miolo.brilho.material.depthTest = false;

    // fumaça parada dentro da câmara: sem ela o interior aparece limpo, como se estivesse
    // vazio. São véus presos à defumadora; só dá para vê-los pela porta aberta. Os dois
    // primeiros são escuros e ficam no fundo, sujando a parede de fuligem.
    const nevoa = [];
    const nv = cfg.nevoa;
    if (nv && tampas.length) {
      const [cx, cy, cz] = nv.centro;
      const [lx, ly, lz] = nv.tamanho;
      const total = nv.veus || 9;
      const acaso = (a, b) => a + (b - a) * Math.random();
      for (let i = 0; i < total; i++) {
        const escuro = i < 2;
        const mat = new THREE.SpriteMaterial({ map: this.texFumaca, color: escuro ? 0x110b09 : i % 3 === 0 ? 0xa3714b : 0x8f837b, transparent: true, opacity: 0, depthWrite: false, fog: false });
        mat.rotation = acaso(0, Math.PI * 2);
        const s = new THREE.Sprite(mat);
        const base = new THREE.Vector3(
          cx + (escuro ? (i ? 0.26 : -0.26) : acaso(-0.42, 0.42)) * lx,
          cy + (escuro ? 0.05 : acaso(-0.3, 0.22)) * ly,
          cz + (escuro ? -0.36 : acaso(-0.2, 0.4)) * lz
        );
        const tam = (escuro ? 1.22 : acaso(0.62, 1.0)) * ly;
        s.scale.setScalar(tam);
        s.position.copy(base);
        s.renderOrder = escuro ? 1 : 2;
        raiz.add(s);
        nevoa.push({ s, base, escuro, alfa: escuro ? 0.78 : acaso(0.3, 0.5), fase: acaso(0, 6.28), giro: acaso(-0.22, 0.22) });
      }
    }

    this.instalarDefumadora({ raiz, piso: n.piso, tampas, ancoras, nevoa, brilho: miolo.brilho, luz: miolo.luz, escalaBrilho: miolo.brilho.scale.clone() });
  }

  instalarDefumadora(d) {
    if (this.defumadora) this.scene.remove(this.defumadora.raiz);
    d.temTampa = d.tampas.length > 0;
    d.nevoa = d.nevoa || [];
    // sombra de contato no chão: sem ela a defumadora parece flutuar em cima da página
    const sombra = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 1.15),
      new THREE.MeshBasicMaterial({ map: this.texBrilho, color: 0x000000, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false, fog: false })
    );
    sombra.rotation.x = -Math.PI / 2;
    sombra.position.set(-0.02, d.piso + 0.002, 0.03);
    sombra.renderOrder = -3;
    d.raiz.add(sombra);
    // luz de brasa no chão e halo atrás, para recortar a silhueta no escuro
    const chao = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 1.1),
      new THREE.MeshBasicMaterial({ map: this.texBrilho, color: 0xff5416, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })
    );
    chao.rotation.x = -Math.PI / 2;
    chao.position.set(0, d.piso + 0.004, 0.04);
    d.raiz.add(chao);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.texBrilho, color: 0x8f2a12, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })
    );
    halo.scale.set(2.4, 1.8, 1);
    halo.position.set(0, 0.02, -0.55);
    halo.renderOrder = -1;
    d.raiz.add(halo);
    d.luz.layers.enableAll();
    this.scene.add(d.raiz);
    this.defumadora = d;
  }

  /* ---------- pratos ----------
     A costela é uma peça à parte (this.viajante): sai da defumadora, dá a volta pela página
     inteira e volta para ela no fim. Os outros pratos moram na vitrine (this.pratos), todos
     no mesmo lugar — a vaga do anel —, e só um aparece por vez. */
  montarPratos() {
    this.viajante = new THREE.Group();
    this.pratos = new THREE.Group();
    this.pratos.visible = false;
    this.scene.add(this.viajante, this.pratos);
    this.itens = {};
    for (const id of Object.keys(PRATOS)) {
      this.itens[id] = { peso: 0, obj: null };
      this.instalarPrato(id, PRATOS[id](), false);
    }
  }

  instalarPrato(id, modelo, doGLB) {
    const cfg = MODELOS[id] || {};
    if (doGLB && cfg.rotacao) modelo.rotation.set(...cfg.rotacao.map((g) => g * GRAUS));
    const envelope = new THREE.Group();
    envelope.add(modelo);
    const n = normalizar(envelope);
    const costela = id === 'costela';
    const grupo = costela ? this.viajante : this.pratos;
    const camada = costela ? FRENTE : this.frenteVitrine.camada;
    n.raiz.traverse((o) => o.layers.enable(camada));
    const it = this.itens[id];
    if (it.obj) grupo.remove(it.obj);
    it.obj = n.raiz;
    it.escala = cfg.escala ?? 1;
    it.inclinacao = cfg.inclinacao ?? 0;
    it.frente = (cfg.frente ?? 0) * GRAUS;
    it.obj.visible = costela || it.peso > 0.01;
    grupo.add(it.obj);
    if (doGLB) this.aquecer(it.obj);
  }

  /* a vitrine avisa qual estrela está na vez (e se ela pede braseiro) */
  mostrar(id, brasa = false, direcao = 1) {
    this.brasaPedida = !!brasa;
    if (!this.itens[id] || id === this.destaque) return;
    this.destaque = id;
    this.giroAlvo = 0.5 * (direcao < 0 ? -1 : 1); // meneio da troca (some sozinho)
    if (this.vaga.visivel) this.golpear();
  }

  /* a faca cruza a tela na frente do prato enquanto ele troca */
  golpear() {
    if (!this.faca.obj) return;
    this.faca.t = 0;
    this.faca.estourou = false;
  }

  /* faíscas onde o ponteiro passa (x, y na tela, de −1 a 1) */
  faiscar(x, y) {
    const z = -1.2;
    const tam = this.unidade(z) * 0.3;
    this.telaParaMundo(x, y, z, v2);
    this.faiscas.emitir(v2, (Math.random() - 0.5) * 0.3 * tam, (0.15 + Math.random() * 0.35) * tam, 0, (0.03 + Math.random() * 0.04) * tam, 0.45 + Math.random() * 0.6, 0.9);
  }

  /* ---------- peças de cena (carvão do braseiro e a faca) ---------- */
  instalarPeca(id, modelo, doGLB) {
    const cfg = MODELOS[id] || {};
    if (doGLB && cfg.rotacao) modelo.rotation.set(...cfg.rotacao.map((g) => g * GRAUS));
    const envelope = new THREE.Group();
    envelope.add(modelo);
    const n = normalizar(envelope);

    if (id.startsWith('carvao')) {
      this.matBrasa = this.matBrasa.filter((b) => b.id !== id);
      n.raiz.traverse((o) => {
        if (!o.isMesh) return;
        if (o.name === 'brasa') this.matBrasa.push({ id, m: o.material, miolo: true });
        else if (doGLB && cfg.brasa) {
          // a própria textura vira luz: o que foi pintado como brasa acende de verdade
          [].concat(o.material).forEach((m) => {
            if (!m.map || !('emissive' in m)) return;
            m.emissiveMap = m.map;
            m.emissive = new THREE.Color(0xff6418);
            m.needsUpdate = true;
            this.matBrasa.push({ id, m, miolo: false });
          });
        }
      });
    }

    this.pecas[id] = n.raiz;
    if (doGLB) this.aquecer(n.raiz);
    if (id === 'faca') {
      const f = this.faca;
      if (f.obj) this.scene.remove(f.obj);
      f.obj = n.raiz;
      f.escala = cfg.escala ?? 1;
      f.obj.traverse((o) => o.layers.enable(f.frente.camada));
      f.obj.visible = false;
      this.scene.add(f.obj);
      return;
    }
    for (const c of this.cenas) {
      if (c.peca !== id) continue;
      if (c.obj) this.scene.remove(c.obj);
      c.obj = n.raiz.clone(true);
      c.obj.traverse((o) => o.layers.enable(c.frente.camada));
      c.obj.visible = false;
      c.escala = cfg.escala ?? 1;
      this.scene.add(c.obj);
    }
    this.montarFlutuantes();
  }

  /* ---------- preparo antecipado ----------
     A primeira vez que um modelo aparece, o navegador precisa mandar as texturas dele para a
     placa de vídeo e montar os programas de desenho — e isso trava um quadro bem na hora da
     troca de prato. Aqui as texturas vão subindo uma a uma, nos momentos ociosos, logo depois
     de carregadas. No celular elas também são reduzidas (até 1024 px): cabem na memória de
     vídeo e ninguém nota a diferença numa tela pequena. */
  aquecer(objeto) {
    const vistas = new Set(this.filaTexturas);
    objeto.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of [].concat(o.material)) {
        for (const chave of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) {
          const tx = m[chave];
          if (tx && tx.image && !vistas.has(tx)) {
            vistas.add(tx);
            this.filaTexturas.push(tx);
          }
        }
      }
    });
    if (this.aquecendo || !this.filaTexturas.length) return;
    this.aquecendo = true;
    const ocioso = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 600 }) : (f) => setTimeout(f, 60);
    const proxima = () => {
      const tx = this.filaTexturas.shift();
      if (!tx) return (this.aquecendo = false);
      try {
        const img = tx.image;
        const maior = Math.max(img.width || 0, img.height || 0);
        if (this.movel && maior > 1024) {
          const k = 1024 / maior;
          const tela = document.createElement('canvas');
          tela.width = Math.round(img.width * k);
          tela.height = Math.round(img.height * k);
          tela.getContext('2d').drawImage(img, 0, 0, tela.width, tela.height);
          tx.image = tela;
          tx.needsUpdate = true;
        }
        this.renderer.initTexture(tx);
      } catch {
        /* se não der, a textura sobe normalmente quando o modelo aparecer */
      }
      ocioso(proxima);
    };
    ocioso(proxima);
  }

  /* ---------- carvões desfocados que flutuam ao fundo ----------
     Cópias dos carvões do braseiro numa camada só deles. A cada quadro essa camada é
     desenhada sozinha e copiada, pequena e borrada, para a tela #palco-longe. */
  montarFlutuantes() {
    if (!this.ctxLonge) return;
    for (const f of this.flutuantes) this.scene.remove(f.obj);
    const fontes = ['carvao1', 'carvao2'].map((id) => this.pecas[id]).filter(Boolean);
    const lista = fontes.length ? (this.movel ? FLUTUANTES.slice(0, 5) : FLUTUANTES) : [];
    this.flutuantes = lista.map(([x, y, s, par], i) => {
      const obj = fontes[i % fontes.length].clone(true);
      obj.traverse((o) => o.layers.set(LONGE));
      obj.rotation.set(i * 1.3, i * 2.1, i * 0.7);
      this.scene.add(obj);
      return { obj, x, y, s, par, fase: i * 1.9, giro: [0.05 + (i % 3) * 0.03, 0.07 + (i % 4) * 0.025, 0.03 + (i % 2) * 0.04] };
    });
    if (this.filtroLonge === undefined) {
      // desfoque feito na própria tela pequena (barato); onde o navegador não tem, vai por CSS
      this.filtroLonge = 'filter' in this.ctxLonge;
      if (!this.filtroLonge) this.telaLonge.style.filter = 'blur(9px)';
    }
  }

  atualizarFlutuantes(t, dt) {
    const z = -1;
    const un = this.unidade(z);
    const rolado = this.sy / this.vh;
    for (const f of this.flutuantes) {
      // sobe sozinho, bem devagar, e acompanha a rolagem com atraso; ao sair por cima volta por baixo
      const y = ((((f.y + rolado * 2 * f.par + t * 0.012 * (0.6 + f.par) + 1.4) % 2.8) + 2.8) % 2.8) - 1.4;
      this.telaParaMundo(f.x + Math.sin(t * 0.11 + f.fase) * 0.03, y, z, f.obj.position);
      f.obj.scale.setScalar(f.s * un);
      f.obj.rotation.x += f.giro[0] * dt;
      f.obj.rotation.y += f.giro[1] * dt;
      f.obj.rotation.z += f.giro[2] * dt;
    }
  }

  /* ---------- GLBs ----------
     Devolve uma promessa que cumpre quando o essencial do hero (defumadora e costela)
     chegou; os outros modelos continuam carregando por trás, sem segurar a abertura. */
  carregarModelos() {
    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');
    loader.setDRACOLoader(draco);
    loader.setMeshoptDecoder(MeshoptDecoder);

    const existe = async (url) => {
      if (!url) return false;
      try {
        const r = await fetch(url, { method: 'HEAD' });
        return r.ok && !(r.headers.get('content-type') || '').includes('text/html');
      } catch {
        return false;
      }
    };
    const carregar = async (url) => {
      if (!(await existe(url))) return null;
      try {
        return await loader.loadAsync(url);
      } catch (e) {
        console.warn('[Dona Nice] não consegui ler', url, e);
        return null;
      }
    };
    const prato = (id) =>
      carregar(MODELOS[id]?.arquivo).then((g) => {
        if (!g) return;
        if (this.debug) listarPecas(id, g.scene);
        this.instalarPrato(id, g.scene, true);
      });
    const peca = (id) =>
      carregar(MODELOS[id]?.arquivo).then((g) => {
        if (g) this.instalarPeca(id, g.scene, true);
      });

    const defumadora = carregar(MODELOS.defumadora.arquivo).then((g) => {
      if (g) this.montarDefumadoraGLB(g);
    });
    const essenciais = Promise.all([defumadora, prato('costela')]);
    this.restante = essenciais
      .then(() =>
        Promise.all([
          ...Object.keys(PRATOS)
            .filter((id) => id !== 'costela')
            .map(prato),
          ...Object.keys(PECAS).map(peca),
        ])
      )
      .then(() => this.compilar());
    return essenciais.then(() => this.compilar());
  }

  /* monta de antemão os programas de desenho de tudo que está na cena (sem travar: o navegador
     faz isso em paralelo), para a primeira aparição de cada peça não engasgar */
  compilar() {
    const mascara = this.camera.layers.mask;
    this.camera.layers.enableAll();
    const pronto = this.renderer.compileAsync ? this.renderer.compileAsync(this.scene, this.camera) : Promise.resolve();
    this.camera.layers.mask = mascara;
    return pronto.catch(() => {});
  }

  /* ---------- por quadro ---------- */
  abertura(u) {
    const T = this.tempos;
    if (u < 3) return suave(T.tampaAbre[0], T.tampaAbre[1], u);
    return 1 - suave(T.tampaFecha[0], T.tampaFecha[1], u);
  }

  /* Se os quadros estão demorando (média acima de ~23 ms, menos de 43 por segundo), baixa a
     resolução do 3D um degrau. Não sobe de volta sozinha, para não ficar oscilando; mudar o
     tamanho da janela recomeça do máximo. */
  vigiar(dt) {
    if (!this.vigiando || dt <= 0 || dt > 0.25) return; // pausa, troca de aba…
    this.mediaQuadro += (dt * 1000 - this.mediaQuadro) * 0.05;
    this.relogioQualidade += dt;
    if (this.relogioQualidade < 2 || this.mediaQuadro < 23 || this.qualidade <= 0.56) return;
    this.qualidade = Math.max(0.55, this.qualidade - 0.15);
    this.relogioQualidade = 0;
    this.mediaQuadro = 16;
    this.redimensionar();
  }

  quadro(dt, tempo) {
    if (this.pausado || (document.hidden && !this.debug)) return;
    this.vigiar(dt);
    dt = Math.min(dt, 0.05);
    const alvo = window.scrollY;
    this.sy += (alvo - this.sy) * (1 - Math.exp(-dt * (this.movel ? 10 : 13)));
    if (Math.abs(alvo - this.sy) < 0.05) this.sy = alvo;
    const u = (this.u = this.mapearU(this.sy));

    const kp = 1 - Math.exp(-dt * 4);
    this.pont.x += (this.pont.ax - this.pont.x) * kp;
    this.pont.y += (this.pont.ay - this.pont.y) * kp;
    this.camera.position.x = this.pont.x * 0.12;
    this.camera.position.y = -this.pont.y * 0.08;

    this.frentes.length = 0;
    this.atualizarDefumadora(u, tempo, dt);
    this.atualizarPratos(u, tempo, dt);
    this.atualizarBraseiro(tempo, dt);
    this.atualizarFaca(dt);
    this.atualizarFogo(u, tempo, dt);

    const vento = 0.05 + Math.sin(tempo * 0.3) * 0.04;
    this.fumaca.atualizar(dt, vento);
    this.faiscas.atualizar(dt, vento * 2);
    const b = this.brasas.material.uniforms;
    b.uTempo.value = tempo;
    b.uRolagem.value = (this.sy / this.vh) * 1.4;

    const r = this.renderer;
    const pr = r.getPixelRatio();
    const largPx = this.telaFundo.width;
    const altPx = this.telaFundo.height;

    // carvões desfocados: andam quadro sim, quadro não (são lentos e borrados)
    const longe = this.flutuantes.length > 0 && (this.quadroN++ & 1) === 0;
    if (longe) this.atualizarFlutuantes(tempo, dt * 2);

    // tudo já está no lugar: calcula as posições da cena uma vez para todos os desenhos do quadro
    this.scene.updateMatrixWorld();

    // tela de trás (carvões desfocados): desenhados direto no tamanho pequeno dela, num canto
    // da tela de desenho, e copiados de lá — sem passar por um desenho em tela cheia
    if (longe) {
      const cl = this.ctxLonge;
      const tl = this.telaLonge;
      this.camera.layers.set(LONGE);
      r.setViewport(0, 0, tl.width / pr, tl.height / pr);
      r.setScissor(0, 0, tl.width / pr, tl.height / pr);
      r.setScissorTest(true);
      r.toneMappingExposure = 0.62; // mais escuros que a cena: é fundo, não pode disputar com o conteúdo
      r.render(this.scene, this.camera);
      r.toneMappingExposure = 1.08;
      r.setViewport(0, 0, this.largura, this.altura);
      cl.clearRect(0, 0, tl.width, tl.height);
      if (this.filtroLonge) cl.filter = `blur(${this.desfoqueLonge.toFixed(2)}px)`;
      cl.drawImage(this.telaFundo, 0, altPx - tl.height, tl.width, tl.height, 0, 0, tl.width, tl.height);
    }

    // tela da frente: o que está à frente do texto é desenhado à parte e copiado para ela, da
    // peça mais distante para a mais próxima. Para custar pouco:
    //  · peças vizinhas que já estão inteiras na frente vão juntas, numa passada só (só quem
    //    está no meio da troca de lado, meio transparente, precisa de uma passada própria);
    //  · desenha-se e copia-se apenas o retângulo que elas ocupam, não a tela toda.
    const ctx = this.ctxFrente;
    const F = this.frentes;
    const S = this.sujo;
    if (S.x1 > S.x0) {
      ctx.clearRect(S.x0, S.y0, S.x1 - S.x0, S.y1 - S.y0);
      S.x0 = S.y0 = S.x1 = S.y1 = 0;
    }
    if (F.length) {
      F.sort((a, b2) => a.z - b2.z);
      r.setScissorTest(true);
      for (let i = 0; i < F.length; ) {
        const inteira = F[i].alfa >= 0.995;
        let { x0, y0, x1, y1 } = F[i];
        this.camera.layers.set(F[i].camada);
        let j = i + 1;
        if (inteira) {
          for (; j < F.length && F[j].alfa >= 0.995; j++) {
            this.camera.layers.enable(F[j].camada);
            x0 = Math.min(x0, F[j].x0);
            y0 = Math.min(y0, F[j].y0);
            x1 = Math.max(x1, F[j].x1);
            y1 = Math.max(y1, F[j].y1);
          }
        }
        r.setScissor(x0 / pr, (altPx - y1) / pr, (x1 - x0) / pr, (y1 - y0) / pr);
        r.render(this.scene, this.camera);
        ctx.globalAlpha = inteira ? 1 : F[i].alfa;
        ctx.drawImage(this.telaFundo, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
        if (S.x1 === S.x0) Object.assign(S, { x0, y0, x1, y1 });
        else {
          S.x0 = Math.min(S.x0, x0);
          S.y0 = Math.min(S.y0, y0);
          S.x1 = Math.max(S.x1, x1);
          S.y1 = Math.max(S.y1, y1);
        }
        i = j;
      }
      ctx.globalAlpha = 1;
    }
    r.setScissorTest(false);
    // tela do fundo: a cena inteira (menos os carvões desfocados, que têm a tela deles)
    this.camera.layers.enableAll();
    this.camera.layers.disable(LONGE);
    r.render(this.scene, this.camera);

    if (this.hud) {
      const nome = (c) => (c === FRENTE ? 'costela' : c === this.frenteVitrine.camada ? 'prato' : c === this.faca.frente.camada ? 'faca' : 'carvão');
      this.hud.textContent = `u ${u.toFixed(3)}\ncostela z ${this.viajante.position.z.toFixed(2)}  no anel ${this.pesoAnel.toFixed(2)}  ·  vitrine: ${this.destaque} ${this.pesoEstrela.toFixed(2)}\nna frente do texto: ${F.length ? F.map((f) => `${nome(f.camada)} ${Math.round(f.alfa * 100)}%`).join(', ') : 'nada'}\nfogo ${this.faixaFogo.material.uniforms.uForca.value.toFixed(2)}  braseiro ${this.brasaP.toFixed(2)}`;
    }
  }

  /* Registra uma peça para a tela da frente, com a opacidade que a posição dela pede e o
     retângulo que ela ocupa na tela (pos = centro da peça no mundo; tamanho = maior dimensão;
     folga = quanto além disso reservar, para quem tem brilho em volta). Quem está fora da tela
     não entra. */
  porNaFrente(registro, z, tamanho, pos, folga = 0.95) {
    const faixa = Math.max(0.05, tamanho * FAIXA_TROCA);
    const alfa = suave(-faixa, faixa, z);
    if (alfa < 0.01) return;
    const W = this.telaFundo.width;
    const H = this.telaFundo.height;
    const pxPorUnidade = H / 2 / this.meiaAltura(pos.z);
    const cx = W / 2 + (pos.x - this.camera.position.x) * pxPorUnidade;
    const cy = H / 2 - (pos.y - this.camera.position.y) * pxPorUnidade;
    const raio = tamanho * folga * pxPorUnidade + 6;
    const x0 = Math.max(0, Math.floor(cx - raio));
    const y0 = Math.max(0, Math.floor(cy - raio));
    const x1 = Math.min(W, Math.ceil(cx + raio));
    const y1 = Math.min(H, Math.ceil(cy + raio));
    if (x1 <= x0 || y1 <= y0) return;
    registro.alfa = alfa;
    registro.z = z;
    registro.x0 = x0;
    registro.y0 = y0;
    registro.x1 = x1;
    registro.y1 = y1;
    this.frentes.push(registro);
  }

  atualizarDefumadora(u, t, dt) {
    const d = this.defumadora;
    const Q = this.poseDef;
    let visivel = true;
    let yExtra = 0;
    if (u <= 1) {
      amostrar(this.trDefHero, CAMPOS_DEF, u, Q);
    } else if (u < (this.chao ? 2.5 : this.trDefFinal[0].u)) {
      // depois do hero ela sobe junto com a página. (Com rodapé, o trecho final começa bem antes
      // de ela poder aparecer: quem decide se está à vista é a posição do rodapé, não um ponto
      // fixo da rolagem — senão ela surgia de repente, já com um pedaço dentro da tela.)
      amostrar(this.trDefHero, CAMPOS_DEF, 1, Q);
      yExtra = ((this.sy - this.yHeroFim) / this.vh) * 2;
      if (yExtra > 2.4) visivel = false;
    } else {
      amostrar(this.trDefFinal, CAMPOS_DEF, u, Q);
      if (this.chao) {
        // estacionada no rodapé: a roda da frente encosta na borda de cima dele, então a
        // defumadora chega junto com o rodapé e nunca fica por cima do texto dele
        const topo = this.chao.getBoundingClientRect().top;
        const S0 = Q.s * this.unidade(Q.z);
        const baixo = d.piso * 0.995 - 0.3 * 0.0998; // ponto mais baixo e mais próximo, já com a inclinação de 0,1 rad
        const yRodape = 1 - (2 * topo) / this.altura;
        Q.y = (yRodape * this.meiaAltura(Q.z + 0.3 * S0) - baixo * S0) / this.meiaAltura(Q.z);
        if (Q.y < -2.2) visivel = false; // ainda muito abaixo da tela (nem a fumaça chegaria)
      }
    }
    d.raiz.visible = visivel;
    const a = this.abertura(u);
    if (!visivel) {
      this.aAnt = a;
      d.luz.intensity = 0;
      return;
    }

    const e = this.entrada;
    const S = Q.s * this.unidade(Q.z) * (0.92 + 0.08 * e);
    this.telaParaMundo(Q.x, Q.y + yExtra - (1 - e) * 0.1 + Math.sin(t * 0.7) * 0.004, Q.z, d.raiz.position);
    d.raiz.scale.setScalar(S);
    d.raiz.rotation.set(0.1 + this.pont.y * 0.04, Q.ry + this.pont.x * 0.09 - (1 - e) * 0.35, 0);
    for (const tp of d.tampas) {
      const al = limitar((a - tp.atraso) / (1 - tp.atraso));
      tp.grupo.rotation.x = -(al * al * (3 - 2 * al)) * tp.angulo;
    }

    // fogo da câmara
    const cint = 0.86 + 0.14 * Math.sin(t * 13) * Math.sin(t * 7.3 + 1);
    const clarao = d.temTampa ? 0 : suave(0.42, 0.52, u) * (1 - suave(0.6, 0.78, u));
    d.luz.intensity = (0.2 + a * 1.1 + clarao * 2) * 0.085 * S * S * cint;
    d.brilho.material.opacity = Math.min(1, (0.1 + a * 0.55 + clarao) * cint);
    d.brilho.scale.copy(d.escalaBrilho).multiplyScalar(1 + clarao * 1.3);

    // véus de fumaça dentro da câmara (aparecem conforme a porta abre)
    for (const v of d.nevoa) {
      const m = v.s.material;
      m.opacity = v.alfa * a * (v.escuro ? 1 : 0.72 + 0.28 * Math.sin(t * 0.6 + v.fase));
      v.s.visible = m.opacity > 0.004;
      if (v.escuro || !v.s.visible) continue;
      m.rotation += v.giro * dt;
      v.s.position.set(v.base.x + Math.sin(t * 0.31 + v.fase) * 0.02, v.base.y + Math.sin(t * 0.23 + v.fase * 1.7) * 0.008, v.base.z + Math.cos(t * 0.27 + v.fase) * 0.012);
    }
    d.raiz.updateMatrixWorld(true);

    // fumaça: chaminé sempre, câmara quando a tampa se mexe ou está aberta
    const f = this.fumaca;
    this.acCh += dt * 13;
    if (this.acCh > 1) {
      d.ancoras.chamine.getWorldPosition(v1);
      while (this.acCh > 1) {
        this.acCh -= 1;
        f.emitir(v1, (Math.random() - 0.5) * 0.05 * S, (0.1 + Math.random() * 0.05) * S, (Math.random() - 0.5) * 0.03 * S, (0.1 + Math.random() * 0.07) * S, 3.2 + Math.random() * 2.2, 0.5);
      }
    }
    const mexe = Math.min(1, (Math.abs(a - this.aAnt) / Math.max(dt, 1e-3)) * 0.7);
    this.aAnt = a;
    if (a > 0.03 || clarao > 0.05) {
      this.acCam += dt * ((d.temTampa ? 11 * a : 5) + mexe * 55 + clarao * 40);
      if (this.acCam > 1) {
        d.ancoras.grelha.getWorldPosition(v1);
        // com porta, a fumaça nasce perto da boca da câmara e escapa para a frente e para cima
        v3.set(0, 0, d.temTampa ? 1 : 0).applyQuaternion(d.raiz.quaternion);
        while (this.acCam > 1) {
          this.acCam -= 1;
          const lado = (Math.random() - 0.5) * (d.temTampa ? 0.19 : 0.3) * S;
          const fora = (d.temTampa ? 0.03 + Math.random() * 0.07 : Math.random() * 0.05) * S;
          const sai = (d.temTampa ? 0.035 + Math.random() * 0.06 : Math.random() * 0.03) * S;
          v2.set(v1.x + lado + v3.x * fora, v1.y + (d.temTampa ? 0.02 + Math.random() * 0.05 : 0) * S, v1.z + (d.temTampa ? v3.z * fora : fora));
          f.emitir(
            v2,
            (Math.random() - 0.5) * 0.06 * S + v3.x * sai,
            (0.06 + Math.random() * 0.08) * S,
            d.temTampa ? v3.z * sai : sai,
            (0.09 + Math.random() * 0.09) * S,
            2.4 + Math.random() * 2,
            0.36 + mexe * 0.2
          );
        }
      }
    }
  }

  /* a vaga da vitrine: o lugar dos pratos em destaque (acompanha o elemento #anel na página) */
  atualizarVaga() {
    const V = this.vaga;
    const a = this.anel;
    V.visivel = false;
    if (!a.el) return;
    const r = a.el.getBoundingClientRect();
    if (r.width < 2 || r.bottom < -this.altura * 0.35 || r.top > this.altura * 1.35) return;
    V.visivel = true;
    V.x = ((r.left + r.width / 2) / this.largura) * 2 - 1;
    V.y = -(((r.top + r.height * (0.5 - (a.fy || 0))) / this.altura) * 2 - 1);
    V.z = this.retrato ? a.z[1] : a.z[0];
    V.s = Math.max(0.0001, (r.width * a.tam) / this.unidadePx());
  }

  atualizarPratos(u, t, dt) {
    this.atualizarVaga();
    const V = this.vaga;
    const d = this.defumadora;
    const T = this.tempos;
    const VOLTA = Math.PI * 2;

    /* ----- a costela: viaja a página inteira, sozinha (não vira outro prato) ----- */
    const L = amostrar(this.trCarne, CAMPOS_CARNE, u, this.poseCarne);
    // Quando é ela a estrela da vez, pousa na vaga da vitrine. Pouso e decolagem são por tempo,
    // não por rolagem: assim ela nunca fica parada no meio do caminho, em cima de outro prato.
    let vagaLivre = true;
    for (const id in this.itens) if (id !== 'costela' && this.itens[id].peso > 0.25) vagaLivre = false;
    const F = this.anel.faixa;
    const pousa = this.destaque === 'costela' && V.visivel && vagaLivre && u > F[0] && u < F[1];
    this.pesoAnel += ((pousa ? 1 : 0) - this.pesoAnel) * (1 - Math.exp(-dt * 4));
    if (this.pesoAnel > 0.999) this.pesoAnel = 1;
    else if (this.pesoAnel < 0.001) this.pesoAnel = 0;
    const p = this.pesoAnel * this.pesoAnel * (3 - 2 * this.pesoAnel);
    const z = mix(L.z, V.z, p);
    this.telaParaMundo(mix(L.x, V.x, p) + this.pont.x * 0.01, mix(L.y, V.y, p) - this.pont.y * 0.01, z, v1);
    let esc = Math.max(0.0001, mix(L.s, V.s, p)) * this.unidade(z);

    // giro: solta, ela roda devagar; pousada na vitrine fica de frente e só balança de leve
    const dU = u - this.uAnt;
    this.uAnt = u;
    this.yaw += (dt * 0.22 + dU * 2.4) * (1 - p);
    if (p > 0.001) {
      const deFrente = Math.round(this.yaw / VOLTA) * VOLTA; // a volta inteira mais próxima
      this.yaw += (deFrente - this.yaw) * (1 - Math.exp(-dt * 5 * p));
    }
    const balanco = Math.sin(t * 0.62) * 0.2;
    e1.set(mix(L.rx, 0.42, p) + this.pont.y * 0.14, this.yaw + balanco * p + this.pont.x * mix(0.3, 0.2, p), L.rz * (1 - p));
    q1.setFromEuler(e1);

    // Presa à defumadora no começo e no fim. Ela não vai da grelha direto para o caminho livre
    // (assim atravessava a parede do tambor): primeiro anda até a boca da câmara (âncora
    // "saida"), alinhada com a defumadora e ainda pequena, e só depois de passar inteira pela
    // porta se solta. Na volta, o inverso.
    let w;
    let k; // 0 = na grelha · 1 = na boca da câmara
    if (u < 3) {
      w = 1 - suave(T.carneSolta[0], T.carneSolta[1], u);
      k = suave(T.carneSai[0], T.carneSai[1], u);
    } else {
      w = suave(T.carneChega[0], T.carneChega[1], u);
      k = 1 - suave(T.carneEntra[0], T.carneEntra[1], u);
    }
    if (!d.raiz.visible) w = 0;
    if (w > 0.001) {
      // curva grelha → passagem → saída: primeiro sobe (os ossos têm de passar por cima da borda
      // da frente do tambor), depois avança para fora
      d.ancoras.grelha.getWorldPosition(v2);
      d.ancoras.passagem.getWorldPosition(v3);
      d.ancoras.saida.getWorldPosition(v4);
      v2.multiplyScalar((1 - k) * (1 - k))
        .addScaledVector(v3, 2 * k * (1 - k))
        .addScaledVector(v4, k * k);
      v1.lerp(v2, w);
      esc = mix(esc, d.raiz.scale.x * FATOR_GRELHA, w);
      q1.slerp(d.raiz.quaternion, w);
    }
    // sem porta no modelo: a carne nasce no clarão em vez de ficar visível lá dentro
    if (!d.temTampa) esc *= u < 3 ? suave(T.carneSai[0], T.carneSai[0] + 0.12, u) : 1 - suave(T.carneEntra[1] - 0.14, T.carneEntra[1], u);

    const c = this.itens.costela;
    this.viajante.position.copy(v1);
    this.viajante.quaternion.copy(q1);
    c.obj.scale.setScalar(Math.max(1e-4, esc * c.escala));
    c.obj.rotation.x = c.inclinacao * (1 - w);
    c.obj.rotation.y = c.frente * p;
    // dentro da defumadora fechada ninguém a vê: não precisa ser desenhada
    this.viajante.visible = !(w > 0.999 && k < 0.001 && this.abertura(u) < 0.005);
    if (this.viajante.visible) this.porNaFrente(this.frenteCostela, v1.z, esc, this.viajante.position);

    /* ----- os pratos da vitrine: fixos na vaga, independentes da costela ----- */
    this.giroAlvo *= Math.exp(-dt * 3.2);
    this.giro += (this.giroAlvo - this.giro) * (1 - Math.exp(-dt * 9));
    const ativo = this.destaque === 'costela' ? null : this.destaque;
    // o prato novo só entra depois que o anterior sumiu (e, se era a costela, depois que ela decolou)
    let livre = this.pesoAnel < 0.3;
    for (const id in this.itens) if (id !== 'costela' && id !== ativo && this.itens[id].peso > 0.22) livre = false;
    const kq = 1 - Math.exp(-dt * 11);
    const escV = V.s * this.unidade(V.z);
    let algum = false;
    for (const id in this.itens) {
      if (id === 'costela') continue;
      const it = this.itens[id];
      const alvo = id === ativo && livre ? 1 : 0;
      it.peso += (alvo - it.peso) * kq;
      if (it.peso < 0.004 && alvo === 0) it.peso = 0;
      it.obj.visible = V.visivel && it.peso > 0.01;
      if (!it.obj.visible) continue;
      algum = true;
      it.obj.scale.setScalar(Math.max(1e-4, escV * it.escala * mola(it.peso)));
      it.obj.rotation.x = it.inclinacao;
      it.obj.rotation.y = it.frente; // o melhor ângulo de cada prato
    }
    this.pratos.visible = algum;
    if (algum) {
      this.telaParaMundo(V.x + this.pont.x * 0.01, V.y - this.pont.y * 0.01, V.z, this.pratos.position);
      e1.set(0.42 + this.pont.y * 0.14, balanco + this.giro + this.pont.x * 0.2, 0);
      this.pratos.quaternion.setFromEuler(e1);
      this.porNaFrente(this.frenteVitrine, V.z, escV, this.pratos.position);
    }
    // quanto a estrela da vez já está no lugar (o braseiro espera por isso)
    this.pesoEstrela = V.visivel ? (ativo ? this.itens[ativo].peso : this.pesoAnel) : 0;
  }

  /* braseiro: os carvões sobem, um depois do outro, e se juntam debaixo do prato */
  atualizarBraseiro(t, dt) {
    const quer = this.brasaPedida && this.pesoEstrela > 0.6;
    this.brasaP = limitar(this.brasaP + (quer ? dt / 0.95 : -dt / 0.5));
    const C = this.vaga;
    const up = this.unidadePx();
    const kx = up / (this.largura / 2);
    const ky = up / (this.altura / 2);
    const tamPrato = C.s * this.unidade(C.z);
    const n = this.cenas.length;
    const atraso = 0.07;
    for (let i = 0; i < n; i++) {
      const c = this.cenas[i];
      if (!c.obj) continue;
      const local = limitar((this.brasaP - i * atraso) / (1 - (n - 1) * atraso));
      if (local <= 0.001) {
        c.obj.visible = false;
        continue;
      }
      const e = chega(local);
      const al = c.alvo;
      const x = mix(c.de[0], C.x + al[0] * C.s * kx, e);
      const y = mix(c.de[1], C.y + al[1] * C.s * ky + Math.sin(t * 0.9 + c.fase) * 0.006, e);
      const z = mix(c.de[2], C.z + al[2] * tamPrato, e);
      const tam = mix(c.de[3], al[3] * C.s, e);
      const esc = Math.max(1e-4, tam * this.unidade(z) * c.escala);
      this.telaParaMundo(x, y, z, c.obj.position);
      c.obj.scale.setScalar(esc);
      const voo = (i % 2 ? 3 : -3) * (1 - e);
      c.obj.rotation.set(al[4] + voo * 0.35, al[5] + Math.sin(t * 0.5 + c.fase) * 0.16 + voo * 0.6, al[6] + voo);
      c.obj.visible = true;
      this.porNaFrente(c.frente, z, esc, c.obj.position);
    }
  }

  /* golpe da faca: cruza a tela em diagonal, na frente do prato, e deixa um risco de luz */
  atualizarFaca(dt) {
    const f = this.faca;
    const r = this.rastro;
    if (!f.obj || f.t >= 1) {
      if (f.obj) f.obj.visible = false;
      r.visible = false;
      return;
    }
    f.t = Math.min(1, f.t + dt / 0.62);
    const p = f.t;
    const k = p * p * (3 - 2 * p);
    const C = this.vaga;
    const up = this.unidadePx();
    const kx = up / (this.largura / 2);
    const ky = up / (this.altura / 2);
    const z = Math.max(0.9, C.z + 0.6 * C.s * this.unidade(C.z));
    const esc = 1.55 * C.s * this.unidade(z) * f.escala;
    this.telaParaMundo(C.x + mix(1.25, -1.25, k) * C.s * kx, C.y + mix(1.05, -1.05, k) * C.s * ky, z, f.obj.position);
    f.obj.scale.setScalar(esc);
    // o modelo já vem em diagonal, com a ponta para baixo e para a esquerda: é a direção do golpe
    f.obj.rotation.set(0.15, 0.5 - k * 1.0, -0.35 + (0.5 - k) * 0.45);
    f.obj.visible = true;
    this.telaParaMundo(C.x, C.y, z, r.position);
    r.rotation.z = Math.atan2(2.1, 2.5);
    r.scale.set(esc * 2.4 * Math.min(1, p * 2.4), esc * 0.07, 1);
    r.material.opacity = Math.sin(p * Math.PI) ** 1.5 * 0.85;
    r.visible = true;
    this.porNaFrente(f.frente, z, esc, r.position, 1.7); // folga grande: inclui o risco de luz e o percurso do golpe
    if (p > 0.42 && !f.estourou) {
      // faíscas no instante em que a lâmina passa pelo prato
      f.estourou = true;
      const tam = C.s * this.unidade(C.z);
      this.telaParaMundo(C.x, C.y, C.z, v1);
      for (let i = 0; i < 34; i++) {
        const a = Math.random() * Math.PI * 2;
        const vel = (0.4 + Math.random() * 1.3) * tam;
        this.faiscas.emitir(v1, Math.cos(a) * vel, Math.sin(a) * vel * 0.8 + 0.3 * tam, 0, (0.025 + Math.random() * 0.03) * tam, 0.4 + Math.random() * 0.7, 1);
      }
    }
  }

  /* labaredas do braseiro e faixa de fogo no pé da tela */
  atualizarFogo(u, t, dt) {
    const C = this.vaga;
    const cint = 0.82 + 0.18 * Math.sin(t * 11) * Math.sin(t * 6.1 + 2);
    const F = suave(0.45, 1, this.brasaP);

    // carvão: a brasa pulsa
    for (const b of this.matBrasa) {
      if (b.miolo) b.m.color.setRGB(1.0 * cint, 0.36 * cint, 0.07 * cint);
      else b.m.emissiveIntensity = 0.25 + 0.4 * cint;
    }

    // labaredas, luz e faíscas do braseiro
    const tam = C.s * this.unidade(C.z);
    const ky = this.unidadePx() / (this.altura / 2);
    if (F > 0.01) {
      this.telaParaMundo(C.x, C.y - 0.6 * C.s * ky, C.z, v1);
      const arranjo = [[-0.3, 0.02, -0.22, 0.5, 1.0], [0.02, 0.0, -0.3, 0.62, 1.28], [0.3, 0.03, 0.16, 0.44, 0.8]];
      this.chamas.forEach((ch, i) => {
        const [dx, dy, dz, larg, alt] = arranjo[i];
        ch.visible = true;
        ch.position.set(v1.x + dx * tam, v1.y + dy * tam, v1.z + dz * tam);
        ch.scale.set(larg * tam, alt * tam, 1);
        ch.material.uniforms.uTempo.value = t * (0.9 + i * 0.13);
        ch.material.uniforms.uForca.value = F * (0.78 + 0.22 * cint);
      });
      this.luzBrasa.position.set(v1.x, v1.y + 0.1 * tam, v1.z + 0.25 * tam);
      this.luzBrasa.intensity = F * 1.5 * tam * tam * cint;
      this.acFaisca += dt * 26 * F;
      while (this.acFaisca > 1) {
        this.acFaisca -= 1;
        v2.set(v1.x + (Math.random() - 0.5) * 0.8 * tam, v1.y + Math.random() * 0.15 * tam, v1.z + (Math.random() - 0.5) * 0.3 * tam);
        this.faiscas.emitir(v2, (Math.random() - 0.5) * 0.5 * tam, (0.5 + Math.random() * 0.9) * tam, 0, (0.022 + Math.random() * 0.03) * tam, 0.7 + Math.random() * 1.1, 0.95);
      }
    } else {
      for (const ch of this.chamas) ch.visible = false;
      this.luzBrasa.intensity = 0;
    }

    // faixa de fogo: sobe nos intervalos entre as seções e quando a rolagem acelera
    const vel = Math.abs(this.sy - this.syAnt) / Math.max(dt, 1e-3) / this.vh;
    this.syAnt = this.sy;
    const alvoV = Math.min(1, vel * 0.2);
    this.velFogo += (alvoV - this.velFogo) * (1 - Math.exp(-dt * (alvoV > this.velFogo ? 7 : 1.5)));
    const noVao = 1 - suave(0, 0.2, Math.abs((u % 1) - 0.5));
    const ativo = suave(FOGO.inicio[0], FOGO.inicio[1], u) * (1 - 0.8 * suave(FOGO.fim[0], FOGO.fim[1], u));
    const forca = limitar((FOGO.base + FOGO.entreSecoes * noVao + FOGO.braseiro * F + FOGO.rolagem * this.velFogo) * ativo);
    const fx = this.faixaFogo;
    fx.visible = forca > 0.005;
    fx.material.uniforms.uForca.value = forca;
    fx.material.uniforms.uTempo.value = t;
    this.brasas.material.uniforms.uForca.value = 1 + forca * 1.6;
  }
}
