
export type ParticipanteId =
  | "jogador1"
  | "jogador2"
  | "jogador3"
  | "botMaster";

export type AcaoMultiplayer =
  | "CHECK"
  | "CALL"
  | "RAISE"
  | "FOLD"
  | "ALL_IN";

export type JogadorMesa = {
  id: ParticipanteId;
  nome: string;
  avatar: string;
  fichas: number;
  aposta: number;
  contribuicaoTotal: number;
  desistiu: boolean;
  allIn: boolean;
  humano: boolean;
};

export type PoteLateral = {
  valor: number;
  elegiveis: ParticipanteId[];
  devolucao?: ParticipanteId;
};

export type EstadoMultiplayer = {
  jogadores: Record<ParticipanteId, JogadorMesa>;
  ordem: ParticipanteId[];
  pote: number;
  apostaAtual: number;
  aumentoMinimo: number;
  turno: ParticipanteId | null;
  smallBlind: ParticipanteId;
  dealer: ParticipanteId;
  status: "jogando" | "rodada_concluida" | "finalizada";
  vencedor: ParticipanteId | null;
  mensagem: string;
  jogadoresAtuaram: ParticipanteId[];
  apostasQuandoAgiram: Partial<Record<ParticipanteId, number>>;
};

const ORDEM_PADRAO: ParticipanteId[] = [
  "jogador3",
  "jogador1",
  "botMaster",
  "jogador2",
];

function proximoParticipante(
  estado: EstadoMultiplayer,
  atual: ParticipanteId,
  atuaram: ParticipanteId[]
): ParticipanteId | null {
  const inicio = estado.ordem.indexOf(atual);

  for (let i = 1; i <= estado.ordem.length; i++) {
    const indice = (inicio + i) % estado.ordem.length;
    const id = estado.ordem[indice];
    const jogador = estado.jogadores[id];

    if (
      !jogador.desistiu &&
      jogador.fichas > 0 &&
      !jogador.allIn &&
      (!atuaram.includes(id) ||
        jogador.aposta < estado.apostaAtual)
    ) {
      return id;
    }
  }

  return null;
}

function finalizarAcao(
  estado: EstadoMultiplayer,
  id: ParticipanteId,
  atuaram: ParticipanteId[]
): EstadoMultiplayer {
  const ativos = Object.values(estado.jogadores).filter(
    (j) => !j.desistiu && (j.fichas > 0 || j.allIn)
  );

  if (ativos.length === 1) {
    const vencedor = ativos[0];

    const jogadores = {
      ...estado.jogadores,
      [vencedor.id]: {
        ...vencedor,
        fichas: vencedor.fichas + estado.pote,
      },
    };

    return {
      ...estado,
      jogadores,
      pote: 0,
      status: "finalizada",
      turno: null,
      vencedor: vencedor.id,
      mensagem: `${vencedor.nome} venceu e recebeu o pote!`,
      jogadoresAtuaram: atuaram,
    };
  }

  const proximo = proximoParticipante(
    estado,
    id,
    atuaram
  );

  if (proximo === null) {
    return {
      ...estado,
      status: "rodada_concluida",
      turno: null,
      jogadoresAtuaram: atuaram,
      mensagem: "Apostas concluídas. Próxima rodada.",
    };
  }

  return {
    ...estado,
    turno: proximo,
    jogadoresAtuaram: atuaram,
  };
}

