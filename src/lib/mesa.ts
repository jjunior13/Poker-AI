
import { iniciarPartida } from "./poker";
import type { Carta } from "./poker";
import {
  iniciarRodadas,
  type EstadoRodada
} from "./rodadas";

export type EstadoMesa = {
  cartasJogador: Carta[];
  cartasBot: Carta[];
  cartasComunitarias: Carta[];
  cartasVisiveis: Carta[];
  baralho: Carta[];

  rodada: EstadoRodada["rodada"];

  fichasJogador: number;
  fichasBot: number;
  pote: number;

  status: "aguardando" | "jogando" | "finalizada";
  mensagem: string;
};

// Cria uma nova partida
export function novaMesa(): EstadoMesa {
  const partida = iniciarPartida();
  const estado = iniciarRodadas();

  return {
    cartasJogador: partida.jogador,
    cartasBot: partida.bot,
    cartasComunitarias: partida.comunitarias,
    cartasVisiveis: estado.cartasVisiveis,
    baralho: partida.baralho,

    rodada: estado.rodada,

    fichasJogador: 1000,
    fichasBot: 1000,
    pote: 0,

    status: "jogando",
    mensagem: "Sua vez de jogar!"
  };
}

