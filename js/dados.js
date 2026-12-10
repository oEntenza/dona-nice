/* =========================================================================
   DONA NICE — dados editáveis
   O que muda com frequência (pratos em destaque e modelos 3D) mora aqui.
   ========================================================================= */

/* -------------------------------------------------------------------------
   MODELOS 3D
   Os .glb ficam em assets/models/. Eles saem do otimizador
   (ferramentas/otimizar.html), que reduz os originais do Tripo — 150 MB e
   5 milhões de triângulos cada — para um ou dois MB.

   Espaço "normalizado": depois de carregado, cada modelo é centralizado e
   redimensionado para que a maior dimensão valha 1. Pivôs e âncoras usam
   esse espaço. Abra o site com ?debug para ver os eixos e as âncoras.
   ------------------------------------------------------------------------- */
export const MODELOS = {
  defumadora: {
    arquivo: 'assets/models/defumadora.glb',
    rotacao: [0, 0, 0], // graus; o comprimento fica no eixo X e as tampas abrem para a frente (+Z)
    duplaFace: true,
    // aço pintado em vez do fosco que vem do Tripo; reflexo = quanto do ambiente ela reflete
    // (menos reflexo = vermelho mais fechado, menos lavado)
    material: { metalness: 0.4, roughness: 0.52, reflexo: 0.7 },
    // Sombreamento próprio (o modelo vem com a cor chapada): escurece o que fica perto do chão
    // e o que olha para baixo, como se a luz viesse de cima. Ver sombrear() em js/palco.js.
    //   altura = até onde, acima do chão, o escurecimento alcança · fundo = luz que sobra rente
    //   ao chão · baixo = luz que sobra numa face virada para baixo (1 = sem efeito)
    sombra: { altura: 0.42, fundo: 0.52, baixo: 0.7 },
    // Só abre a porta da frente da câmara da direita, que é onde fica a costela.
    // A peça do Tripo (part_8) é a metade de cima inteira do tambor, com uma porta na frente
    // e outra atrás; "corte" separa dela só a porta da frente: o que fica entre a emenda da
    // frente (0°) e a dobradiça ("ate", em graus), medido em volta do eixo do tambor
    // (eixo = [y, z]). O pivô é a própria dobradiça, no alto. part_44 é o puxador.
    tampas: [
      { pecas: ['tripo_part_8', 'tripo_part_44'], corte: { eixo: [-0.004, 0.003], ate: 81.5 }, pivo: [0.0, 0.1375, 0.024], angulo: 104, atraso: 0 },
    ],
    ancoras: {
      grelha: [0.0, -0.035, 0.01], // onde a costela descansa (câmara da direita)
      // A costela não vai da grelha direto para fora: faz uma curva grelha → passagem → saída,
      // presa à defumadora, e só no fim se solta (na volta, o caminho inverso). As medidas dela
      // nesse trecho, no espaço da defumadora: 0,17 de ponta a ponta dos ossos (frente–trás),
      // 0,15 de largura e 0,065 de altura. A borda da frente do tambor fica em y 0,009, z 0,146;
      // a dobradiça da porta em y 0,1375, z 0,024.
      passagem: [0.0, 0.125, 0.0], // "puxa" a curva para cima: os ossos sobem acima da borda antes de avançar
      saida: [0.0, 0.075, 0.26], // do lado de fora, com a ponta de trás dos ossos já longe da parede
      chamine: [0.245, 0.36, 0.0], // de onde sai a fumaça
    },
    // Brasa, grelha e luz de fogo colocadas dentro do tambor
    miolo: { ativo: true, centro: [-0.14, -0.03, 0.0], comprimento: 0.6, raio: 0.165 },
    // Fumaça parada dentro da câmara da direita (só aparece pela porta aberta):
    // centro e tamanho [comprimento, altura, profundidade] do volume que ela ocupa.
    nevoa: { centro: [-0.008, 0.045, 0.0], tamanho: [0.22, 0.13, 0.2], veus: 9 },
  },

  /* Pratos. A costela é uma peça à parte, que viaja pela página (js/coreografia.js → CARNE).
     Os outros ficam na vitrine, todos no mesmo lugar (o anel), e só um aparece por vez.
     escala = tamanho relativo · inclinacao = quanto tomba para a câmera (radianos) ·
     frente = ângulo, em graus, em que o prato fica de frente na vitrine (padrão 0). */
  costela:  { arquivo: 'assets/models/costela.glb',  rotacao: [0, 0, 0], escala: 1, inclinacao: 0 },
  picanha:  { arquivo: 'assets/models/picanha.glb',  rotacao: [0, 0, 0], escala: 0.95, inclinacao: 0.25 },
  burger:   { arquivo: 'assets/models/burger.glb',   rotacao: [0, 0, 0], escala: 0.82, inclinacao: -0.1 },
  dadinhos: { arquivo: 'assets/models/dadinhos.glb', rotacao: [0, 0, 0], escala: 0.92, inclinacao: 0.25 },
  churros:  { arquivo: 'assets/models/churros.glb',  rotacao: [0, 0, 0], escala: 0.88, inclinacao: 0 },

  /* Peças de cena */
  carvao1: { arquivo: 'assets/models/carvao1.glb', rotacao: [0, 0, 0], escala: 1, brasa: true }, // brasa: a textura vira luz
  carvao2: { arquivo: 'assets/models/carvao2.glb', rotacao: [0, 0, 0], escala: 1, brasa: true },
  faca:    { arquivo: 'assets/models/faca.glb',    rotacao: [0, 0, 0], escala: 1 }, // usada como veio: em diagonal, ponta para baixo e para a esquerda
};

