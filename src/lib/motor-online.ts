import "server-only";

import { randomInt } from "node:crypto";
import {
  avaliarMao,
  compararResultados,
  type ResultadoMao,
} from "./avaliador";

export type NaipeOnline = "♠" | "♥" | "♦" | "♣";

export type CartaOnline = {
  valor: number;
  naipe: NaipeOnline;
};

export type ParticipanteOnline = {
  id: string;
  nome: string;
  tipo: "humano" | "bot";
  fichas: number;
  assento: number;
  cartas: CartaOnline[];
  aposta: number;
  contribuicaoTotal: number;
  desistiu: boolean;
  allIn: boolean;
};

export type EstadoOnline = {
  mao: number;
  rodada: "PRE-FLOP" | "FLOP" | "TURN" | "RIVER" | "SHOWDOWN";
  participantes: ParticipanteOnline[];
  comunitarias: CartaOnline[];
  pote: number;
  apostaAtual: number;
  aumentoMinimo: number;
  dealerId: string;
  smallBlindId: string;
  bigBlindId: string;
  turnoId: string | null;
  baralho: CartaOnline[];
  cartasQueimadas: CartaOnline[];
  finalizada: boolean;
  rodadaConcluida: boolean;
  resultadoMao?: string;
  jogadoresAtuaram: string[];
  apostasQuandoAgiram: Record<string, number>;
};

function criarBaralhoSeguro(): CartaOnline[] {
  const naipes: NaipeOnline[] = ["♠", "♥", "♦", "♣"];
  const cartas: CartaOnline[] = [];

  for (const naipe of naipes) {
    for (let valor = 2; valor <= 14; valor++) {
      cartas.push({ valor, naipe });
    }
  }

  for (let i = cartas.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [cartas[i], cartas[j]] = [cartas[j], cartas[i]];
  }

  return cartas;
}

function proximoParticipante(
  participantes: ParticipanteOnline[],
  atualId: string,
): ParticipanteOnline | null {
  const inicio = participantes.findIndex((p) => p.id === atualId);

  if (inicio < 0) return null;

  for (let i = 1; i <= participantes.length; i++) {
    const indice = (inicio + i) % participantes.length;
    const participante = participantes[indice];

    if (
      !participante.desistiu &&
      !participante.allIn &&
      participante.fichas > 0
    ) {
      return participante;
    }
  }

  return null;
}

export function iniciarMaoOnline(args: {
  mao: number;
  participantes: Array<{
    id: string;
    nome: string;
    tipo: "humano" | "bot";
    fichas: number;
    assento: number;
  }>;
  dealerAnteriorId?: string | null;
}): EstadoOnline {
  if (
    !Number.isSafeInteger(args.mao) ||
    args.mao < 1 ||
    args.participantes.length < 2 ||
    args.participantes.length > 4
  ) {
    throw new Error("Dados inválidos para iniciar a mão.");
  }

  const ids = new Set<string>();
  const assentos = new Set<number>();

  const participantes = [...args.participantes]
    .sort((a, b) => a.assento - b.assento)
    .map((p): ParticipanteOnline => {
      if (
        !p.id ||
        ids.has(p.id) ||
        !Number.isInteger(p.assento) ||
        p.assento < 1 ||
        p.assento > 4 ||
        assentos.has(p.assento) ||
        !Number.isSafeInteger(p.fichas) ||
        p.fichas < 0 ||
        !p.nome.trim()
      ) {
        throw new Error("Participante inválido.");
      }

      ids.add(p.id);
      assentos.add(p.assento);

      return {
        ...p,
        cartas: [],
        aposta: 0,
        contribuicaoTotal: 0,
        desistiu: false,
        allIn: false,
      };
    })
    .filter((p) => p.fichas > 0);

  if (participantes.length < 2) {
    throw new Error("São necessários dois jogadores com fichas.");
  }

  const indiceAnterior = participantes.findIndex(
    (p) => p.id === args.dealerAnteriorId,
  );

  const dealer =
    indiceAnterior >= 0
      ? participantes[(indiceAnterior + 1) % participantes.length]
      : participantes[0];

  const indiceDealer = participantes.indexOf(dealer);

  const smallBlind =
    participantes.length === 2
      ? dealer
      : participantes[(indiceDealer + 1) % participantes.length];

  const bigBlind =
    participantes.length === 2
      ? participantes[(indiceDealer + 1) % participantes.length]
      : participantes[(indiceDealer + 2) % participantes.length];

  const baralho = criarBaralhoSeguro();

  for (let rodada = 0; rodada < 2; rodada++) {
    for (const participante of participantes) {
      participante.cartas.push(baralho.pop()!);
    }
  }

  const pagarBlind = (
    participante: ParticipanteOnline,
    valor: number,
  ): number => {
    const pagamento = Math.min(participante.fichas, valor);

    participante.fichas -= pagamento;
    participante.aposta += pagamento;
    participante.contribuicaoTotal += pagamento;
    participante.allIn = participante.fichas === 0;

    return pagamento;
  };

  const pagamentoSB = pagarBlind(smallBlind, 5);
  const pagamentoBB = pagarBlind(bigBlind, 10);

  return {
    mao: args.mao,
    rodada: "PRE-FLOP",
    participantes,
    comunitarias: [],
    pote: pagamentoSB + pagamentoBB,
    apostaAtual: Math.max(pagamentoSB, pagamentoBB),
    aumentoMinimo: 10,
    dealerId: dealer.id,
    smallBlindId: smallBlind.id,
    bigBlindId: bigBlind.id,
    turnoId: proximoParticipante(participantes, bigBlind.id)?.id ?? null,
    baralho,
    cartasQueimadas: [],
    finalizada: false,
    rodadaConcluida: false,
    jogadoresAtuaram: [],
    apostasQuandoAgiram: {},
  };
}

