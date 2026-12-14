
import type { Carta } from "./poker";

export type ResultadoMao = {
  categoria: number;
  nome: string;
  desempate: number[];
};

const nomes = [
  "Carta Alta",
  "Par",
  "Dois Pares",
  "Trinca",
  "Sequência",
  "Flush",
  "Full House",
  "Quadra",
  "Straight Flush",
  "Royal Flush",
];

function encontrarSequencia(valores: number[]): number {
  const unicos = [...new Set(valores)].sort((a, b) => b - a);

  if (unicos.includes(14)) {
    unicos.push(1);
  }

  for (let i = 0; i <= unicos.length - 5; i++) {
    if (unicos[i] - unicos[i + 4] === 4) {
      return unicos[i];
    }
  }

  return 0;
}

function avaliarCinco(cartas: Carta[]): ResultadoMao {
  const valores = cartas.map(c => c.valor).sort((a, b) => b - a);

  const grupos = new Map<number, number>();

  for (const valor of valores) {
    grupos.set(valor, (grupos.get(valor) ?? 0) + 1);
  }

  const ordenados = [...grupos.entries()].sort(
    (a, b) => b[1] - a[1] || b[0] - a[0]
  );

  const flush = cartas.every(c => c.naipe === cartas[0].naipe);
  const sequencia = encontrarSequencia(valores);

  if (flush && sequencia === 14) {
    return {
      categoria: 9,
      nome: nomes[9],
      desempate: [14],
    };
  }

  if (flush && sequencia > 0) {
    return {
      categoria: 8,
      nome: nomes[8],
      desempate: [sequencia],
    };
  }

  if (ordenados[0][1] === 4) {
    return {
      categoria: 7,
      nome: nomes[7],
      desempate: [
        ordenados[0][0],
        ordenados[1][0],
      ],
    };
  }

  if (
    ordenados[0][1] === 3 &&
    ordenados[1][1] === 2
  ) {
    return {
      categoria: 6,
      nome: nomes[6],
      desempate: [
        ordenados[0][0],
        ordenados[1][0],
      ],
    };
  }

  if (flush) {
    return {
      categoria: 5,
      nome: nomes[5],
      desempate: valores,
    };
  }

  if (sequencia > 0) {
    return {
      categoria: 4,
      nome: nomes[4],
      desempate: [sequencia],
    };
  }

  if (ordenados[0][1] === 3) {
    return {
      categoria: 3,
      nome: nomes[3],
      desempate: [
        ordenados[0][0],
        ...ordenados.slice(1).map(g => g[0]),
      ],
    };
  }

  if (
    ordenados[0][1] === 2 &&
    ordenados[1][1] === 2
  ) {
    return {
      categoria: 2,
      nome: nomes[2],
      desempate: [
        ordenados[0][0],
        ordenados[1][0],
        ordenados[2][0],
      ],
    };
  }

  if (ordenados[0][1] === 2) {
    return {
      categoria: 1,
      nome: nomes[1],
      desempate: [
        ordenados[0][0],
        ...ordenados.slice(1).map(g => g[0]),
      ],
    };
  }

  return {
    categoria: 0,
    nome: nomes[0],
    desempate: valores,
  };
}

function compararResultados(
  a: ResultadoMao,
  b: ResultadoMao
): number {
  if (a.categoria !== b.categoria) {
    return a.categoria > b.categoria ? 1 : -1;
  }

  for (let i = 0; i < 5; i++) {
    const valorA = a.desempate[i] ?? 0;
    const valorB = b.desempate[i] ?? 0;

    if (valorA !== valorB) {
      return valorA > valorB ? 1 : -1;
    }
  }

  return 0;
}

export function avaliarMao(cartas: Carta[]): ResultadoMao {
  if (cartas.length < 5 || cartas.length > 7) {
    throw new Error("A mão deve ter entre 5 e 7 cartas.");
  }

  const combinacoes: Carta[][] = [];

  function gerar(
    inicio: number,
    selecionadas: Carta[]
  ) {
    if (selecionadas.length === 5) {
      combinacoes.push(selecionadas);
      return;
    }

    for (let i = inicio; i < cartas.length; i++) {
      gerar(i + 1, [...selecionadas, cartas[i]]);
    }
  }

  gerar(0, []);

  let melhor = avaliarCinco(combinacoes[0]);

  for (let i = 1; i < combinacoes.length; i++) {
    const resultado = avaliarCinco(combinacoes[i]);

    if (compararResultados(resultado, melhor) > 0) {
      melhor = resultado;
    }
  }

  return melhor;
}

