
export type Naipe = "♠" | "♥" | "♦" | "♣";

export type Carta = {
  valor: number;
  naipe: Naipe;
};

const naipes: Naipe[] = ["♠", "♥", "♦", "♣"];

const valores = [
  2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14
];

// Cria um baralho completo com 52 cartas
export function criarBaralho(): Carta[] {
  const baralho: Carta[] = [];

  for (const naipe of naipes) {
    for (const valor of valores) {
      baralho.push({ valor, naipe });
    }
  }

  return baralho;
}

// Embaralhamento Fisher-Yates
export function embaralhar(
  cartas: Carta[]
): Carta[] {
  const baralho = [...cartas];

  for (let i = baralho.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [baralho[i], baralho[j]] = [
      baralho[j],
      baralho[i]
    ];
  }

  return baralho;
}

// Distribui cartas do topo do baralho
export function distribuir(
  baralho: Carta[],
  quantidade: number
): { cartas: Carta[]; restante: Carta[] } {
  return {
    cartas: baralho.slice(0, quantidade),
    restante: baralho.slice(quantidade)
  };
}

// Transforma o valor numérico em símbolo
export function nomeCarta(carta: Carta): string {
  const nomes: Record<number, string> = {
    11: "J",
    12: "Q",
    13: "K",
    14: "A"
  };

  return `${nomes[carta.valor] ?? carta.valor}${carta.naipe}`;
}


export type Partida = {
  jogador: Carta[];
  bot: Carta[];
  comunitarias: Carta[];
  baralho: Carta[];
};

// Inicia uma nova partida de Texas Hold'em
export function iniciarPartida(): Partida {
  const baralho = embaralhar(criarBaralho());

  const jogador = baralho.slice(0, 2);
  const bot = baralho.slice(2, 4);

  const comunitarias = baralho.slice(4, 9);

  const restante = baralho.slice(9);

  return {
    jogador,
    bot,
    comunitarias,
    baralho: restante
  };
}


export type PartidaMultiplayer = {
  jogadores: Record<
    "jogador1" | "jogador2" | "jogador3" | "botMaster",
    Carta[]
  >;
  comunitarias: Carta[];
  baralho: Carta[];
};

// Inicia uma partida de Texas Hold'em para quatro participantes.
export function iniciarPartidaMultiplayer(): PartidaMultiplayer {
  const baralho = embaralhar(criarBaralho());

  const jogadores = {
    jogador1: baralho.slice(0, 2),
    jogador2: baralho.slice(2, 4),
    jogador3: baralho.slice(4, 6),
    botMaster: baralho.slice(6, 8),
  };

  const comunitarias = baralho.slice(8, 13);
  const restante = baralho.slice(13);

  return {
    jogadores,
    comunitarias,
    baralho: restante,
  };
}