/* -------------------------------------------------------------------------
   ESTRELAS DA CASA — os pratos da vitrine que rola (fonte: cardápio à la carte).
   "modelo" é o 3D que aparece; "brasa" acende o braseiro debaixo dele.
   ------------------------------------------------------------------------- */
export const ESTRELAS = [
  {
    modelo: 'costela',
    brasa: true,
    nome: ['Beef', 'Ribs'],
    selo: 'Defumada no estilo texano',
    desc: 'Costela bovina que passa horas na fumaça de lenha frutífera até soltar do osso. Vem com maionese de batata.',
    preco: 249,
    serve: 'serve até 2',
  },
  {
    modelo: 'picanha',
    brasa: true,
    nome: ['Picanha', 'Reserva'],
    selo: 'Uruguaia · 200 dias de confinamento',
    desc: 'Angus de alto marmoreio, na parrilla. Com Arroz Dona Nice, farofa e vinagrete à vontade.',
    preco: 499,
    serve: 'serve até 4',
  },
  {
    modelo: 'burger',
    nome: ['Burger', 'Defumado'],
    selo: '200g de Angus na lenha de café',
    desc: 'Blend da casa defumado, cheddar e barbecue com Jack Daniel’s no pão brioche.',
    preco: 49,
    serve: 'individual',
  },
  {
    modelo: 'dadinhos',
    nome: ['Dadinhos', 'de Cupim'],
    selo: '10 horas na lenha frutífera',
    desc: 'Cupim defumado cortado em cubos, pra beliscar antes do prato principal. Acompanha cesta de pães.',
    preco: 89,
    serve: 'pra dividir',
  },
  {
    modelo: 'churros',
    nome: ['Churros', 'da Nice'],
    selo: 'Feitos na casa',
    desc: 'Sticks de churros mergulhados no doce de leite. Guarde espaço.',
    preco: 39,
    serve: 'sobremesa',
  },
];

/* Faixa de texto que corre entre as seções. */
export const FAIXA = ['Brisket', 'Beef Ribs', 'Pulled Pork', 'Cupim Defumado', 'Pastrami', 'Picanha Reserva', 'Ancho', 'Chorizo', 'Costela 12h'];
