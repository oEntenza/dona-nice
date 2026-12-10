/* =========================================================================
   DONA NICE — coreografia 3D guiada pela rolagem

   "u" é a posição na narrativa da página:
     0 → 1   hero preso na tela (a defumadora abre e a costela sai)
     2       Estrelas da casa (a vitrine dos pratos)
     3       A casa
     4 → 5   Contato e rodapé (a costela volta pra defumadora)
   Cada seção ocupa de (n − 0,35) a (n + 0,35); as viagens acontecem no
   intervalo entre uma seção e outra.

   Posições "na tela":
     x, y  de −1 a 1 (0,0 = centro; x = 1 borda direita; y = 1 topo)
     z     profundidade: 0 é o plano do conteúdo. z > 0 passa NA FRENTE do
           texto; z < 0 fica ATRÁS dele. Ao cruzar, a peça troca de lado com uma
           dissolução curta (nunca é cortada ao meio pelo texto).
     s     tamanho aparente (1 = altura inteira da tela; no celular, a largura)
   "d" = desktop, "m" = celular em pé.
   ========================================================================= */

/* Defumadora no hero — [x, y, z, s, giroY] */
export const DEFUMADORA_HERO = [
  { u: 0.00, d: [0.47, -0.06, -3.0, 0.88, -0.42], m: [0.00, -0.44, -3.0, 0.92, -0.32] },
  { u: 0.30, d: [0.00, -0.12, -3.0, 1.04, -0.12], m: [0.00, -0.14, -3.0, 1.0, -0.12] },
  { u: 0.62, d: [0.00, -0.18, -3.4, 1.0, 0.02], m: [0.00, -0.2, -3.4, 0.98, 0.02] },
  // abre espaço: desce para o canto esquerdo e deixa a metade direita livre para o "12h"
  { u: 0.80, d: [-0.14, -0.3, -3.9, 0.9, 0.14], m: [0.00, -0.42, -4.2, 0.94, 0.1] },
  { u: 1.00, d: [-0.5, -0.5, -4.4, 0.72, 0.3], m: [0.00, -0.66, -4.6, 0.9, 0.14] },
];

/* Defumadora voltando no fim da página — [x, y, z, s, giroY]
   O "y" daqui só vale se a página não tiver rodapé: havendo, a defumadora fica estacionada
   na borda de cima dele (chega junto com o rodapé e sobe com ele). */
export const DEFUMADORA_FINAL = [
  { u: 3.45, d: [0.6, -1.8, -3.0, 0.72, -0.5], m: [0.0, -1.9, -3.0, 0.92, -0.38] },
  { u: 4.05, d: [0.6, -0.26, -3.0, 0.72, -0.38], m: [0.0, -1.9, -3.0, 0.92, -0.38] },
  { u: 4.5, d: [0.59, -0.24, -3.0, 0.72, -0.32], m: [0.0, -1.2, -3.0, 0.92, -0.34] },
  { u: 5.0, d: [0.58, -0.15, -3.0, 0.72, -0.26], m: [0.0, 0.06, -3.0, 0.92, -0.26] },
];

/* -------------------------------------------------------------------------
   A COSTELA — [x, y, z, s, inclinaX, inclinaZ]

   É uma peça só dela: sai da defumadora, dá a volta pela página inteira (passa
   na frente do conteúdo, some por um lado, volta por trás) e no fim entra de
   novo na defumadora. Não vira outro prato: os pratos da vitrine ficam parados
   no anel e ela continua a órbita.

   Duas coisas não saem daqui:
   · Saída e volta pela porta da defumadora — ela vai da grelha até a boca da
     câmara presa à defumadora (TEMPOS.carneSai / carneEntra) e só então segue
     estes pontos. Por isso os primeiros e os últimos pontos só precisam estar
     À FRENTE da defumadora, para a aproximação não cruzar o tambor.
   · O pouso na vitrine quando "Beef Ribs" é a estrela da vez — ver ANEL.

   Regra do caminho: nunca passar por cima da defumadora na tela. No fim do
   hero ela está à esquerda e sobe junto com a página; a costela sai por cima.
   ------------------------------------------------------------------------- */