export function iniciarMultiplayer(
  fichasIniciais = 1000,
  fichasBot = 1000,
  smallBlind: ParticipanteId = "jogador3"
): EstadoMultiplayer {
  const jogadores: Record<ParticipanteId, JogadorMesa> = {
    jogador1: {
      id: "jogador1",
      nome: "Bot Alpha",
      avatar: "🤖",
      fichas: fichasIniciais,
      aposta: 0,
      contribuicaoTotal: 0,
      desistiu: false,
      allIn: false,
      humano: false,
    },
    jogador2: {
      id: "jogador2",
      nome: "Bot Beta",
      avatar: "🤖",
      fichas: fichasIniciais,
      aposta: 0,
      contribuicaoTotal: 0,
      desistiu: false,
      allIn: false,
      humano: false,
    },
    jogador3: {
      id: "jogador3",
      nome: "Você",
      avatar: "👤",
      fichas: fichasIniciais,
      aposta: 0,
      contribuicaoTotal: 0,
      desistiu: false,
      allIn: false,
      humano: true,
    },
    botMaster: {
      id: "botMaster",
      nome: "Bot Master",
      avatar: "🤖",
      fichas: fichasBot,
      aposta: 0,
      contribuicaoTotal: 0,
      desistiu: false,
      allIn: false,
      humano: false,
    },
  };

  const ordem = [...ORDEM_PADRAO];
  const indiceBlind = ordem.indexOf(smallBlind);
  const bigBlind =
    ordem[(indiceBlind + 1) % ordem.length];

  const dealer =
    ordem[(indiceBlind - 1 + ordem.length) % ordem.length];

  function pagarBlind(id: ParticipanteId, valor: number) {
    const jogador = jogadores[id];
    const pagamento = Math.min(jogador.fichas, valor);

    jogador.fichas -= pagamento;
    jogador.aposta += pagamento;
    jogador.contribuicaoTotal += pagamento;
    jogador.allIn = jogador.fichas === 0;
    return pagamento;
  }

  const pagamentoSB = pagarBlind(smallBlind, 5);
  const pagamentoBB = pagarBlind(bigBlind, 10);

  const estado: EstadoMultiplayer = {
    jogadores,
    ordem,
    pote: pagamentoSB + pagamentoBB,
    apostaAtual: Math.max(pagamentoSB, pagamentoBB),
    aumentoMinimo: 10,
    turno: null,
    smallBlind,
    dealer,
    status: "jogando",
    vencedor: null,
    mensagem: "Partida iniciada!",
    jogadoresAtuaram: [],
    apostasQuandoAgiram: {},
  };

  estado.turno = proximoParticipante(
    estado,
    bigBlind,
    []
  );

  return estado;
}

export function executarAcaoMultiplayer(
  estado: EstadoMultiplayer,
  id: ParticipanteId,
  acao: AcaoMultiplayer,
  valor = 0
): EstadoMultiplayer {
  if (
    estado.status !== "jogando" ||
    estado.turno !== id
  ) {
    return estado;
  }

  const jogador = estado.jogadores[id];

  if (
    jogador.desistiu ||
    jogador.allIn ||
    jogador.fichas <= 0
  ) {
    return estado;
  }

  if (acao === "RAISE") {
    const ultimaAposta = estado.apostasQuandoAgiram[id];

    if (
      ultimaAposta !== undefined &&
      estado.apostaAtual - ultimaAposta < estado.aumentoMinimo
    ) {
      return {
        ...estado,
        mensagem: "O aumento ainda não foi reaberto para este jogador.",
      };
    }
  }

  const falta = Math.max(
    0,
    estado.apostaAtual - jogador.aposta
  );

  const jogadores = {
    ...estado.jogadores,
    [id]: { ...jogador },
  };

  const atual = jogadores[id];
  let pote = estado.pote;
  let apostaAtual = estado.apostaAtual;
  let aumentoMinimo = estado.aumentoMinimo;
  let mensagem = "";

  if (acao === "FOLD") {
    atual.desistiu = true;
    mensagem = `${atual.nome} desistiu.`;
  }

  if (acao === "CHECK") {
    if (falta > 0) {
      return {
        ...estado,
        mensagem: "Existe uma aposta para pagar.",
      };
    }

    mensagem = `${atual.nome} passou.`;
  }

  if (acao === "CALL") {
    if (falta === 0) {
      return {
        ...estado,
        mensagem: "Não existe aposta para pagar. Use CHECK.",
      };
    }

    const pagamento = Math.min(falta, atual.fichas);

    atual.fichas -= pagamento;
    atual.aposta += pagamento;
    atual.contribuicaoTotal += pagamento;
    pote += pagamento;
    atual.allIn = atual.fichas === 0;

    mensagem = `${atual.nome} pagou ${pagamento} fichas.`;
  }

  if (acao === "ALL_IN") {
    const pagamento = atual.fichas;

    if (pagamento <= 0) return estado;

    atual.fichas = 0;
    atual.aposta += pagamento;
    atual.contribuicaoTotal += pagamento;
    pote += pagamento;
    atual.allIn = true;

    if (atual.aposta > apostaAtual) {
      const aumento = atual.aposta - apostaAtual;

      if (aumento >= aumentoMinimo) {
        aumentoMinimo = aumento;
      }

      apostaAtual = atual.aposta;
    }

    mensagem = `${atual.nome} está ALL-IN!`;
  }

  if (acao === "RAISE") {
    const aumento = Math.floor(valor);

    if (aumento <= 0) {
      return {
        ...estado,
        mensagem: "Informe um aumento válido.",
      };
    }

    const pagamento = Math.min(
      atual.fichas,
      falta + aumento
    );

    if (pagamento <= falta) {
      return {
        ...estado,
        mensagem: "Fichas insuficientes para aumentar.",
      };
    }

    const aumentoReal = pagamento - falta;

    if (
      aumentoReal < aumentoMinimo &&
      pagamento < atual.fichas
    ) {
      return {
        ...estado,
        mensagem: `O aumento mínimo é ${aumentoMinimo}.`,
      };
    }

    atual.fichas -= pagamento;
    atual.aposta += pagamento;
    atual.contribuicaoTotal += pagamento;
    pote += pagamento;

    if (atual.aposta > apostaAtual) {
      aumentoMinimo = Math.max(
        aumentoMinimo,
        atual.aposta - apostaAtual
      );

      apostaAtual = atual.aposta;
    }

    atual.allIn = atual.fichas === 0;
    mensagem = `${atual.nome} aumentou a aposta.`;
  }

  const novoEstado: EstadoMultiplayer = {
    ...estado,
    jogadores,
    pote,
    apostaAtual,
    aumentoMinimo,
    mensagem,
  };

  let atuaram = [...estado.jogadoresAtuaram, id];

  let apostasQuandoAgiram = {
    ...estado.apostasQuandoAgiram,
    [id]: atual.aposta,
  };

  if (
    (acao === "RAISE" || acao === "ALL_IN") &&
    atual.aposta - estado.apostaAtual >= estado.aumentoMinimo
  ) {
    atuaram = [id];
    apostasQuandoAgiram = {
      [id]: atual.aposta,
    };
  }

  return finalizarAcao(
    {
      ...novoEstado,
      apostasQuandoAgiram,
    },
    id,
    [...new Set(atuaram)]
  );
}

