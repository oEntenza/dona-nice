/* =========================================================================
   DONA NICE — interações da página
   ========================================================================= */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ESTRELAS, FAIXA } from './dados.js';
import { montarFundo } from './fundo.js';

gsap.registerPlugin(ScrollTrigger);

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const raiz = document.documentElement;
const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
const debug = new URLSearchParams(location.search).has('debug');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

let lenis = null;
let palco = null;
let cenaParada = false; // true enquanto o vídeo está aberto por cima da página

/* ---------- nada cortado ----------
   Duas garantias, em qualquer tamanho de janela:
   · títulos de uma linha só — se a linha ficar mais larga que a coluna, a letra diminui
     (variável --ajuste, usada no font-size) em vez de ser cortada;
   · telas presas (hero, vitrine, final) — se o conteúdo ficar mais alto que a janela, o bloco
     inteiro encolhe (variável --zoom) em vez de sair pela borda. */
const temZoom = !!window.CSS?.supports?.('zoom', '0.9');
const linha = (texto, vermelha = false) => {
  const fora = document.createElement('span');
  fora.className = 'linha';
  const dentro = document.createElement('span');
  if (vermelha) {
    const em = document.createElement('em');
    em.textContent = texto;
    dentro.append(em);
  } else dentro.textContent = texto;
  fora.append(dentro);
  return fora;
};
/* quanto a letra tem de encolher para a linha mais comprida de "linhas" caber em "largura" */
function fatorDeAjuste(linhas, largura) {
  let maior = 0;
  for (const s of linhas) maior = Math.max(maior, s.scrollWidth);
  return largura > 0 && maior > largura + 0.5 ? Math.max(0.3, Math.floor((largura / maior) * 1000) / 1000 - 0.004) : 1;
}
function ajustarTitulo(el) {
  el.style.setProperty('--ajuste', 1);
  el.style.setProperty('--ajuste', fatorDeAjuste($$('.linha > span', el), el.clientWidth));
}
function encaixar(tela, miolo) {
  if (!tela || !miolo) return;
  miolo.style.removeProperty('--zoom');
  if (!temZoom) return;
  const cs = getComputedStyle(tela);
  const livre = tela.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  // Encolher muda a quebra das linhas (o bloco fica proporcionalmente mais largo), então a altura
  // não cai na mesma proporção: aproxima em algumas voltas até caber sem sobrar espaço à toa.
  const aplicar = (z) => (z >= 1 ? miolo.style.removeProperty('--zoom') : miolo.style.setProperty('--zoom', z.toFixed(3)));
  let z = 1;
  for (let i = 0; i < 6; i++) {
    const alto = miolo.getBoundingClientRect().height; // já com o zoom da volta anterior
    if (alto <= livre + 0.5 && (z >= 1 || alto >= livre - 6)) break;
    z = Math.min(1, Math.max(0.45, z * (livre / alto) - 0.002));
    aplicar(z);
  }
  const alto = miolo.getBoundingClientRect().height;
  if (alto > livre + 0.5) aplicar(Math.max(0.45, z * (livre / alto) - 0.004)); // garantia: termina sempre cabendo
}

/* ---------- faixa de texto ---------- */
function montarFaixa() {
  [['faixa-a', 0], ['faixa-b', 4]].forEach(([id, desloc], linha) => {
    const el = $('#' + id);
    if (!el) return;
    for (let volta = 0; volta < 2; volta++) {
      FAIXA.forEach((_, i) => {
        const s = document.createElement('span');
        s.textContent = FAIXA[(i + desloc) % FAIXA.length];
        if ((i + linha) % 3 === 0) s.className = 'cheio';
        el.append(s, document.createElement('i'));
      });
    }
  });
}

