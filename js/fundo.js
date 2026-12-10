/* =========================================================================
   DONA NICE — fundo

   Nada de material realista: o fundo é clima de fogo, em vermelho e preto.
   Um shader pequeno desenha, atrás de tudo, fumaça avermelhada subindo, o
   clarão do fogo, veios de brasa no pé da tela e brasas desfocadas.

   Ele é renderizado numa tela bem pequena e esticada (fumaça é borrada por
   natureza), então custa quase nada. Cada seção da página tem o seu "humor":
   mais ou menos calor, e de que lado o clarão fica.
   ========================================================================= */

/* Humor de cada trecho da página.
   calor  0 = quase só preto · 1 = fogo alto
   lado   −1 = clarão à esquerda · 1 = à direita (onde ficam as peças 3D)
   fumaca quanto de fumaça avermelhada aparece */
const HUMORES = [
  { de: '[data-hero]', calor: 0.8, lado: 0.75, fumaca: 0.9 },
  { de: '#estrelas', calor: 0.95, lado: 0.7, fumaca: 1.05 },
  { de: '#casa', calor: 0.7, lado: -0.5, fumaca: 0.9 },
  { de: '#contato', calor: 1.05, lado: 0.8, fumaca: 1.1 },
];

const VERTICE = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAGMENTO = `
precision highp float;
uniform vec2 uRes;
uniform float uTempo;
uniform float uRolagem; // quanto a página rolou, em alturas de tela
uniform float uCalor;
uniform float uLado;
uniform float uFumaca;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * ruido(p); p = p * 2.02 + vec2(3.1, 1.7); a *= 0.5; }
  return v;
}

// brasas fora de foco, subindo devagar
float brasas(vec2 p, float escala, float vel, float semente) {
  p *= escala;
  p.y -= uTempo * vel + uRolagem * vel * 14.0;
  vec2 c = floor(p);
  vec2 f = fract(p) - 0.5;
  float h = hash(c + semente);
  if (h < 0.7) return 0.0;
  vec2 o = (vec2(hash(c + semente + 1.3), hash(c + semente + 2.7)) - 0.5) * 0.36;
  float r = 0.1 + 0.2 * hash(c + semente + 4.1);
  float pisca = 0.5 + 0.5 * sin(uTempo * (0.7 + 2.0 * h) + h * 40.0);
  return smoothstep(r, r * 0.2, length(f - o)) * pisca;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float asp = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * asp, uv.y);
  float t = uTempo;

  // fumaça: ruído distorcido por ele mesmo, subindo; a rolagem empurra junto
  vec2 q = p * 1.5 + vec2(0.0, -t * 0.03 - uRolagem * 0.3);
  vec2 w = vec2(fbm(q + vec2(1.7, 9.2) + t * 0.018), fbm(q + vec2(8.3, 2.8) - t * 0.022));
  float fum = fbm(q + w * 1.5);
  float fios = smoothstep(0.36, 0.78, fum);

  // de onde vem o calor: do pé da tela e do lado das peças
  float x = (uv.x - 0.5) * 2.0;
  float pe = pow(clamp(1.0 - uv.y, 0.0, 1.0), 2.4);
  vec2 d = vec2((x - uLado * 0.5) * max(asp, 1.0) * 0.62, (uv.y - 0.45) * 1.25);
  float foco = exp(-dot(d, d) * 2.2);
  float calor = uCalor * (pe * (0.6 + 0.7 * fum) + foco * 0.42 * (0.6 + 0.7 * fum));

  // veios de brasa: linhas finas acesas, só perto do pé da tela
  vec2 r = p * 3.0 + w * 0.7 + vec2(0.0, -uRolagem * 0.55);
  float veio = pow(1.0 - abs(fbm(r + t * 0.012) * 2.0 - 1.0), 8.0);
  float pulso = 0.62 + 0.38 * sin(t * 0.7 + fum * 7.0);
  float zonaVeio = pe * 1.5 * smoothstep(0.62, 0.08, uv.y);

  vec3 cor = vec3(0.026, 0.016, 0.014);
  cor += vec3(0.34, 0.02, 0.03) * fios * uFumaca * (0.22 + 1.0 * calor); // fumaça tingida pelo fogo
  cor += vec3(0.82, 0.06, 0.08) * calor * calor * 0.5; // clarão vermelho
  cor += mix(vec3(0.9, 0.09, 0.07), vec3(1.0, 0.52, 0.1), veio) * veio * zonaVeio * uCalor * pulso * 0.9;

  float b = brasas(p, 3.0, 0.02, 1.0) * 0.5 + brasas(p + 5.0, 5.5, 0.035, 2.0) * 0.65 + brasas(p + 9.0, 9.0, 0.05, 3.0) * 0.8;
  cor += vec3(1.0, 0.3, 0.07) * b * (0.08 + 0.45 * calor);

  // fecha as bordas
  cor *= mix(0.45, 1.0, smoothstep(1.15, 0.25, length((uv - 0.5) * vec2(1.25, 1.05)) * 1.5));
  gl_FragColor = vec4(cor, 1.0);
}`;