export function calcularPotesLaterais(
  estado: EstadoMultiplayer
): PoteLateral[] {
  const niveis = [
    ...new Set(
      Object.values(estado.jogadores)
        .map((j) => j.contribuicaoTotal)
        .filter((valor) => valor > 0)
    ),
  ].sort((a, b) => a - b);

  const potes: PoteLateral[] = [];
  let nivelAnterior = 0;

  for (const nivel of niveis) {
    const participantes = Object.values(
      estado.jogadores
    ).filter((j) => j.contribuicaoTotal >= nivel);

    const valor =
      (nivel - nivelAnterior) * participantes.length;

    const elegiveis = participantes
      .filter((j) => !j.desistiu)
      .map((j) => j.id);

    if (valor > 0) {
      if (participantes.length === 1) {
        potes.push({
          valor,
          elegiveis,
          devolucao: participantes[0].id,
        });
      } else if (elegiveis.length > 0) {
        potes.push({ valor, elegiveis });
      }
    }

    nivelAnterior = nivel;
  }

  return potes;
}

export function distribuirPoteMultiplayer(
  estado: EstadoMultiplayer,
  vencedoresPorPote: ParticipanteId[][]
): EstadoMultiplayer {
  const potes = calcularPotesLaterais(estado);

  const jogadores = Object.fromEntries(
    Object.entries(estado.jogadores).map(
      ([id, jogador]) => [id, { ...jogador }]
    )
  ) as Record<ParticipanteId, JogadorMesa>;

  let totalDistribuido = 0;

  potes.forEach((pote, indice) => {
    if (pote.devolucao) {
      jogadores[pote.devolucao].fichas += pote.valor;
      totalDistribuido += pote.valor;
      return;
    }

    const informados = vencedoresPorPote[indice] ?? [];

    if (
      informados.length === 0 ||
      informados.some((id) => !pote.elegiveis.includes(id))
    ) {
      throw new Error(
        `Vencedores inválidos informados para o pote ${indice + 1}.`
      );
    }

    const ganhadores = [...new Set(informados)];

    const parte = Math.floor(pote.valor / ganhadores.length);
    const sobra = pote.valor % ganhadores.length;

    // Ordena os vencedores conforme a ordem dos assentos.
    const ganhadoresOrdenados = estado.ordem.filter(
      (id) => ganhadores.includes(id)
    );

    ganhadoresOrdenados.forEach((id, posicao) => {
      const pagamento = parte + (posicao === 0 ? sobra : 0);

      jogadores[id].fichas += pagamento;
      totalDistribuido += pagamento;
    });
  });

  if (totalDistribuido !== estado.pote) {
    throw new Error(
      `Divergência na distribuição: pote ${estado.pote}, distribuído ${totalDistribuido}.`
    );
  }

  const vencedoresUnicos = [
    ...new Set(
      potes.flatMap((pote, indice) =>
        pote.devolucao ? [] : vencedoresPorPote[indice] ?? []
      )
    ),
  ];

  return {
    ...estado,
    jogadores,
    pote: 0,
    turno: null,
    status: "finalizada",
    vencedor:
      vencedoresUnicos.length === 1
        ? vencedoresUnicos[0]
        : null,
    mensagem: "Potes distribuídos conforme os vencedores de cada pote.",
  };
}