export function finalizarShowdownOnline(
  estado: EstadoOnline,
): EstadoOnline {
  if (
    estado.finalizada ||
    estado.rodada !== "SHOWDOWN" ||
    estado.comunitarias.length !== 5
  ) {
    throw new Error("Estado inválido para finalizar o showdown.");
  }

  const somaContribuicoes = estado.participantes.reduce(
    (total, p) => {
      if (
        !Number.isSafeInteger(p.contribuicaoTotal) ||
        p.contribuicaoTotal < 0
      ) {
        throw new Error("Contribuição inválida.");
      }
      return total + p.contribuicaoTotal;
    },
    0,
  );

  if (somaContribuicoes !== estado.pote) {
    throw new Error("Contribuições não correspondem ao pote.");
  }

  const elegiveis = estado.participantes.filter(
    (p) => !p.desistiu,
  );

  if (elegiveis.length === 0) {
    throw new Error("Não existem vencedores elegíveis.");
  }

  const resultados = new Map<string, ResultadoMao>();

  for (const jogador of elegiveis) {
    if (jogador.cartas.length !== 2) {
      throw new Error("Cartas privadas inválidas.");
    }

    resultados.set(
      jogador.id,
      avaliarMao([...jogador.cartas, ...estado.comunitarias]),
    );
  }

  const niveis = [
    ...new Set(
      estado.participantes
        .map((p) => p.contribuicaoTotal)
        .filter((valor) => valor > 0),
    ),
  ].sort((a, b) => a - b);

  const devolucoes = new Map<string, number>();
  const premios = new Map<string, number>();
  let nivelAnterior = 0;
  let totalPremios = 0;
  let totalDevolucoes = 0;

  for (const nivel of niveis) {
    const contribuintes = estado.participantes.filter(
      (p) => p.contribuicaoTotal >= nivel,
    );

    const valor = (nivel - nivelAnterior) * contribuintes.length;

    if (!Number.isSafeInteger(valor) || valor < 0) {
      throw new Error("Valor de pote inválido.");
    }

    if (valor > 0 && contribuintes.length === 1) {
      const jogador = contribuintes[0];
      devolucoes.set(
        jogador.id,
        (devolucoes.get(jogador.id) ?? 0) + valor,
      );
      totalDevolucoes += valor;
    } else if (valor > 0) {
      const jogadoresElegiveis = contribuintes.filter(
        (p) => !p.desistiu,
      );

      if (jogadoresElegiveis.length === 0) {
        throw new Error("Pote sem vencedor elegível.");
      }

      let melhor: ResultadoMao | null = null;
      let vencedores: ParticipanteOnline[] = [];

      for (const jogador of jogadoresElegiveis) {
        const resultado = resultados.get(jogador.id)!;
        const comparacao = melhor
          ? compararResultados(resultado, melhor)
          : 1;

        if (comparacao > 0) {
          melhor = resultado;
          vencedores = [jogador];
        } else if (comparacao === 0) {
          vencedores.push(jogador);
        }
      }

      vencedores.sort((a, b) => a.assento - b.assento);

      const parte = Math.floor(valor / vencedores.length);
      let resto = valor - parte * vencedores.length;

      for (const vencedor of vencedores) {
        const pagamento = parte + (resto > 0 ? 1 : 0);
        if (resto > 0) resto--;

        premios.set(
          vencedor.id,
          (premios.get(vencedor.id) ?? 0) + pagamento,
        );
      }

      totalPremios += valor;
    }

    nivelAnterior = nivel;
  }

  if (totalPremios + totalDevolucoes !== estado.pote) {
    throw new Error("A distribuição não fecha com o pote total.");
  }

  const participantes = estado.participantes.map((p) => {
    const credito =
      (devolucoes.get(p.id) ?? 0) +
      (premios.get(p.id) ?? 0);

    const fichas = p.fichas + credito;

    if (!Number.isSafeInteger(fichas) || fichas < 0) {
      throw new Error("Saldo final inválido.");
    }

    return { ...p, fichas };
  });

  return {
    ...estado,
    participantes,
    pote: 0,
    turnoId: null,
    rodadaConcluida: true,
    finalizada: true,
    resultadoMao: [...premios.entries()]
      .filter(([, valor]) => valor > 0)
      .map(([id]) => {
        const jogador = estado.participantes.find((p) => p.id === id)!;
        return `${jogador.nome}: ${resultados.get(id)?.nome ?? "Vitória"}`;
      })
      .join(" | "),
  };
}

