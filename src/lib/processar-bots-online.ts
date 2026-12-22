import {
  executarAcaoOnline,
  avancarRodadaOnline,
  finalizarShowdownOnline,
  type EstadoOnline,
  type AcaoOnline,
} from "./motor-online";
import { decidirAcaoBot } from "./bot";

export function processarBotsOnline(
  estadoInicial: EstadoOnline,
): {
  estado: EstadoOnline;
  acoes: { participanteId: string; acao: AcaoOnline; motivo: string }[];
} {
  let estado = estadoInicial;
  const acoes: {
    participanteId: string;
    acao: AcaoOnline;
    motivo: string;
  }[] = [];

  let limite = 0;

  while (
    !estado.finalizada &&
    !estado.rodadaConcluida &&
    estado.turnoId !== null &&
    limite < 8
  ) {
    const bot = estado.participantes.find(
      (p) => p.id === estado.turnoId && p.tipo === "bot",
    );

    if (!bot) break;

    if (bot.desistiu || bot.allIn || bot.fichas <= 0) {
      throw new Error("O Bot Master recebeu um turno inválido.");
    }

    limite++;

    const falta = Math.max(0, estado.apostaAtual - bot.aposta);

    const decisao = decidirAcaoBot({
      cartasBot: bot.cartas,
      comunitarias: estado.comunitarias,
      pote: estado.pote,
      valorParaPagar: falta,
      fichasBot: bot.fichas,
    });

    let acao: AcaoOnline;
    let valorAumento: number | undefined;

    if (decisao.acao === "fold") {
      acao = "FOLD";
    } else if (decisao.acao === "check") {
      acao = falta === 0 ? "CHECK" : "CALL";
    } else if (decisao.acao === "call") {
      acao = falta === 0 ? "CHECK" : "CALL";
    } else {
      const aumentoAdicional = Math.max(0, decisao.valor - falta);
      const alvoAposta = estado.apostaAtual + aumentoAdicional;

      if (
        aumentoAdicional >= estado.aumentoMinimo &&
        bot.fichas > falta &&
        alvoAposta <= bot.aposta + bot.fichas
      ) {
        acao = "RAISE";
        valorAumento = alvoAposta;
      } else {
        acao = falta === 0 ? "CHECK" : "CALL";
      }
    }

    estado = executarAcaoOnline({
      estado,
      participanteId: bot.id,
      acao,
      valorAumento,
    });

    acoes.push({
      participanteId: bot.id,
      acao,
      motivo: decisao.motivo,
    });

    if (estado.finalizada) break;

    if (estado.rodadaConcluida) {
      if (estado.rodada === "SHOWDOWN") {
        estado = finalizarShowdownOnline(estado);
      } else {
        estado = avancarRodadaOnline(estado);

        if (estado.rodada === "SHOWDOWN" && !estado.finalizada) {
          estado = finalizarShowdownOnline(estado);
        }
      }
    }
  }

  if (
    limite >= 8 &&
    !estado.finalizada &&
    estado.turnoId !== null &&
    estado.participantes.some(
      (p) => p.id === estado.turnoId && p.tipo === "bot",
    )
  ) {
    throw new Error("Limite de ações automáticas do bot atingido.");
  }

  return { estado, acoes };
}