function compilar(gl, tipo, fonte) {
  const s = gl.createShader(tipo);
  gl.shaderSource(s, fonte);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader não compilou');
  return s;
}

/* Liga o fundo. Devolve { quadro(tempo) } para chamar a cada quadro, ou null
   se o navegador não tiver WebGL (aí fica o degradê do CSS). */
export function montarFundo() {
  const tela = document.querySelector('#fundo-fogo');
  const pagina = document.querySelector('.pagina');
  if (!tela || !pagina) return null;

  /* onde começa cada trecho da página (o humor muda sem emenda visível entre as seções) */
  const trechos = HUMORES.map((h) => ({ ...h, el: document.querySelector(h.de), topo: 0 })).filter((h) => h.el);
  const medir = () => {
    const rolado = window.scrollY;
    for (const h of trechos) h.topo = h.el.getBoundingClientRect().top + rolado;
  };
  medir();
  if ('ResizeObserver' in window) new ResizeObserver(medir).observe(pagina);
  else addEventListener('resize', medir);
  document.fonts?.ready.then(medir);

  /* shader */
  let gl;
  let u;
  try {
    gl = tela.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
    if (!gl) throw new Error('sem WebGL');
    const prog = gl.createProgram();
    gl.attachShader(prog, compilar(gl, gl.VERTEX_SHADER, VERTICE));
    gl.attachShader(prog, compilar(gl, gl.FRAGMENT_SHADER, FRAGMENTO));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'programa não ligou');
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // um triângulo cobre a tela
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    u = Object.fromEntries(['uRes', 'uTempo', 'uRolagem', 'uCalor', 'uLado', 'uFumaca'].map((n) => [n, gl.getUniformLocation(prog, n)]));
  } catch (e) {
    console.warn('[Dona Nice] fundo animado indisponível, fica o degradê', e);
    tela.style.display = 'none';
    return null;
  }

  const redimensionar = () => {
    const w = tela.clientWidth || innerWidth;
    const h = tela.clientHeight || innerHeight;
    const k = (Math.max(w, h) > 1000 ? 440 : 320) / Math.max(w, h); // tela pequena de propósito
    tela.width = Math.max(2, Math.round(w * k));
    tela.height = Math.max(2, Math.round(h * k));
    gl.viewport(0, 0, tela.width, tela.height);
    gl.uniform2f(u.uRes, tela.width, tela.height);
  };
  redimensionar();
  let larguraAnt = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === larguraAnt && matchMedia('(pointer: coarse)').matches) return; // barra de endereço do celular
    larguraAnt = innerWidth;
    redimensionar();
  });
  tela.addEventListener('webglcontextlost', () => (tela.style.display = 'none'));

  const lento = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.2 : 1;
  const estado = { calor: trechos[0]?.calor ?? 0.8, lado: trechos[0]?.lado ?? 0.7, fumaca: trechos[0]?.fumaca ?? 1 };
  let tempoAnt = 0;
  let relogio = 0;
  let par = false;

  return {
    quadro(tempo) {
      par = !par;
      if (par || document.hidden) return; // 30 quadros por segundo bastam para fumaça
      const dt = Math.min(0.1, tempo - tempoAnt);
      tempoAnt = tempo;
      relogio += dt * lento;
      const rolado = window.scrollY;
      const meio = rolado + innerHeight * 0.5;
      let alvo = trechos[0];
      for (const h of trechos) if (h.topo <= meio) alvo = h;
      const k = 1 - Math.exp(-dt * 1.6);
      estado.calor += (alvo.calor - estado.calor) * k;
      estado.lado += (alvo.lado - estado.lado) * k;
      estado.fumaca += (alvo.fumaca - estado.fumaca) * k;
      gl.uniform1f(u.uTempo, relogio);
      gl.uniform1f(u.uRolagem, rolado / innerHeight);
      gl.uniform1f(u.uCalor, estado.calor);
      gl.uniform1f(u.uLado, innerWidth < 760 ? estado.lado * 0.2 : estado.lado); // no celular o clarão fica no centro
      gl.uniform1f(u.uFumaca, estado.fumaca);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
