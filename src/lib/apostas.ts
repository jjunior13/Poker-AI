
export type AcaoJogador = "CHECK" | "CALL" | "RAISE" | "FOLD" | "ALL_IN";

export type Participante = "jogador" | "bot";

export type EstadoApostas = {
  fichasJogador: number;
  fichasBot: number;
  pote: number;
  apostaJogador: number;
  apostaBot: number;
  apostaAtual: number;
  turno: Participante;
  status: "jogando" | "finalizada";
  vencedor: Participante | null;
  mensagem: string;
  smallBlind: Participante;
  allInJogador: boolean;
  allInBot: boolean;
};

export function iniciarApostas(
  fichasJogador = 1000,
  fichasBot = 1000,
  smallBlind: Participante = "jogador"
): EstadoApostas {
  const blindJogador = smallBlind === "jogador" ? 5 : 10;
  const blindBot = smallBlind === "bot" ? 5 : 10;

  const pagamentoJogador = Math.min(fichasJogador, blindJogador);
  const pagamentoBot = Math.min(fichasBot, blindBot);

  return {
    fichasJogador: fichasJogador - pagamentoJogador,
    fichasBot: fichasBot - pagamentoBot,
    pote: pagamentoJogador + pagamentoBot,
    apostaJogador: pagamentoJogador,
    apostaBot: pagamentoBot,
    apostaAtual: Math.max(pagamentoJogador, pagamentoBot),
    turno: smallBlind,
    status: "jogando",
    vencedor: null,
    mensagem: `Small Blind: ${smallBlind === "jogador" ? "Você" : "Poker Bot"} (5). Big Blind: ${smallBlind === "jogador" ? "Poker Bot" : "Você"} (10).`,
    smallBlind,
    allInJogador: fichasJogador === pagamentoJogador,
    allInBot: fichasBot === pagamentoBot,
  };
}

function atualizarAllIn(estado: EstadoApostas): EstadoApostas {
  return {
    ...estado,
    allInJogador: estado.allInJogador || estado.fichasJogador === 0,
    allInBot: estado.allInBot || estado.fichasBot === 0,
  };
}

function finalizarSeNecessario(estado: EstadoApostas): EstadoApostas {
  const atualizado = atualizarAllIn(estado);

  if (atualizado.allInJogador && atualizado.allInBot) {
    return {
      ...atualizado,
      turno: "jogador",
      mensagem: "ALL-IN! As cartas restantes serão reveladas.",
    };
  }

  if (atualizado.allInJogador && atualizado.turno === "jogador") {
    return {
      ...atualizado,
      turno: "bot",
      mensagem: "Você está ALL-IN! Vez do Poker Bot.",
    };
  }

  if (atualizado.allInBot && atualizado.turno === "bot") {
    return {
      ...atualizado,
      turno: "jogador",
      mensagem: "Poker Bot está ALL-IN! Sua vez.",
    };
  }

  return atualizado;
}