/* ---------- estrelas da casa: a rolagem troca o prato ---------- */
function montarEstrelas() {
  const secao = $('#estrelas');
  if (!secao) return null;
  const el = {
    bloco: $('#estrela'),
    nome: $('#estrela-nome'),
    selo: $('#estrela-selo'),
    desc: $('#estrela-desc'),
    preco: $('#estrela-preco'),
    serve: $('#estrela-serve'),
    num: $('#estrela-num'),
    fantasma: $('#estrela-fantasma'),
    fundo: $('#estrelas-fundo'),
    passos: $('#estrela-passos'),
  };
  const fixo = $('.estrelas__fixo', secao);
  const anel = $('#anel', secao);

  /* A palavra gigante do fundo mora numa camada fixa atrás do 3D (os modelos passam na frente
     dela). Os ajustes vão na camada, não na palavra: a palavra é animada pelo GSAP, que limpa
     os estilos dela. */
  // encolhe a palavra até caber na largura da tela, com uma folga
  const ajustarFantasma = () => {
    if (!el.fundo) return;
    el.fundo.style.setProperty('--ajuste', 1);
    const largura = el.fantasma.offsetWidth;
    const alvo = el.fundo.clientWidth * 0.94;
    if (largura > alvo) el.fundo.style.setProperty('--ajuste', (alvo / largura).toFixed(3));
  };
  // a camada sobe e desce junto com a tela presa da seção, e some quando a seção sai da tela
  let yFundo;
  const seguir = () => {
    if (!el.fundo || !fixo) return;
    const r = fixo.getBoundingClientRect();
    const y = r.bottom <= 0 || r.top >= innerHeight ? null : Math.round(r.top);
    if (y === yFundo) return;
    yFundo = y;
    el.fundo.style.visibility = y === null ? 'hidden' : 'visible';
    if (y !== null) el.fundo.style.transform = `translate3d(0, ${y}px, 0)`;
  };
  addEventListener('scroll', seguir, { passive: true });
  const n = ESTRELAS.length;
  $('#estrela-total').textContent = String(n).padStart(2, '0');
  secao.style.setProperty('--passos', n);

  const marcas = ESTRELAS.map((e, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', `Ver ${e.nome.join(' ')}`);
    b.addEventListener('click', () => irAoPasso(i));
    li.append(b);
    el.passos.append(li);
    return li;
  });

  const preencher = (e, i) => {
    el.nome.replaceChildren(...e.nome.map((parte, k) => linha(parte, k === e.nome.length - 1)));
    el.selo.textContent = e.selo;
    el.desc.textContent = e.desc;
    el.preco.textContent = 'R$ ' + e.preco.toLocaleString('pt-BR');
    el.serve.textContent = e.serve;
    el.num.textContent = String(i + 1).padStart(2, '0');
    el.fantasma.textContent = e.nome[e.nome.length - 1]; // a palavra de fundo é a última linha do nome
    ajustarFantasma();
    marcas.forEach((m, k) => m.classList.toggle('ativo', k === i));
  };

  let atual = -1;
  let linhaTempo = null;
  const detalhes = [el.selo, el.desc, $('.estrela__preco', el.bloco)];
  const trocar = (i, direcao = 1) => {
    if (i === atual) return;
    const primeira = atual < 0;
    atual = i;
    const e = ESTRELAS[i];
    palco?.mostrar(e.modelo, e.brasa, direcao);
    linhaTempo?.kill();
    if (primeira || reduzir) {
      preencher(e, i);
      gsap.set([el.bloco, el.fantasma, ...detalhes], { clearProps: 'all' });
      return;
    }
    // sai o texto antigo, entra o novo, no sentido da rolagem. Tudo com início e fim
    // explícitos: se a rolagem passar rápido por vários pratos, a troca interrompida no
    // meio nunca deixa o texto preso meio apagado.
    linhaTempo = gsap
      .timeline()
      .to(el.bloco, { autoAlpha: 0, y: -26 * direcao, duration: 0.2, ease: 'power2.in' })
      .to(el.fantasma, { autoAlpha: 0, xPercent: -8 * direcao, duration: 0.2, ease: 'power2.in' }, 0)
      .add(() => {
        preencher(e, i);
        gsap.set(el.bloco, { autoAlpha: 1, y: 0 });
        // as linhas do nome só existem agora, por isso a entrada é montada aqui
        linhaTempo = gsap
          .timeline()
          .fromTo($$('.linha > span', el.nome), { yPercent: 118 * direcao }, { yPercent: 0, duration: 0.7, stagger: 0.07, ease: 'expo.out' })
          .fromTo(detalhes, { y: 22 * direcao, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.55, stagger: 0.06, ease: 'power3.out' }, 0.08)
          .fromTo(el.fantasma, { autoAlpha: 0, xPercent: 10 * direcao }, { autoAlpha: 1, xPercent: 0, duration: 0.9, ease: 'expo.out' }, 0.08);
      });
  };

  const faixaDeRolagem = () => {
    const topo = secao.getBoundingClientRect().top + window.scrollY;
    return [topo, Math.max(1, secao.offsetHeight - innerHeight)];
  };
  const irAoPasso = (i) => {
    const [topo, curso] = faixaDeRolagem();
    const y = topo + ((i + 0.5) / n) * curso;
    if (lenis) lenis.scrollTo(y, { duration: 1.1 });
    else scrollTo({ top: y, behavior: reduzir ? 'auto' : 'smooth' });
  };

  /* O nome do prato tem o mesmo tamanho para todos: o maior em que a linha mais comprida de
     qualquer um deles cabe na coluna. E a descrição reserva a altura da mais longa. Assim nada
     é cortado e o bloco não muda de tamanho de um prato para o outro. */
  const medir = () => {
    el.nome.style.setProperty('--ajuste', 1);
    const largura = el.nome.clientWidth;
    const regua = el.nome.cloneNode(false);
    regua.removeAttribute('id');
    regua.style.cssText = `position:absolute;visibility:hidden;pointer-events:none;margin:0;width:${largura}px;--ajuste:1`;
    regua.append(...ESTRELAS.flatMap((e) => e.nome.map((parte) => linha(parte))));
    el.bloco.append(regua);
    const k = fatorDeAjuste($$('.linha > span', regua), largura);
    regua.remove();
    el.nome.style.setProperty('--ajuste', k);

    el.desc.style.minHeight = '0';
    const reguaDesc = el.desc.cloneNode(false);
    reguaDesc.removeAttribute('id');
    reguaDesc.style.cssText = `position:absolute;visibility:hidden;pointer-events:none;min-height:0;width:${el.desc.clientWidth}px`;
    el.bloco.append(reguaDesc);
    let alta = 0;
    for (const e of ESTRELAS) {
      reguaDesc.textContent = e.desc;
      alta = Math.max(alta, reguaDesc.offsetHeight);
    }
    reguaDesc.remove();
    el.desc.style.minHeight = `${alta}px`;
    ajustarFantasma();
  };

  trocar(0);
  return {
    medir,
    seguir,
    // depois que a vitrine se acomoda na tela: a palavra de fundo fica na altura do anel
    assentar() {
      if (!el.fundo || !fixo || !anel) return;
      const a = anel.getBoundingClientRect();
      el.fundo.style.setProperty('--anel-y', `${(a.top + a.height / 2 - fixo.getBoundingClientRect().top).toFixed(1)}px`);
      yFundo = undefined;
      seguir();
    },
    ligar() {
      let ultimo = 0;
      ScrollTrigger.create({
        trigger: secao,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (s) => {
          const i = Math.min(n - 1, Math.floor(s.progress * n));
          trocar(i, s.progress >= ultimo ? 1 : -1);
          ultimo = s.progress;
          secao.style.setProperty('--avanco', s.progress.toFixed(4));
        },
      });
    },
    reenviar() {
      const e = ESTRELAS[Math.max(0, atual)];
      palco?.mostrar(e.modelo, e.brasa);
    },
  };
}