export type AcaoOnline =
  | "FOLD"
  | "CHECK"
  | "CALL"
  | "RAISE"
  | "ALL_IN";

function finalizarSemShowdownOnline(
  estado: EstadoOnline,
): EstadoOnline {
  const elegiveis = estado.participantes.filter(
    (p) => !p.desistiu,
  );

  if (elegiveis.length !== 1) {
    throw new Error("Não existe vencedor único.");
  }

  const vencedor = elegiveis[0];

  const totalContribuido = estado.participantes.reduce(
    (total, p) => total + p.contribuicaoTotal,
    0,
  );

  if (totalContribuido !== estado.pote) {
    throw new Error("Contribuições não correspondem ao pote.");
  }

  const outros = estado.participantes
    .filter((p) => p.id !== vencedor.id)
    .map((p) => p.contribuicaoTotal);

  const segundaMaior = Math.max(0, ...outros);
  const maiorContribuicao = Math.max(
    ...estado.participantes.map((p) => p.contribuicaoTotal),
  );

  const quantidadeMaior = estado.participantes.filter(
    (p) => p.contribuicaoTotal === maiorContribuicao,
  ).length;

  const devolucao =
    vencedor.contribuicaoTotal === maiorContribuicao &&
    quantidadeMaior === 1
      ? Math.max(0, maiorContribuicao - segundaMaior)
      : 0;

  const fichasDevolvidas = vencedor.fichas + devolucao;
  const premio = estado.pote - devolucao;
  const fichasFinais = fichasDevolvidas + premio;

  if (
    !Number.isSafeInteger(fichasFinais) ||
    premio < 0
  ) {
    throw new Error("Pagamento inválido.");
  }

  return {
    ...estado,
    participantes: estado.participantes.map((p) =>
      p.id === vencedor.id
        ? {
            ...p,
            fichas: p.fichas + premio + devolucao,
            contribuicaoTotal: p.contribuicaoTotal - devolucao,
          }
        : p,
    ),
    pote: 0,
    turnoId: null,
    rodadaConcluida: true,
    finalizada: true,
  };
}