export function executarAcao(
  estado: EstadoApostas,
  acao: AcaoJogador,
  valor = 0
): EstadoApostas {
  if (estado.status !== "jogando" || estado.turno !== "jogador" || estado.allInJogador) {
    return estado;
  }

  const falta = Math.max(0, estado.apostaAtual - estado.apostaJogador);

  if (acao === "FOLD") {
    return {
      ...estado,
      status: "finalizada",
      vencedor: "bot",
      fichasBot: estado.fichasBot + estado.pote,
      pote: 0,
      mensagem: "Você desistiu. O Poker Bot venceu!",
    };
  }

  if (acao === "CHECK") {
    if (falta > 0) {
      return { ...estado, mensagem: "Existe uma aposta para pagar!" };
    }

    return finalizarSeNecessario({
      ...estado,
      turno: "bot",
      mensagem: "Você passou. Vez do Poker Bot.",
    });
  }

  if (acao === "CALL" || acao === "ALL_IN") {
    const pagamento =
      acao === "ALL_IN"
        ? estado.fichasJogador
        : Math.min(falta, estado.fichasJogador);

    if (acao === "CALL" && falta === 0) {
      return { ...estado, mensagem: "Não existe aposta para pagar. Use CHECK." };
    }

    const novo = {
      ...estado,
      fichasJogador: estado.fichasJogador - pagamento,
      apostaJogador: estado.apostaJogador + pagamento,
      pote: estado.pote + pagamento,
      turno: "bot" as Participante,
      mensagem: acao === "ALL_IN" ? "Você está ALL-IN!" : "Você pagou a aposta.",
    };

    return finalizarSeNecessario(novo);
  }

  if (acao === "RAISE") {
    const aumento = Math.floor(valor);
    const pagamento = Math.min(estado.fichasJogador, falta + aumento);

    if (aumento <= 0 || pagamento <= falta) {
      return { ...estado, mensagem: "Fichas insuficientes para aumentar." };
    }

    const novo = {
      ...estado,
      fichasJogador: estado.fichasJogador - pagamento,
      apostaJogador: estado.apostaJogador + pagamento,
      apostaAtual: estado.apostaJogador + pagamento,
      pote: estado.pote + pagamento,
      turno: "bot" as Participante,
      mensagem: estado.fichasJogador === pagamento
        ? "Você está ALL-IN!"
        : `Você aumentou em ${pagamento - falta} fichas.`,
    };

    return finalizarSeNecessario(novo);
  }

  return estado;
}

export function executarAcaoBot(
  estado: EstadoApostas,
  acao: AcaoJogador,
  valor = 0
): EstadoApostas {
  if (estado.status !== "jogando" || estado.turno !== "bot" || estado.allInBot) {
    return estado;
  }

  const falta = Math.max(0, estado.apostaAtual - estado.apostaBot);

  if (acao === "FOLD") {
    return {
      ...estado,
      status: "finalizada",
      vencedor: "jogador",
      fichasJogador: estado.fichasJogador + estado.pote,
      pote: 0,
      mensagem: "O Poker Bot desistiu. Você venceu!",
    };
  }

  if (acao === "CHECK" && falta === 0) {
    return finalizarSeNecessario({
      ...estado,
      turno: "jogador",
      mensagem: "O Poker Bot passou. Sua vez!",
    });
  }

  if (acao === "CHECK") {
    acao = "CALL";
  }

  if (acao === "CALL" || acao === "ALL_IN") {
    const pagamento = acao === "ALL_IN"
      ? estado.fichasBot
      : Math.min(falta, estado.fichasBot);

    const novo = {
      ...estado,
      fichasBot: estado.fichasBot - pagamento,
      apostaBot: estado.apostaBot + pagamento,
      pote: estado.pote + pagamento,
      turno: "jogador" as Participante,
      mensagem: estado.fichasBot === pagamento
        ? "Poker Bot está ALL-IN!"
        : "Poker Bot pagou sua aposta.",
    };

    return finalizarSeNecessario(novo);
  }

  if (acao === "RAISE") {
    const aumento = Math.max(0, Math.floor(valor));
    const pagamento = Math.min(estado.fichasBot, falta + aumento);

    if (pagamento <= falta) {
      const novo = {
        ...estado,
        fichasBot: estado.fichasBot - pagamento,
        apostaBot: estado.apostaBot + pagamento,
        pote: estado.pote + pagamento,
        turno: "jogador" as Participante,
        mensagem: "Poker Bot pagou o que podia e está ALL-IN!",
      };

      return finalizarSeNecessario(novo);
    }

    const novo = {
      ...estado,
      fichasBot: estado.fichasBot - pagamento,
      apostaBot: estado.apostaBot + pagamento,
      apostaAtual: estado.apostaBot + pagamento,
      pote: estado.pote + pagamento,
      turno: "jogador" as Participante,
      mensagem: estado.fichasBot === pagamento
        ? "Poker Bot aumentou e está ALL-IN!"
        : `Poker Bot aumentou em ${pagamento - falta} fichas.`,
    };

    return finalizarSeNecessario(novo);
  }

  return estado;
}