/* ---------- navegação ---------- */
function irPara(alvo) {
  if (!alvo) return;
  const topo = alvo.id === 'topo';
  if (lenis) lenis.scrollTo(topo ? 0 : alvo, { duration: 1.7 });
  else if (topo) scrollTo({ top: 0, behavior: reduzir ? 'auto' : 'smooth' });
  else alvo.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth' });
}

function montarNav() {
  const botao = $('#abrir-menu');
  const menu = $('#menu-movel');
  const fechar = () => {
    if (!document.body.classList.contains('menu-aberto')) return;
    document.body.classList.remove('menu-aberto');
    botao.setAttribute('aria-expanded', 'false');
    botao.setAttribute('aria-label', 'Abrir menu');
    menu.setAttribute('aria-hidden', 'true');
    lenis?.start();
  };
  botao.addEventListener('click', () => {
    if (document.body.classList.contains('menu-aberto')) return fechar();
    document.body.classList.add('menu-aberto');
    botao.setAttribute('aria-expanded', 'true');
    botao.setAttribute('aria-label', 'Fechar menu');
    menu.setAttribute('aria-hidden', 'false');
    lenis?.stop();
  });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    if (a.closest('#menu-movel')) fechar();
    const href = a.getAttribute('href') || '';
    if (!href.startsWith('#')) return;
    const alvo = $(href);
    if (!alvo) return;
    e.preventDefault();
    fechar();
    irPara(alvo);
  });
  addEventListener('keydown', (e) => e.key === 'Escape' && fechar());
}

