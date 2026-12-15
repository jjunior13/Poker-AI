import {
  avancarMesaMultiplayer,
  type MesaMultiplayer,
} from "./mesa-multiplayer";

import { finalizarShowdown } from "./showdown";
import { iniciarPartidaMultiplayer } from "./poker";
import { iniciarProximaMao } from "./apostas-multiplayer";
import { iniciarRodadas } from "./rodadas";

// Avança a rodada e distribui os potes automaticamente no Showdown.
export function processarProximaEtapa(
  mesa: MesaMultiplayer
): MesaMultiplayer {
  if (mesa.apostas.status !== "rodada_concluida") {
    return mesa;
  }

  if (mesa.rodada.rodada === "SHOWDOWN") {
    return finalizarShowdown(mesa);
  }

  const proximaMesa = avancarMesaMultiplayer(mesa);

  if (
    proximaMesa.rodada.rodada === "SHOWDOWN" &&
    proximaMesa.apostas.status === "rodada_concluida"
  ) {
    return finalizarShowdown(proximaMesa);
  }

  return proximaMesa;
}


// Inicia uma nova mão preservando os saldos e avançando o dealer.
export function iniciarNovaMao(
  mesa: MesaMultiplayer
): MesaMultiplayer | null {
  if (mesa.apostas.status !== "finalizada") {
    return null;
  }

  const apostas = iniciarProximaMao(mesa.apostas);

  if (apostas === null) {
    return null;
  }

  const partida = iniciarPartidaMultiplayer();

  return {
    cartasJogadores: partida.jogadores,
    cartasComunitarias: partida.comunitarias,
    baralho: partida.baralho,
    apostas,
    rodada: iniciarRodadas(),
  };
}
