import type { Carta } from "./poker";
import {
  avaliarMao,
  compararResultados,
  type ResultadoMao,
} from "./avaliador";
import {
  calcularPotesLaterais,
  distribuirPoteMultiplayer,
  type ParticipanteId,
  type EstadoMultiplayer,
} from "./apostas-multiplayer";
import type { MesaMultiplayer } from "./mesa-multiplayer";

export function finalizarShowdown(
  mesa: MesaMultiplayer
): MesaMultiplayer {
  if (
    mesa.rodada.rodada !== "SHOWDOWN" ||
    mesa.apostas.status !== "rodada_concluida"
  ) {
    return mesa;
  }

  const potes = calcularPotesLaterais(mesa.apostas);
  const resultados = new Map<ParticipanteId, ResultadoMao>();

  function obterResultado(id: ParticipanteId): ResultadoMao {
    const existente = resultados.get(id);
    if (existente) return existente;

    const cartas: Carta[] = [
      ...mesa.cartasJogadores[id],
      ...mesa.cartasComunitarias,
    ];

    const resultado = avaliarMao(cartas);
    resultados.set(id, resultado);
    return resultado;
  }

  const vencedoresPorPote: ParticipanteId[][] = potes.map((pote) => {
    if (pote.devolucao) return [];

    let melhorResultado: ResultadoMao | null = null;
    const vencedores: ParticipanteId[] = [];

    for (const id of pote.elegiveis) {
      const resultado = obterResultado(id);

      if (
        melhorResultado === null ||
        compararResultados(resultado, melhorResultado) > 0
      ) {
        melhorResultado = resultado;
        vencedores.length = 0;
        vencedores.push(id);
      } else if (
        compararResultados(resultado, melhorResultado) === 0
      ) {
        vencedores.push(id);
      }
    }

    if (vencedores.length === 0) {
      throw new Error("Não foi possível identificar o vencedor de um pote.");
    }

    return vencedores;
  });

  const resumo = [...resultados.entries()]
    .map(([id, resultado]) => {
      const nome = mesa.apostas.jogadores[id].nome;
      return `${nome}: ${resultado.nome}`;
    })
    .join(" | ");

  const apostasAtualizadas: EstadoMultiplayer =
    distribuirPoteMultiplayer(
      mesa.apostas,
      vencedoresPorPote
    );

  return {
    ...mesa,
    apostas: {
      ...apostasAtualizadas,
      mensagem: `SHOWDOWN: ${resumo}. Potes distribuídos.`,
    },
  };
}