export const CARNE = [
  // depois de passar pela porta, vem para a frente do plano do texto
  { u: 0.5, d: [0.0, -0.02, -2.4, 0.22, 0.2, 0.0], m: [0.0, -0.02, -2.4, 0.26, 0.2, 0.0] },
  { u: 0.6, d: [0.02, 0.12, -0.6, 0.3, 0.45, 0.12], m: [0.0, 0.14, -0.6, 0.34, 0.45, 0.12] },
  { u: 0.68, d: [0.14, 0.22, 2.2, 0.46, 0.75, 0.35], m: [0.12, 0.2, 2.2, 0.5, 0.75, 0.35] },
  // vem em direção à tela
  { u: 0.78, d: [0.24, 0.12, 4.4, 0.76, 1.0, 0.42], m: [0.2, 0.1, 4.4, 0.72, 1.0, 0.42] },
  { u: 0.86, d: [0.0, 0.0, 7.0, 1.1, 1.25, 0.15], m: [0.0, 0.02, 7.0, 0.92, 1.25, 0.15] },
  // sai da frente e revela o "12h": paira ACIMA da defumadora, sem encostar nela
  { u: 0.95, d: [-0.5, 0.46, 3.0, 0.56, 0.8, -0.25], m: [0.0, -0.15, 3.0, 0.46, 0.85, -0.2] },
  // sobe e some por cima (no celular, pela esquerda), enquanto a defumadora sobe com a página
  { u: 1.03, d: [-0.64, 0.8, 0.8, 0.46, 0.6, -0.2], m: [-0.9, 0.05, 0.8, 0.46, 0.6, -0.2] },
  { u: 1.1, d: [-0.42, 1.0, -1.4, 0.34, 0.5, -0.1], m: [-1.25, 0.45, -1.4, 0.4, 0.5, -0.1] },
  // dá a volta por trás do conteúdo, pelo alto, até a direita
  { u: 1.24, d: [0.16, 1.02, -3.6, 0.26, 0.4, 0.0], m: [-0.9, 1.3, -3.6, 0.36, 0.4, 0.0] },
  { u: 1.44, d: [0.7, 0.68, -2.4, 0.28, 0.4, 0.0], m: [0.6, 1.35, -3.6, 0.36, 0.4, 0.0] },
  // 2 · Estrelas: espera no alto, à direita (daqui ela pousa no anel quando é a estrela da vez)
  { u: 1.65, d: [0.92, 0.6, -1.8, 0.3, 0.42, 0.0], m: [1.08, 0.86, -3.0, 0.4, 0.42, 0.0] },
  { u: 1.8, d: [0.94, 0.62, -1.8, 0.3, 0.42, 0.0], m: [1.08, 0.86, -3.0, 0.4, 0.42, 0.0] },
  // enquanto os outros pratos passam pela vitrine, mais uma volta: por trás pelo alto…
  { u: 1.95, d: [0.4, 0.9, -4.0, 0.22, 0.4, 0.1], m: [0.3, 1.12, -4.2, 0.34, 0.4, 0.1] },
  { u: 2.08, d: [-0.45, 0.88, -3.6, 0.22, 0.4, 0.0], m: [-1.05, 0.86, -3.6, 0.38, 0.4, 0.0] },
  // …desce pela borda esquerda e volta pela frente, rente ao pé da tela
  { u: 2.2, d: [-1.06, 0.3, -1.8, 0.28, 0.5, -0.2], m: [-1.12, 0.05, -2.4, 0.4, 0.5, -0.2] },
  { u: 2.3, d: [-0.74, -0.9, 1.0, 0.28, 0.7, -0.2], m: [-0.95, -0.9, 0.8, 0.4, 0.7, -0.2] },
  // investida contra a tela, entre a vitrine e a casa
  { u: 2.42, d: [-0.1, -0.55, 3.6, 0.6, 0.9, 0.2], m: [-0.1, -0.5, 3.6, 0.7, 0.9, 0.2] },
  { u: 2.52, d: [0.2, -0.05, 5.0, 0.9, 1.0, 0.4], m: [0.0, 0.0, 5.2, 0.84, 1.0, 0.4] },
  // 3 · A casa: espia do canto, por trás das fotos
  { u: 2.72, d: [0.77, 0.56, -4.2, 0.3, 0.35, 0.0], m: [0.98, 0.6, -4.6, 0.44, 0.35, 0.0] },
  { u: 3.35, d: [0.79, 0.48, -4.2, 0.3, 0.35, 0.0], m: [1.0, 0.54, -4.6, 0.44, 0.35, 0.0] },
  // 4 · Final: espera no alto e desce À FRENTE da porta aberta (daqui ela entra pela boca da câmara)
  //     (no celular ela espera fora da tela, à direita, para não ficar atrás do texto e dos botões,
  //      e só entra, baixa, na hora de voltar para a defumadora)
  { u: 3.75, d: [0.5, 0.66, -2.4, 0.26, 0.45, 0.15], m: [1.4, 0.62, -3.6, 0.4, 0.5, 0.2] },
  { u: 4.1, d: [0.54, 0.48, -1.2, 0.26, 0.4, 0.05], m: [1.45, 0.3, -2.8, 0.38, 0.4, 0.05] },
  { u: 4.3, d: [0.56, 0.44, -1.0, 0.25, 0.35, 0.0], m: [1.45, 0.0, -2.0, 0.36, 0.35, 0.0] },
  { u: 4.5, d: [0.56, 0.44, -1.0, 0.25, 0.35, 0.0], m: [1.1, -0.25, -1.4, 0.34, 0.35, 0.0] },
  { u: 5.0, d: [0.56, 0.4, -1.0, 0.24, 0.3, 0.0], m: [0.3, -0.2, -1.0, 0.3, 0.3, 0.0] },
];

