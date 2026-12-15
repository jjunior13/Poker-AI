import {
  iniciarPartidaMultiplayer,
  type PartidaMultiplayer,
  type Carta,
} from "./poker";

import {
  iniciarMultiplayer,
  type EstadoMultiplayer,
  type ParticipanteId,
} from "./apostas-multiplayer";

import {
  iniciarRodadas,
  avancarRodada,
  type EstadoRodada,
} from "./rodadas";

export type MesaMultiplayer = {
  cartasJogadores: Record<ParticipanteId, Carta[]>;
  cartasComunitarias: Carta[];
  baralho: Carta[];
  apostas: EstadoMultiplayer;
  rodada: EstadoRodada;
};

export function iniciarMesaMultiplayer(
  fichasIniciais = 1000,
  fichasBot = 1000,
  smallBlind: ParticipanteId = "jogador3"
): MesaMultiplayer {
  const partida: PartidaMultiplayer = iniciarPartidaMultiplayer();

  const apostas = iniciarMultiplayer(
    fichasIniciais,
    fichasBot,
    smallBlind
  );

  return {
    cartasJogadores: partida.jogadores,
    cartasComunitarias: partida.comunitarias,
    baralho: partida.baralho,
    apostas,
    rodada: iniciarRodadas(),
  };
}

// Encontra o primeiro jogador elegível depois do dealer.
function primeiroAtorPosFlop(
  estado: EstadoMultiplayer
): ParticipanteId | null {
  const inicio = estado.ordem.indexOf(estado.dealer);

  for (let i = 1; i <= estado.ordem.length; i++) {
    const indice = (inicio + i) % estado.ordem.length;
    const id = estado.ordem[indice];
    const jogador = estado.jogadores[id];

    if (
      !jogador.desistiu &&
      !jogador.allIn &&
      jogador.fichas > 0
    ) {
      return id;
    }
  }

  return null;
}

// Avança a mesa quando as apostas da rodada foram concluídas.
export function avancarMesaMultiplayer(
  mesa: MesaMultiplayer
): MesaMultiplayer {
  if (mesa.apostas.status !== "rodada_concluida") {
    return mesa;
  }

  if (mesa.rodada.rodada === "SHOWDOWN") {
    return mesa;
  }

  // Se restar apenas um jogador que não desistiu,
  // ele vence imediatamente e recebe o pote.
  const participantesAtivos = Object.values(
    mesa.apostas.jogadores
  ).filter((jogador) => !jogador.desistiu);

  if (participantesAtivos.length === 1) {
    const vencedor = participantesAtivos[0];

    const jogadores = {
      ...mesa.apostas.jogadores,
      [vencedor.id]: {
        ...vencedor,
        fichas: vencedor.fichas + mesa.apostas.pote,
      },
    };

    return {
      ...mesa,
      apostas: {
        ...mesa.apostas,
        jogadores,
        pote: 0,
        turno: null,
        status: "finalizada",
        vencedor: vencedor.id,
        mensagem: `${vencedor.nome} venceu e recebeu o pote!`,
      },
    };
  }

  let novaRodada = avancarRodada(
    mesa.rodada,
    mesa.cartasComunitarias
  );

  const jogadores = Object.fromEntries(
    Object.entries(mesa.apostas.jogadores).map(([id, jogador]) => [
      id,
      { ...jogador, aposta: 0 },
    ])
  ) as EstadoMultiplayer["jogadores"];

  let novasApostas: EstadoMultiplayer = {
    ...mesa.apostas,
    jogadores,
    apostaAtual: 0,
    aumentoMinimo: 10,
    turno: null,
    status: "jogando",
    jogadoresAtuaram: [],
    apostasQuandoAgiram: {},
    mensagem: `Rodada ${novaRodada.rodada} iniciada.`,
  };

  if (novaRodada.rodada === "SHOWDOWN") {
    return {
      ...mesa,
      rodada: novaRodada,
      apostas: {
        ...novasApostas,
        status: "rodada_concluida",
        turno: null,
        mensagem: "SHOWDOWN! Apostas encerradas.",
      },
    };
  }

  const jogadoresQuePodemAgir = Object.values(jogadores).filter(
    (jogador) =>
      !jogador.desistiu &&
      !jogador.allIn &&
      jogador.fichas > 0
  );

  // Com menos de dois jogadores capazes de apostar,
  // revela automaticamente as cartas restantes.
  if (jogadoresQuePodemAgir.length < 2) {
    while (novaRodada.rodada !== "SHOWDOWN") {
      novaRodada = avancarRodada(
        novaRodada,
        mesa.cartasComunitarias
      );
    }

    novasApostas = {
      ...novasApostas,
      status: "rodada_concluida",
      turno: null,
      mensagem: "Cartas reveladas. SHOWDOWN!",
    };

    return {
      ...mesa,
      rodada: novaRodada,
      apostas: novasApostas,
    };
  }

  novasApostas = {
    ...novasApostas,
    turno: primeiroAtorPosFlop(novasApostas),
  };

  return {
    ...mesa,
    rodada: novaRodada,
    apostas: novasApostas,
  };
}