/* ---------- cursor de brasa, faíscas e botões que puxam o ponteiro ---------- */
function montarPonteiro() {
  if (!mouse) return;
  const c = $('#cursor');
  const x = gsap.quickTo(c, 'x', { duration: 0.35, ease: 'power3' });
  const y = gsap.quickTo(c, 'y', { duration: 0.35, ease: 'power3' });
  let ax = 0;
  let ay = 0;
  addEventListener(
    'pointermove',
    (e) => {
      c.classList.add('cursor--ativo');
      x(e.clientX);
      y(e.clientY);
      c.classList.toggle('cursor--elo', !!e.target.closest?.('a, button'));
      // rastro de faíscas: uma a cada trecho percorrido
      if (palco && !reduzir && Math.hypot(e.clientX - ax, e.clientY - ay) > 26) {
        ax = e.clientX;
        ay = e.clientY;
        palco.faiscar((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
      }
    },
    { passive: true }
  );
  raiz.addEventListener('pointerleave', () => c.classList.remove('cursor--ativo'));

  if (reduzir) return;
  for (const b of $$('[data-ima]')) {
    const bx = gsap.quickTo(b, 'x', { duration: 0.5, ease: 'power3' });
    const by = gsap.quickTo(b, 'y', { duration: 0.5, ease: 'power3' });
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect();
      bx((e.clientX - r.left - r.width / 2) * 0.22);
      by((e.clientY - r.top - r.height / 2) * 0.3);
    });
    b.addEventListener('pointerleave', () => {
      bx(0);
      by(0);
    });
  }
}