export function executarAcaoOnline(args: {
  estado: EstadoOnline;
  participanteId: string;
  acao: AcaoOnline;
  valorAumento?: number;
}): EstadoOnline {
  const estado = args.estado;

  if (
    estado.finalizada ||
    estado.rodadaConcluida ||
    !estado.turnoId ||
    estado.turnoId !== args.participanteId
  ) {
    throw new Error("Não é a vez deste participante.");
  }

  const proximo: EstadoOnline = {
    ...estado,
    participantes: estado.participantes.map((p) => ({
      ...p,
      cartas: [...p.cartas],
    })),
    comunitarias: [...estado.comunitarias],
    baralho: [...estado.baralho],
    jogadoresAtuaram: [...estado.jogadoresAtuaram],
    apostasQuandoAgiram: { ...estado.apostasQuandoAgiram },
  };

  const jogador = proximo.participantes.find(
    (p) => p.id === args.participanteId,
  );

  if (
    !jogador ||
    jogador.desistiu ||
    jogador.allIn ||
    jogador.fichas <= 0
  ) {
    throw new Error("Participante não pode agir.");
  }

  const pagar = (valor: number): void => {
    if (
      !Number.isSafeInteger(valor) ||
      valor < 0 ||
      valor > jogador.fichas
    ) {
      throw new Error("Valor de aposta inválido.");
    }

    jogador.fichas -= valor;
    jogador.aposta += valor;
    jogador.contribuicaoTotal += valor;
    proximo.pote += valor;

    if (
      !Number.isSafeInteger(proximo.pote) ||
      !Number.isSafeInteger(jogador.contribuicaoTotal)
    ) {
      throw new Error("Limite numérico de fichas excedido.");
    }

    jogador.allIn = jogador.fichas === 0;
  };

  let aumentoCompleto = false;

  switch (args.acao) {
    case "FOLD": {
      jogador.desistiu = true;
      break;
    }

    case "CHECK": {
      if (jogador.aposta !== proximo.apostaAtual) {
        throw new Error("Não é possível passar: existe aposta a pagar.");
      }
      break;
    }

    case "CALL": {
      const devido = proximo.apostaAtual - jogador.aposta;

      if (devido <= 0) {
        throw new Error("Não existe aposta a pagar. Use CHECK.");
      }

      pagar(Math.min(devido, jogador.fichas));
      break;
    }

    case "RAISE": {
      const alvo = args.valorAumento;

      if (
        !Number.isSafeInteger(alvo) ||
        alvo === undefined ||
        alvo <= proximo.apostaAtual ||
        alvo <= jogador.aposta ||
        alvo > jogador.aposta + jogador.fichas
      ) {
        throw new Error("Valor de aumento inválido.");
      }

      const incremento = alvo - proximo.apostaAtual;

      if (incremento < proximo.aumentoMinimo) {
        throw new Error("Aumento abaixo do mínimo permitido.");
      }

      pagar(alvo - jogador.aposta);
      proximo.apostaAtual = alvo;
      proximo.aumentoMinimo = incremento;
      aumentoCompleto = true;
      break;
    }

    case "ALL_IN": {
      const alvo = jogador.aposta + jogador.fichas;

      if (alvo <= 0) {
        throw new Error("Não há fichas para colocar em ALL-IN.");
      }

      const incremento = alvo - proximo.apostaAtual;

      pagar(jogador.fichas);

      if (incremento > 0) {
        proximo.apostaAtual = alvo;

        if (incremento >= proximo.aumentoMinimo) {
          proximo.aumentoMinimo = incremento;
          aumentoCompleto = true;
        }
      }

      break;
    }

    default:
      throw new Error("Ação desconhecida.");
  }

  if (aumentoCompleto) {
    proximo.jogadoresAtuaram = [];
    proximo.apostasQuandoAgiram = {};
  }

  if (!proximo.jogadoresAtuaram.includes(jogador.id)) {
    proximo.jogadoresAtuaram.push(jogador.id);
  }

  proximo.apostasQuandoAgiram[jogador.id] = jogador.aposta;

  const jogadoresAtivos = proximo.participantes.filter(
    (p) => !p.desistiu,
  );

  if (jogadoresAtivos.length === 1) {
    return finalizarSemShowdownOnline(proximo);
  }

  const inicio = proximo.participantes.findIndex(
    (p) => p.id === jogador.id,
  );

  let proximoJogador: ParticipanteOnline | null = null;

  for (let passo = 1; passo <= proximo.participantes.length; passo++) {
    const indice =
      (inicio + passo) % proximo.participantes.length;

    const candidato = proximo.participantes[indice];

    if (
      candidato.desistiu ||
      candidato.allIn ||
      candidato.fichas <= 0
    ) {
      continue;
    }

    const jaAtuou = proximo.jogadoresAtuaram.includes(candidato.id);
    const apostaRegistrada =
      proximo.apostasQuandoAgiram[candidato.id];

    const precisaAgir =
      !jaAtuou ||
      apostaRegistrada === undefined ||
      apostaRegistrada < proximo.apostaAtual ||
      candidato.aposta < proximo.apostaAtual;

    if (precisaAgir) {
      proximoJogador = candidato;
      break;
    }
  }

  if (!proximoJogador) {
    proximo.turnoId = null;
    proximo.rodadaConcluida = true;
  } else {
    proximo.turnoId = proximoJogador.id;
  }

  return proximo;
}



