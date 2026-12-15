import type { Carta } from "./poker";

export type CategoriaMao =
  | "CARTA_ALTA"
  | "UM_PAR"
  | "DOIS_PARES"
  | "TRINCA"
  | "SEQUENCIA"
  | "FLUSH"
  | "FULL_HOUSE"
  | "QUADRA"
  | "STRAIGHT_FLUSH"
  | "ROYAL_FLUSH";

export type ResultadoMao = {
  categoria: CategoriaMao;
  forca: number;
  desempate: number[];
  nome: string;
};

const nomes: Record<CategoriaMao, string> = {
  CARTA_ALTA: "Carta alta",
  UM_PAR: "Um par",
  DOIS_PARES: "Dois pares",
  TRINCA: "Trinca",
  SEQUENCIA: "Sequência",
  FLUSH: "Flush",
  FULL_HOUSE: "Full House",
  QUADRA: "Quadra",
  STRAIGHT_FLUSH: "Straight Flush",
  ROYAL_FLUSH: "Royal Flush",
};

function verificarSequencia(valores: number[]): number {
  const unicos = [...new Set(valores)].sort((a, b) => b - a);

  if (
    unicos.length === 5 &&
    unicos[0] === 14 &&
    unicos[1] === 5 &&
    unicos[2] === 4 &&
    unicos[3] === 3 &&
    unicos[4] === 2
  ) return 5;

  if (unicos.length !== 5) return 0;

  for (let i = 0; i < 4; i++) {
    if (unicos[i] - 1 !== unicos[i + 1]) return 0;
  }

  return unicos[0];
}

function avaliarCinco(cartas: Carta[]): ResultadoMao {
  const valores = cartas.map(c => c.valor).sort((a, b) => b - a);
  const contagem = new Map<number, number>();

  for (const valor of valores) {
    contagem.set(valor, (contagem.get(valor) ?? 0) + 1);
  }

  const grupos = [...contagem.entries()].sort(
    (a, b) => b[1] - a[1] || b[0] - a[0]
  );

  const flush = cartas.every(c => c.naipe === cartas[0].naipe);
  const sequencia = verificarSequencia(valores);

  let categoria: CategoriaMao;
  let forca: number;
  let desempate: number[];

  if (flush && sequencia === 14) {
    categoria = "ROYAL_FLUSH";
    forca = 10;
    desempate = [14];
  } else if (flush && sequencia > 0) {
    categoria = "STRAIGHT_FLUSH";
    forca = 9;
    desempate = [sequencia];
  } else if (grupos[0][1] === 4) {
    categoria = "QUADRA";
    forca = 8;
    desempate = [grupos[0][0], grupos[1][0]];
  } else if (grupos[0][1] === 3 && grupos[1][1] === 2) {
    categoria = "FULL_HOUSE";
    forca = 7;
    desempate = [grupos[0][0], grupos[1][0]];
  } else if (flush) {
    categoria = "FLUSH";
    forca = 6;
    desempate = valores;
  } else if (sequencia > 0) {
    categoria = "SEQUENCIA";
    forca = 5;
    desempate = [sequencia];
  } else if (grupos[0][1] === 3) {
    categoria = "TRINCA";
    forca = 4;
    desempate = [grupos[0][0], ...grupos.slice(1).map(g => g[0])];
  } else if (grupos[0][1] === 2 && grupos[1][1] === 2) {
    categoria = "DOIS_PARES";
    forca = 3;
    desempate = [grupos[0][0], grupos[1][0], grupos[2][0]];
  } else if (grupos[0][1] === 2) {
    categoria = "UM_PAR";
    forca = 2;
    desempate = [grupos[0][0], ...grupos.slice(1).map(g => g[0])];
  } else {
    categoria = "CARTA_ALTA";
    forca = 1;
    desempate = valores;
  }

  return { categoria, forca, desempate, nome: nomes[categoria] };
}

function gerarCombinacoes(cartas: Carta[], quantidade: number): Carta[][] {
  const resultado: Carta[][] = [];

  function combinar(inicio: number, atual: Carta[]): void {
    if (atual.length === quantidade) {
      resultado.push([...atual]);
      return;
    }

    for (
      let i = inicio;
      i <= cartas.length - (quantidade - atual.length);
      i++
    ) {
      atual.push(cartas[i]);
      combinar(i + 1, atual);
      atual.pop();
    }
  }

  combinar(0, []);
  return resultado;
}

export function compararResultados(a: ResultadoMao, b: ResultadoMao): number {
  if (a.forca !== b.forca) return a.forca > b.forca ? 1 : -1;

  const tamanho = Math.max(a.desempate.length, b.desempate.length);

  for (let i = 0; i < tamanho; i++) {
    const valorA = a.desempate[i] ?? 0;
    const valorB = b.desempate[i] ?? 0;

    if (valorA !== valorB) return valorA > valorB ? 1 : -1;
  }

  return 0;
}

export function avaliarMao(cartas: Carta[]): ResultadoMao {
  if (cartas.length < 5 || cartas.length > 7) {
    throw new Error("A mão deve conter entre 5 e 7 cartas.");
  }

  const identificadores = cartas.map(c => `${c.valor}-${c.naipe}`);

  if (new Set(identificadores).size !== cartas.length) {
    throw new Error("A mão contém cartas duplicadas.");
  }

  for (const carta of cartas) {
    if (
      !Number.isInteger(carta.valor) ||
      carta.valor < 2 ||
      carta.valor > 14 ||
      !["♠", "♥", "♦", "♣"].includes(carta.naipe)
    ) {
      throw new Error("Carta inválida.");
    }
  }

  let melhor: ResultadoMao | null = null;

  for (const combinacao of gerarCombinacoes(cartas, 5)) {
    const avaliada = avaliarCinco(combinacao);

    if (melhor === null || compararResultados(avaliada, melhor) > 0) {
      melhor = avaliada;
    }
  }

  if (melhor === null) throw new Error("Não foi possível avaliar a mão.");

  return melhor;
}

export function compararMaos(cartasA: Carta[], cartasB: Carta[]): number {
  return compararResultados(avaliarMao(cartasA), avaliarMao(cartasB));
}