/* ---------- animações de rolagem ---------- */
function animacoes(estrelas) {
  const com3d = !raiz.classList.contains('sem-3d');

  // hero: os textos entram e saem no compasso da defumadora (mesmo eixo 0→1 da coreografia)
  if (com3d) {
    gsap
      .timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '[data-hero]', start: 'top top', end: 'bottom bottom', scrub: true } })
      .to('[data-role]', { autoAlpha: 0, duration: 0.04 }, 0.01)
      .to('[data-hero-intro]', { autoAlpha: 0, yPercent: -8, duration: 0.13 }, 0.05)
      // o "12h" entra por trás da costela, quando ela está enorme na frente da tela (u ≈ 0,86);
      // é ela que, ao sair para a esquerda, revela o número
      .fromTo('[data-batida="b"]', { autoAlpha: 0, x: 70 }, { autoAlpha: 1, x: 0, duration: 0.1 }, 0.8)
      .set({}, {}, 1);
  }

  estrelas?.ligar();

  if (!reduzir) {
    $$('[data-linhas]').forEach((el) => {
      gsap.from($$('.linha > span', el), { yPercent: 118, duration: 1.15, stagger: 0.09, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 87%', once: true } });
    });
    $$('[data-revelar]').forEach((el) => {
      gsap.from(el, { y: 40, autoAlpha: 0, duration: 1.05, delay: +el.dataset.atraso || 0, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 91%', once: true } });
    });
    $$('[data-foto]').forEach((f, i) => {
      gsap.fromTo(
        $('.foto__mascara', f),
        { clipPath: 'inset(100% 0% 0% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, delay: i * 0.12, ease: 'expo.out', scrollTrigger: { trigger: f.parentNode, start: 'top 82%', once: true } }
      );
      gsap.fromTo($('img', f), { yPercent: -13.5 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: f, start: 'top bottom', end: 'bottom top', scrub: true } });
      // cada foto anda numa velocidade: dá profundidade à colagem
      gsap.fromTo(f, { y: 40 + i * 46 }, { y: -(30 + i * 40), ease: 'none', scrollTrigger: { trigger: f.parentNode, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
  }

  // barra de navegação e chamado fixo
  const nav = $('#nav');
  const fixa = $('#acao-fixa');
  const contato = $('#contato');
  const estado = (s) => {
    const y = window.scrollY;
    nav.classList.toggle('nav--solida', y > 60);
    nav.classList.toggle('nav--oculta', s.direction === 1 && y > innerHeight * 0.9 && !document.body.classList.contains('menu-aberto'));
    const noContato = contato.getBoundingClientRect().top < innerHeight * 0.7;
    fixa.classList.toggle('acao-fixa--visivel', y > innerHeight * 0.5 && !noContato);
  };
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: estado, onRefresh: estado });
}

/* ---------- abertura ---------- */
function criarAbertura() {
  const num = $('#abertura-num');
  const barra = $('#abertura-barra');
  const estado = { v: 0 };
  let tween = null;
  return {
    ir(alvo, duracao = 0.8) {
      tween?.kill();
      tween = gsap.to(estado, {
        v: alvo,
        duration: duracao,
        ease: 'power2.out',
        onUpdate: () => {
          num.textContent = Math.round(estado.v);
          barra.style.transform = `scaleX(${estado.v / 100})`;
        },
      });
      return tween;
    },
  };
}

/* A abertura queima de baixo para cima e revela o site. A frente do fogo é uma linha irregular
   (ruído em algumas escalas, que tremula com o tempo) subindo pela tela. Acima dela continua a
   abertura (o miolo, recortado por clip-path com a mesma linha); sobre ela, o canvas desenha o
   chamuscado, a borda em brasa e as fagulhas que sobem. Devolve a timeline da queima. */
function queimarAbertura(duracao = 1.7) {
  const caixa = $('#abertura');
  const miolo = $('.abertura__miolo', caixa);
  const tela = $('#abertura-queima');
  const ctx = tela?.getContext('2d');
  if (!caixa || !miolo || !ctx) return gsap.to(caixa, { autoAlpha: 0, duration: 0.6 });

  const W = innerWidth;
  const H = innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.25); // brilho é macio: não precisa de resolução cheia
  tela.width = Math.round(W * dpr);
  tela.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const A = Math.max(46, H * 0.085); // altura das línguas de fogo
  const passo = W < 700 ? 6 : 9;
  const n = Math.ceil(W / passo) + 1;
  const xs = Float32Array.from({ length: n }, (_, i) => Math.min(W, i * passo));
  const ys = new Float32Array(n);
  // ruído 1D: valores sorteados uma vez, interpolados suavemente e somados em oitavas
  const tab = Float32Array.from({ length: 256 }, () => Math.random() * 2 - 1);
  const ruido = (x) => {
    const i = Math.floor(x);
    const f = x - i;
    const s = f * f * (3 - 2 * f);
    return tab[i & 255] * (1 - s) + tab[(i + 1) & 255] * s;
  };
  const fbm = (x) => ruido(x) * 0.55 + ruido(x * 2.3 + 17) * 0.28 + ruido(x * 5.1 + 41) * 0.12 + ruido(x * 11 + 73) * 0.05;
  const frente = (p, t) => {
    const base = H + A * 1.25 - p * (H + A * 2.5); // começa abaixo da tela e termina acima dela
    for (let i = 0; i < n; i++) {
      const u = xs[i] / W;
      ys[i] = base + fbm(u * 4.6 + t * 0.22) * A + ruido(u * 26 + t * 2.4) * A * 0.16 + ruido(u * 70 + 9) * A * 0.07;
    }
  };
  const linha = () => {
    ctx.beginPath();
    ctx.moveTo(xs[0], ys[0]);
    for (let i = 1; i < n; i++) ctx.lineTo(xs[i], ys[i]);
  };
  // trecho da linha, para o núcleo em brasa variar de intensidade ao longo da borda
  const trecho = (a, b) => {
    ctx.beginPath();
    ctx.moveTo(xs[a], ys[a]);
    for (let i = a + 1; i <= b; i++) ctx.lineTo(xs[i], ys[i]);
  };
  const TRECHO = 5;
  const fagulhas = [];
  const estado = { p: 0 };
  const t0 = performance.now();
  let ultimo = t0;

  const desenhar = () => {
    const agora = performance.now();
    const t = (agora - t0) / 1000;
    const dt = Math.min(0.05, (agora - ultimo) / 1000);
    ultimo = agora;
    frente(estado.p, t);

    // o que ainda não queimou: tudo acima da frente
    let poli = `polygon(0px -1px, ${W}px -1px`;
    for (let i = n - 1; i >= 0; i--) poli += `, ${xs[i].toFixed(1)}px ${ys[i].toFixed(1)}px`;
    miolo.style.clipPath = `${poli})`;

    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);
    const visivel = ys.some((y) => y > -40 && y < H + 70);
    if (visivel) {
      // chamuscado: marrom queimado logo acima da frente, só sobre a parte que ainda não queimou
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.lineTo(W, -2);
      for (let i = n - 1; i >= 0; i--) ctx.lineTo(xs[i], ys[i]);
      ctx.closePath();
      ctx.clip();
      linha();
      ctx.lineWidth = 74;
      ctx.strokeStyle = 'rgba(26, 9, 4, 0.75)';
      ctx.stroke();
      ctx.lineWidth = 34;
      ctx.strokeStyle = 'rgba(70, 20, 7, 0.75)';
      ctx.stroke();
      ctx.lineWidth = 12;
      ctx.strokeStyle = 'rgba(165, 48, 12, 0.7)';
      ctx.stroke();
      ctx.restore();

      // borda em brasa: halo desfocado, depois o núcleo, mais forte em uns trechos que em outros
      ctx.globalCompositeOperation = 'lighter';
      const tremor = 0.88 + 0.12 * Math.sin(t * 23) * Math.sin(t * 7.3);
      linha();
      ctx.lineWidth = 46;
      ctx.strokeStyle = 'rgba(255, 70, 12, 0.07)';
      ctx.stroke();
      ctx.shadowColor = 'rgba(255, 96, 18, 0.95)';
      ctx.shadowBlur = 26 * tremor;
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(255, 120, 30, 0.75)';
      ctx.stroke();
      ctx.shadowBlur = 0;
      for (let a = 0; a < n - 1; a += TRECHO) {
        const forca = Math.max(0, Math.min(1, 0.55 + ruido(a * 0.37 + t * 3.1) * 0.8));
        trecho(a, Math.min(n - 1, a + TRECHO));
        ctx.lineWidth = 3.2 * tremor;
        ctx.strokeStyle = `rgba(255, ${Math.round(170 + 60 * forca)}, ${Math.round(70 + 90 * forca)}, ${(0.35 + 0.6 * forca).toFixed(2)})`;
        ctx.stroke();
        if (forca > 0.45) {
          ctx.lineWidth = 1.3;
          ctx.strokeStyle = `rgba(255, 248, 220, ${(forca - 0.45).toFixed(2)})`;
          ctx.stroke();
        }
      }
      // novas fagulhas nascem na linha
      const novas = Math.min(8, Math.round((W / 160) * (0.6 + Math.random())));
      for (let k = 0; k < novas && fagulhas.length < 260; k++) {
        const i = Math.floor(Math.random() * n);
        fagulhas.push({ x: xs[i], y: ys[i], vx: (Math.random() - 0.5) * 50, vy: -(70 + Math.random() * 220), vida: 0, dura: 0.5 + Math.random() * 1, r: 0.8 + Math.random() * 1.9 });
      }
    }

    // fagulhas: sobem, balançam, esfriam de amarelo para vermelho e somem
    ctx.globalCompositeOperation = 'lighter';
    for (let k = fagulhas.length - 1; k >= 0; k--) {
      const f = fagulhas[k];
      f.vida += dt;
      if (f.vida >= f.dura) {
        fagulhas.splice(k, 1);
        continue;
      }
      f.vx += Math.sin(t * 6 + k) * 40 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      const q = 1 - f.vida / f.dura;
      ctx.fillStyle = `rgba(255, ${Math.round(90 + 140 * q)}, ${Math.round(30 + 60 * q)}, ${(0.95 * q).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r * (0.6 + 0.4 * q), 0, Math.PI * 2);
      ctx.fill();
    }
  };

  return gsap
    .timeline({
      onComplete: () => {
        caixa.style.visibility = 'hidden';
        ctx.clearRect(0, 0, W, H);
      },
    })
    .to(estado, { p: 1, duration: duracao, ease: 'power1.inOut', onUpdate: desenhar })
    .to({}, { duration: 0.7, onUpdate: desenhar }); // as últimas fagulhas terminam de subir
}

function entrar() {
  raiz.classList.remove('travado');
  lenis?.start();
  const fim = () => {
    raiz.classList.add('pronto');
    // a partir daqui o palco vigia a fluidez (antes disso o carregamento distorceria a medida)
    setTimeout(() => palco && (palco.vigiando = true), 1500);
    ScrollTrigger.refresh();
    if (location.hash) irPara($(location.hash));
  };
  if (reduzir) {
    if (palco) palco.entrada = 1;
    return fim();
  }
  const tl = gsap.timeline({ onComplete: fim });
  // o hero entra enquanto o fogo sobe: o título aparece quando a queima passa do meio da tela
  tl.add(queimarAbertura(), 0)
    .from('.titulo-hero .linha > span', { yPercent: 118, duration: 1.25, stagger: 0.1, ease: 'expo.out' }, 0.8)
    .from('[data-entra]', { y: 26, autoAlpha: 0, duration: 0.95, stagger: 0.09, ease: 'power3.out' }, 1.0)
    .from('#nav', { autoAlpha: 0, duration: 0.9, ease: 'power2.out' }, 1.2);
  if (palco) tl.to(palco, { entrada: 1, duration: 2, ease: 'power3.out' }, 0.3);
}

/* ---------- final: contato + rodapé numa tela só, quando cabe ----------
   Liga .fim--preso (a tela final fica presa enquanto a costela volta para a defumadora) só se o
   conteúdo do contato mais o rodapé couberem na altura da janela. Assim o título nunca fica
   cortado; em tela baixa ou no celular a página segue em fluxo normal. Devolve a função que
   confere de novo (para depois que as fontes carregam). */
function montarFim() {
  const fim = $('#fim');
  if (!fim) return () => false;
  const contato = $('#contato');
  const miolo = $('.container', contato);
  const rodape = $('.rodape', fim);
  const titulo = $('.gigante', contato);
  const conferir = () => {
    const antes = fim.classList.contains('fim--preso');
    let preso = false;
    fim.style.removeProperty('--fim-zoom');
    if (innerWidth > 760 && innerHeight >= 460) {
      fim.classList.add('fim--preso'); // mede já com os tamanhos da tela presa
      if (titulo) ajustarTitulo(titulo);
      const cs = getComputedStyle(contato);
      const livre = innerHeight - rodape.offsetHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      // se faltar pouca altura, o bloco do contato encolhe um pouco (até 30%) para caber
      const k = Math.min(1, (livre - 2) / miolo.offsetHeight);
      preso = k >= (temZoom ? 0.7 : 1);
      if (preso && k < 1) fim.style.setProperty('--fim-zoom', (Math.floor(k * 1000) / 1000).toFixed(3));
    }
    fim.classList.toggle('fim--preso', preso);
    if (!preso && titulo) ajustarTitulo(titulo); // em fluxo normal o tamanho do título é outro
    return preso !== antes;
  };
  return conferir;
}

/* Passa tudo em revista: títulos, vitrine, telas presas e o final. Roda no início, quando as
   fontes chegam e a cada mudança de tamanho da janela. */
function montarAjustes(estrelas, conferirFim) {
  const tituloHero = $('.titulo-hero');
  const tudo = () => {
    if (tituloHero) ajustarTitulo(tituloHero);
    encaixar($('.hero__fixo'), $('[data-hero-intro]'));
    const grade = $('.estrelas__grade');
    grade?.style.removeProperty('--zoom'); // a vitrine é medida sem o encolhimento anterior
    estrelas?.medir();
    encaixar($('.estrelas__fixo'), grade);
    estrelas?.assentar();
    return conferirFim();
  };
  tudo();
  let temporizador;
  addEventListener('resize', () => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => tudo() && ScrollTrigger.refresh(), 150);
  });
  return tudo;
}

/* ---------- vídeo da casa ----------
   O botão de play fica sobre a foto principal de "A casa". O vídeo abre por cima da página, com
   som, e só é baixado no primeiro clique (não pesa no carregamento do site). */
function montarVideo() {
  const janela = $('#video-casa');
  const botao = $('#abrir-video');
  if (!janela || !botao) return;
  if (typeof janela.showModal !== 'function') return botao.remove(); // navegador sem <dialog>: fica só a foto
  const filme = $('video', janela);
  botao.addEventListener('click', () => {
    if (!filme.getAttribute('src')) {
      filme.poster = filme.dataset.capa;
      filme.src = filme.dataset.src;
    }
    janela.showModal();
    lenis?.stop();
    cenaParada = true; // com o vídeo aberto ninguém vê o 3D nem o fundo: param de ser desenhados
    if (palco) palco.pausado = true;
    filme.currentTime = 0;
    filme.muted = false;
    filme.play().catch(() => {}); // se o navegador barrar o som automático, os controles estão ali
  });
  $('.cinema__fechar', janela).addEventListener('click', () => janela.close());
  janela.addEventListener('click', (e) => e.target === janela && janela.close()); // clique fora do vídeo
  janela.addEventListener('close', () => {
    filme.pause();
    cenaParada = false;
    if (palco) palco.pausado = false;
    lenis?.start();
    botao.focus({ preventScroll: true });
  });
}

/* ---------- início ---------- */
async function iniciar() {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (!location.hash) scrollTo(0, 0);
  const ano = $('#ano');
  if (ano) ano.textContent = new Date().getFullYear();

  montarFaixa();
  const estrelas = montarEstrelas();
  montarNav();
  montarVideo();
  const ajustarTudo = montarAjustes(estrelas, montarFim());
  // fundo de brasa (se falhar, fica o degradê do CSS)
  try {
    const fundo = montarFundo();
    if (fundo) gsap.ticker.add((tempo) => cenaParada || fundo.quadro(tempo));
  } catch (e) {
    console.warn('[Dona Nice] fundo animado indisponível', e);
  }
  const abertura = criarAbertura();
  abertura.ir(30, 1.4);
  gsap.ticker.lagSmoothing(0);

  // rolagem suave (se a biblioteca não carregar, a página rola normalmente)
  if (!reduzir) {
    try {
      const { default: Lenis } = await import('lenis');
      lenis = new Lenis({ lerp: 0.1 });
      lenis.on('scroll', ScrollTrigger.update);
      lenis.on('scroll', () => estrelas?.seguir()); // no mesmo quadro da rolagem, sem atraso
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      lenis.stop();
    } catch (e) {
      console.warn('[Dona Nice] rolagem suave indisponível', e);
    }
  }

  // palco 3D (se o WebGL não existir, o site segue só com o conteúdo)
  try {
    const { Palco } = await import('./palco.js');
    palco = new Palco({
      fundo: $('#palco-fundo'),
      frente: $('#palco-frente'),
      longe: $('#palco-longe'),
      chao: $('#rodape'),
      hero: $('[data-hero]'),
      estacoes: $$('[data-estacao]'),
      debug,
    });
    gsap.ticker.add((tempo, delta) => palco.quadro(delta / 1000, tempo));
    estrelas?.reenviar();
    abertura.ir(70, 0.9);
    // espera só o essencial do hero (defumadora e costela); o resto chega por trás
    await Promise.race([palco.carregarModelos(), espera(12000)]);
  } catch (e) {
    console.warn('[Dona Nice] 3D indisponível, seguindo sem ele', e);
    raiz.classList.add('sem-3d');
    palco = null;
  }
  if (debug) window.__donaNice = { gsap, ScrollTrigger, lenis, palco };

  await Promise.race([document.fonts?.ready ?? Promise.resolve(), espera(2500)]);
  ajustarTudo(); // com as fontes certas as larguras e alturas mudam
  palco?.medir();
  montarPonteiro();
  animacoes(estrelas);
  await abertura.ir(100, 0.6);
  entrar();
}

iniciar().catch((e) => {
  console.error('[Dona Nice] falha ao iniciar', e);
  raiz.classList.remove('travado');
  raiz.classList.add('pronto');
});
