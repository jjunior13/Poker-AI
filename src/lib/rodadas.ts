
import type { Carta } from "./poker";

export type Rodada =
  | "PRE-FLOP"
  | "FLOP"
  | "TURN"
  | "RIVER"
  | "SHOWDOWN";

export type EstadoRodada = {
  rodada: Rodada;
  cartasVisiveis: Carta[];
};

// Controla a evolução das cartas comunitárias
export function avancarRodada(
  estado: EstadoRodada,
  comunitarias: Carta[]
): EstadoRodada {

  switch (estado.rodada) {
    case "PRE-FLOP":
      return {
        rodada: "FLOP",
        cartasVisiveis: comunitarias.slice(0, 3)
      };

    case "FLOP":
      return {
        rodada: "TURN",
        cartasVisiveis: comunitarias.slice(0, 4)
      };

    case "TURN":
      return {
        rodada: "RIVER",
        cartasVisiveis: comunitarias.slice(0, 5)
      };

    case "RIVER":
      return {
        rodada: "SHOWDOWN",
        cartasVisiveis: comunitarias.slice(0, 5)
      };

    default:
      return estado;
  }
}

// Cria o estado inicial da partida
export function iniciarRodadas(): EstadoRodada {
  return {
    rodada: "PRE-FLOP",
    cartasVisiveis: []
  };
}

