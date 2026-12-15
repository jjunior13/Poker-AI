import {
  executarAcaoMultiplayer,
  type ParticipanteId,
  type AcaoMultiplayer,
} from "./apostas-multiplayer";

import type { MesaMultiplayer } from "./mesa-multiplayer";
import { decidirAcaoBot } from "./bot";
import { processarProximaEtapa } from "./fluxo-multiplayer";

const BOTS: ParticipanteId[] = [
  "jogador1",
  "jogador2",
  "botMaster",
];

const JOGADOR_HUMANO: ParticipanteId = "jogador3";

export function executarTurnosBots(
  mesaInicial: MesaMultiplayer
): MesaMultiplayer {
  let mesa = mesaInicial;
  let limite = 0;

  while (
    mesa.apostas.status === "jogando" &&
    mesa.apostas.turno !== null &&
    BOTS.includes(mesa.apostas.turno) &&
    limite < 20
  ) {
    limite++;

    const id = mesa.apostas.turno;
    const jogador = mesa.apostas.jogadores[id];

    if (!jogador || jogador.desistiu || jogador.allIn) {
      break;
    }

    const falta = Math.max(
      0,
      mesa.apostas.apostaAtual - jogador.aposta
    );

    const decisao = decidirAcaoBot({
      cartasBot: mesa.cartasJogadores[id],
      comunitarias: mesa.rodada.cartasVisiveis,
      pote: mesa.apostas.pote,
      valorParaPagar: falta,
      fichasBot: jogador.fichas,
    });

    let acao: AcaoMultiplayer;
    let valor = 0;

    if (decisao.acao === "fold") {
      acao = "FOLD";
    } else if (decisao.acao === "check") {
      acao = falta === 0 ? "CHECK" : "CALL";
    } else if (decisao.acao === "call") {
      acao = falta === 0 ? "CHECK" : "CALL";
    } else {
      const aumentoAdicional = Math.max(
        0,
        decisao.valor - falta
      );

      if (aumentoAdicional > 0 && jogador.fichas > falta) {
        acao = "RAISE";
        valor = aumentoAdicional;
      } else {
        acao = falta === 0 ? "CHECK" : "CALL";
      }
    }

    const apostas = executarAcaoMultiplayer(
      mesa.apostas,
      id,
      acao,
      valor
    );

    mesa = {
      ...mesa,
      apostas: {
        ...apostas,
        mensagem: `${jogador.nome}: ${decisao.motivo}`,
      },
    };
  }

  return mesa;
}

export function executarAcaoHumano(
  mesa: MesaMultiplayer,
  acao: AcaoMultiplayer,
  valor = 0
): MesaMultiplayer {
  if (
    mesa.apostas.status !== "jogando" ||
    mesa.apostas.turno !== JOGADOR_HUMANO
  ) {
    return mesa;
  }

  const apostas = executarAcaoMultiplayer(
    mesa.apostas,
    JOGADOR_HUMANO,
    acao,
    valor
  );

  return {
    ...mesa,
    apostas,
  };
}

export function avancarFluxoCompleto(
  mesa: MesaMultiplayer
): MesaMultiplayer {
  let resultado = mesa;

  if (resultado.apostas.status === "rodada_concluida") {
    resultado = processarProximaEtapa(resultado);
  }

  if (resultado.apostas.status === "jogando") {
    resultado = executarTurnosBots(resultado);
  }

  return resultado;
}