export function proximoDealer(
  estado: EstadoMultiplayer
): ParticipanteId | null {
  const indiceAtual = estado.ordem.indexOf(estado.dealer);

  if (indiceAtual === -1) {
    return null;
  }

  for (let i = 1; i <= estado.ordem.length; i++) {
    const indice = (indiceAtual + i) % estado.ordem.length;
    const id = estado.ordem[indice];

    if (estado.jogadores[id].fichas > 0) {
      return id;
    }
  }

  return null;
}


export function calcularPosicoes(
  estado: EstadoMultiplayer
): {
  dealer: ParticipanteId;
  smallBlind: ParticipanteId;
  bigBlind: ParticipanteId;
} | null {
  const dealer = proximoDealer(estado);

  if (dealer === null) {
    return null;
  }

  const participantesAtivos = estado.ordem.filter(
    (id) => estado.jogadores[id].fichas > 0
  );

  if (participantesAtivos.length < 2) {
    return null;
  }

  const indiceDealer = participantesAtivos.indexOf(dealer);

  let smallBlind: ParticipanteId;
  let bigBlind: ParticipanteId;

  if (participantesAtivos.length === 2) {
    smallBlind = dealer;
    bigBlind = participantesAtivos[(indiceDealer + 1) % 2];
  } else {
    smallBlind =
      participantesAtivos[
        (indiceDealer + 1) % participantesAtivos.length
      ];

    bigBlind =
      participantesAtivos[
        (indiceDealer + 2) % participantesAtivos.length
      ];
  }

  return {
    dealer,
    smallBlind,
    bigBlind,
  };
}


export function iniciarProximaMao(
  estadoAnterior: EstadoMultiplayer
): EstadoMultiplayer | null {
  if (estadoAnterior.status !== "finalizada") {
    return null;
  }

  const posicoes = calcularPosicoes(estadoAnterior);

  if (posicoes === null) {
    return null;
  }

  const novoEstado = iniciarMultiplayer(0, 0, posicoes.smallBlind);

  // Preserva as fichas e limpa as apostas da mão anterior.
  novoEstado.ordem.forEach((id) => {
    const fichas = estadoAnterior.jogadores[id].fichas;

    novoEstado.jogadores[id] = {
      ...novoEstado.jogadores[id],
      fichas,
      aposta: 0,
      contribuicaoTotal: 0,
      desistiu: false,
      allIn: false,
    };
  });

  novoEstado.dealer = posicoes.dealer;
  novoEstado.smallBlind = posicoes.smallBlind;

  const pagarBlind = (id: ParticipanteId, valor: number): number => {
    const jogador = novoEstado.jogadores[id];
    const pagamento = Math.min(jogador.fichas, valor);

    jogador.fichas -= pagamento;
    jogador.aposta += pagamento;
    jogador.contribuicaoTotal += pagamento;
    jogador.allIn = jogador.fichas === 0;

    return pagamento;
  };

  const pagamentoSB = pagarBlind(posicoes.smallBlind, 5);
  const pagamentoBB = pagarBlind(posicoes.bigBlind, 10);

  novoEstado.pote = pagamentoSB + pagamentoBB;
  novoEstado.apostaAtual = Math.max(pagamentoSB, pagamentoBB);
  novoEstado.aumentoMinimo = 10;
  novoEstado.turno = proximoParticipante(
    novoEstado,
    posicoes.bigBlind,
    []
  );
  novoEstado.status = "jogando";
  novoEstado.vencedor = null;
  novoEstado.mensagem = "Nova mão iniciada!";
  novoEstado.jogadoresAtuaram = [];
  novoEstado.apostasQuandoAgiram = {};

  return novoEstado;
}