export function desistirParticipanteOnline(args: {
  estado: EstadoOnline;
  participanteId: string;
}): EstadoOnline {
  const estado = args.estado;

  const proximo: EstadoOnline = {
    ...estado,
    participantes: estado.participantes.map((p) => ({
      ...p,
      cartas: [...p.cartas],
    })),
    comunitarias: [...estado.comunitarias],
    baralho: [...estado.baralho],
    cartasQueimadas: [...estado.cartasQueimadas],
    jogadoresAtuaram: [...estado.jogadoresAtuaram],
    apostasQuandoAgiram: { ...estado.apostasQuandoAgiram },
  };

  const jogador = proximo.participantes.find(
    (p) => p.id === args.participanteId,
  );

  if (!jogador) {
    throw new Error("Participante não encontrado.");
  }

  if (jogador.desistiu) {
    return proximo;
  }

  jogador.desistiu = true;

  if (proximo.finalizada) {
    return proximo;
  }

  const jogadoresAtivos = proximo.participantes.filter(
    (p) => !p.desistiu,
  );

  if (jogadoresAtivos.length === 1) {
    return finalizarSemShowdownOnline(proximo);
  }

  if (proximo.turnoId !== jogador.id) {
    return proximo;
  }

  let proximoJogador: ParticipanteOnline | null = null;

  const inicio = proximo.participantes.findIndex(
    (p) => p.id === jogador.id,
  );

  for (
    let passo = 1;
    passo <= proximo.participantes.length;
    passo++
  ) {
    const indice =
      (inicio + passo) % proximo.participantes.length;

    const candidato = proximo.participantes[indice];

    if (
      candidato.desistiu ||
      candidato.allIn ||
      candidato.fichas <= 0
    ) {
      continue;
    }

    const jaAtuou = proximo.jogadoresAtuaram.includes(
      candidato.id,
    );
    const apostaRegistrada =
      proximo.apostasQuandoAgiram[candidato.id];

    const precisaAgir =
      !jaAtuou ||
      apostaRegistrada === undefined ||
      apostaRegistrada < proximo.apostaAtual ||
      candidato.aposta < proximo.apostaAtual;

    if (precisaAgir) {
      proximoJogador = candidato;
      break;
    }
  }

  if (!proximoJogador) {
    proximo.turnoId = null;
    proximo.rodadaConcluida = true;
  } else {
    proximo.turnoId = proximoJogador.id;
  }

  return proximo;
}


export function avancarRodadaOnline(
  estado: EstadoOnline,
): EstadoOnline {
  if (
    estado.finalizada ||
    !estado.rodadaConcluida ||
    estado.rodada === "SHOWDOWN"
  ) {
    throw new Error("A rodada não pode avançar neste momento.");
  }

  const proximo: EstadoOnline = {
    ...estado,
    participantes: estado.participantes.map((p) => ({
      ...p,
      cartas: [...p.cartas],
      aposta: 0,
    })),
    comunitarias: [...estado.comunitarias],
    baralho: [...estado.baralho],
    cartasQueimadas: [...estado.cartasQueimadas],
    jogadoresAtuaram: [],
    apostasQuandoAgiram: {},
    apostaAtual: 0,
    aumentoMinimo: 10,
    turnoId: null,
    rodadaConcluida: false,
  };

  const avancarUma = (): void => {
    if (proximo.rodada === "RIVER") {
      proximo.rodada = "SHOWDOWN";
      proximo.rodadaConcluida = true;
      return;
    }

    if (proximo.baralho.length < 2) {
      throw new Error("Baralho insuficiente para avançar a rodada.");
    }

    proximo.cartasQueimadas.push(proximo.baralho.pop()!);

    if (proximo.rodada === "PRE-FLOP") {
      if (proximo.baralho.length < 3) {
        throw new Error("Cartas insuficientes para o flop.");
      }

      proximo.comunitarias.push(
        proximo.baralho.pop()!,
        proximo.baralho.pop()!,
        proximo.baralho.pop()!,
      );
      proximo.rodada = "FLOP";
    } else if (proximo.rodada === "FLOP") {
      proximo.comunitarias.push(proximo.baralho.pop()!);
      proximo.rodada = "TURN";
    } else if (proximo.rodada === "TURN") {
      proximo.comunitarias.push(proximo.baralho.pop()!);
      proximo.rodada = "RIVER";
    }

    const capazes = proximo.participantes.filter(
      (p) => !p.desistiu && !p.allIn && p.fichas > 0,
    );

    if (capazes.length <= 1) {
      avancarUma();
      return;
    }

    const indiceDealer = proximo.participantes.findIndex(
      (p) => p.id === proximo.dealerId,
    );

    for (
      let passo = 1;
      passo <= proximo.participantes.length;
      passo++
    ) {
      const indice =
        (indiceDealer + passo) % proximo.participantes.length;
      const candidato = proximo.participantes[indice];

      if (
        !candidato.desistiu &&
        !candidato.allIn &&
        candidato.fichas > 0
      ) {
        proximo.turnoId = candidato.id;
        return;
      }
    }

    avancarUma();
  };

  avancarUma();
  return proximo;
}