/* -------------------------------------------------------------------------
   ANEL — a vaga da vitrine ("Estrelas da casa").
   Os pratos em destaque ficam presos a este elemento da página: posição e
   tamanho vêm dele, e eles rolam junto com ele. São independentes da costela.
     tam    tamanho do prato em fração da largura do elemento
     fy     desloca para cima (+) em fração da altura do elemento
     z      profundidade [desktop, celular]: > 0 fica na frente do texto fantasma
     faixa  trecho da rolagem (em u) em que a costela pode pousar aqui. Ela só
            pousa quando "Beef Ribs" é a estrela da vez; quando a estrela muda,
            decola e volta para o caminho dela (CARNE). Pouso e decolagem são
            por tempo, não por rolagem.
   ------------------------------------------------------------------------- */
export const ANEL = { seletor: '#anel', tam: 0.62, fy: 0.03, z: [0.9, -1.4], faixa: [1.5, 2.42] };

/* -------------------------------------------------------------------------
   BRASEIRO — pedaços de carvão que sobem e se juntam debaixo do prato quando
   a estrela da vez pede brasa (campo "brasa" em ESTRELAS, js/dados.js).
     peca  qual modelo usar
     de    de onde vem, na tela                 [x, y, z, s]
     alvo  onde pousa, RELATIVO AO PRATO        [dx, dy, dz, s, rx, ry, rz]
           (dx, dy, dz e s em múltiplos do tamanho do prato)
   ------------------------------------------------------------------------- */
export const BRASEIRO = [
  { peca: 'carvao1', de: [0.1, -1.5, -1.0, 0.14], alvo: [-0.52, -0.6, 0.05, 0.36, 0.3, 0.4, 0.2] },
  { peca: 'carvao2', de: [0.35, -1.6, -1.0, 0.16], alvo: [-0.2, -0.69, 0.3, 0.42, 1.2, 2.0, 0.5] },
  { peca: 'carvao1', de: [0.6, -1.5, -1.0, 0.16], alvo: [0.16, -0.68, 0.26, 0.4, 0.6, 4.1, -0.3] },
  { peca: 'carvao2', de: [0.9, -1.6, -1.0, 0.14], alvo: [0.5, -0.6, 0.02, 0.34, 2.0, 1.1, 0.8] },
  { peca: 'carvao2', de: [0.5, -1.7, -1.0, 0.12], alvo: [-0.02, -0.5, -0.16, 0.3, 0.9, 3.0, 1.4] },
  { peca: 'carvao1', de: [0.75, -1.8, -1.0, 0.12], alvo: [0.32, -0.48, -0.22, 0.27, 2.6, 0.5, -0.9] },
];

/* -------------------------------------------------------------------------
   CARVÕES AO FUNDO — pedaços desfocados que flutuam atrás de tudo, a página
   inteira. Sobem devagar sozinhos e, na rolagem, andam mais devagar que o
   conteúdo (é isso que dá a sensação de profundidade).
     [x, y, tamanho, paralaxe]   x, y na tela (−1 a 1) · tamanho como em "s" ·
     paralaxe: 0 = parado na tela · 1 = anda junto com a página
   No celular entram só os cinco primeiros.
   ------------------------------------------------------------------------- */
export const FLUTUANTES = [
  [-0.84, 0.5, 0.17, 0.5],
  [0.88, -0.25, 0.2, 0.6],
  [-0.28, -0.8, 0.1, 0.34],
  [0.4, 0.86, 0.085, 0.28],
  [-0.93, -1.0, 0.12, 0.42],
  [0.14, 0.08, 0.065, 0.2],
  [0.66, -1.12, 0.14, 0.5],
  [-0.52, 1.18, 0.09, 0.3],
];

/* Momentos-chave (em u) */
export const TEMPOS = {
  tampaAbre: [0.22, 0.48], // a porta da câmara da direita abre
  carneSai: [0.5, 0.6], // a costela sobe da grelha e sai pela boca da câmara, ainda presa à defumadora
  carneSolta: [0.595, 0.71], // já do lado de fora, solta-se e segue o caminho livre (CARNE)
  carneChega: [4.3, 4.56], // no fim: vem do caminho livre até a boca da câmara
  carneEntra: [4.56, 4.7], // e entra até a grelha
  tampaFecha: [4.68, 4.96], // a porta fecha
};

/* No celular a defumadora só aparece no finzinho da página (ela sobe junto com o rodapé),
   então a volta da costela acontece mais tarde, quando já dá para ver. */
export const TEMPOS_CELULAR = {
  carneChega: [4.55, 4.76],
  carneEntra: [4.76, 4.87],
  tampaFecha: [4.86, 4.99],
};

/* Faixa de fogo no pé da tela (0 = apagado, 1 = labaredas até o meio da tela) */
export const FOGO = {
  inicio: [1.0, 1.35], // acende depois do hero
  fim: [3.6, 4.3], // baixa quando a defumadora volta
  base: 0.07, // brasa baixa o tempo todo
  entreSecoes: 0.2, // sobe nos intervalos entre uma seção e outra
  braseiro: 0.12, // sobe quando o braseiro está aceso
  rolagem: 0.5, // quanto a velocidade da rolagem atiça o fogo
};
