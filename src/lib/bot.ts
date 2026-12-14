
import { Carta, criarBaralho } from "./poker";
import { avaliarMao, ResultadoMao } from "./avaliador";

export type AcaoBot = {
  acao: "fold" | "check" | "call" | "raise";
  valor: number;
  confianca: number;
  motivo: string;
};

function compararMaos(a: ResultadoMao, b: ResultadoMao): number {
  if (a.categoria !== b.categoria) {
    return a.categoria > b.categoria ? 1 : -1;
  }

  for (let i = 0; i < 5; i++) {
    const va = a.desempate[i] ?? 0;
    const vb = b.desempate[i] ?? 0;

    if (va !== vb) return va > vb ? 1 : -1;
  }

  return 0;
}

function embaralhar<T>(itens: T[]): T[] {
  const resultado = [...itens];

  for (let i = resultado.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [resultado[i], resultado[j]] = [resultado[j], resultado[i]];
  }

  return resultado;
}

export function calcularForca(
  cartasBot: Carta[],
  comunitarias: Carta[],
  simulacoes = 500
): number {
  if (cartasBot.length !== 2 || comunitarias.length > 5) {
    throw new Error("Cartas inválidas para simulação.");
  }

  const conhecidas = [...cartasBot, ...comunitarias];
  const chaves = conhecidas.map(
    carta => `${carta.valor}-${carta.naipe}`
  );

  if (new Set(chaves).size !== chaves.length) {
    throw new Error("Existem cartas repetidas.");
  }

  const desconhecidas = criarBaralho().filter(
    carta => !chaves.includes(`${carta.valor}-${carta.naipe}`)
  );

  let vitorias = 0;
  let empates = 0;

  const quantidade = Math.max(1, Math.min(1000, Math.floor(simulacoes)));

  for (let i = 0; i < quantidade; i++) {
    const cartas = embaralhar(desconhecidas);
    const maoOponente = cartas.slice(0, 2);
    const cartasFaltantes = 5 - comunitarias.length;

    const mesaFinal = [
      ...comunitarias,
      ...cartas.slice(2, 2 + cartasFaltantes),
    ];

    const resultadoBot = avaliarMao([...cartasBot, ...mesaFinal]);
    const resultadoOponente = avaliarMao([...maoOponente, ...mesaFinal]);

    const resultado = compararMaos(resultadoBot, resultadoOponente);

    if (resultado > 0) vitorias++;
    if (resultado === 0) empates++;
  }

  return (vitorias + empates / 2) / quantidade;
}

export function decidirAcaoBot(params: {
  cartasBot: Carta[];
  comunitarias: Carta[];
  pote: number;
  valorParaPagar: number;
  fichasBot: number;
}): AcaoBot {
  const {
    cartasBot,
    comunitarias,
    pote,
    valorParaPagar,
    fichasBot,
  } = params;

  if (fichasBot <= 0) {
    return {
      acao: "check",
      valor: 0,
      confianca: 0,
      motivo: "Estou sem fichas disponíveis.",
    };
  }

  const forca = calcularForca(cartasBot, comunitarias, 500);
  const percentual = Math.round(forca * 100);

  const custo = Math.min(
    Math.max(0, valorParaPagar),
    fichasBot
  );

  const poteSeguro = Math.max(1, pote);

  // BLEFE: o bot pode aumentar mesmo sem uma mão forte.
  const blefando = Math.random() < 0.10;

  // Sem aposta para pagar.
  if (custo === 0) {
    if (forca >= 0.68 || blefando) {
      const aumento = Math.min(
        fichasBot,
        Math.max(30, Math.ceil(poteSeguro * 0.5))
      );

      return {
        acao: "raise",
        valor: aumento,
        confianca: percentual,
        motivo: blefando && forca < 0.68
          ? "Vou blefar e tentar assustar meu adversário!"
          : "Tenho uma boa mão. Vou aumentar!",
      };
    }

    return {
      acao: "check",
      valor: 0,
      confianca: percentual,
      motivo: "Vou continuar na partida e observar as próximas cartas.",
    };
  }

  // Aumenta com mãos fortes ou blefa ocasionalmente.
  if (
    fichasBot > custo &&
    (forca >= 0.78 || (blefando && forca >= 0.30))
  ) {
    const aumento = Math.min(
      fichasBot - custo,
      Math.max(30, Math.ceil(poteSeguro * 0.4))
    );

    if (aumento > 0) {
      return {
        acao: "raise",
        valor: custo + aumento,
        confianca: percentual,
        motivo: forca >= 0.78
          ? "Minha mão está forte. Vou aumentar!"
          : "Estou blefando! Quero ver se você desiste.",
      };
    }
  }

  // Só desiste quando a chance é extremamente baixa.
  // Uma aposta normal de 100 fichas não provoca fold automático.
  const apostaMuitoAlta = custo > fichasBot * 0.40;

  if (
    forca < 0.08 &&
    apostaMuitoAlta &&
    Math.random() < 0.50
  ) {
    return {
      acao: "fold",
      valor: 0,
      confianca: percentual,
      motivo: "Essa aposta está muito alta. Vou desistir desta mão.",
    };
  }

  // Na maioria das situações, paga e continua disputando.
  return {
    acao: "call",
    valor: custo,
    confianca: percentual,
    motivo: `Vou pagar! Minha chance estimada é de ${percentual}%.`,
  };
}

