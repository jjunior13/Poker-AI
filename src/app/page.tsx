
"use client";

import { useEffect, useRef, useState } from "react";
import { novaMesa } from "@/lib/mesa";
import { nomeCarta } from "@/lib/poker";
import type { Carta } from "@/lib/poker";
import { avancarRodada } from "@/lib/rodadas";
import {
  iniciarApostas,
  executarAcao,
  executarAcaoBot,
  type EstadoApostas,
  type AcaoJogador,
} from "@/lib/apostas";
import { decidirAcaoBot } from "@/lib/bot";
import { avaliarMao } from "@/lib/avaliador";

type TipoSom =
  | "carta"
  | "check"
  | "call"
  | "raise"
  | "allin"
  | "fold"
  | "vitoria"
  | "derrota";

function emitirSom(contexto: AudioContext, tipo: TipoSom) {
  const sequencias: Record<TipoSom, number[]> = {
    carta: [520, 760],
    check: [620],
    call: [520, 720],
    raise: [440, 620, 880],
    allin: [330, 520, 780, 1050],
    fold: [480, 300],
    vitoria: [523, 659, 784, 1047],
    derrota: [392, 330, 262],
  };

  const frequencias = sequencias[tipo];
  const duracao = tipo === "carta" ? 0.075 : 0.13;

  frequencias.forEach((frequencia, indice) => {
    const inicio = contexto.currentTime + indice * duracao;

    const oscilador = contexto.createOscillator();
    const volume = contexto.createGain();

    oscilador.type = tipo === "carta" ? "triangle" : "sine";
    oscilador.frequency.setValueAtTime(frequencia, inicio);

    volume.gain.setValueAtTime(0.0001, inicio);
    volume.gain.exponentialRampToValueAtTime(0.12, inicio + 0.015);
    volume.gain.exponentialRampToValueAtTime(
      0.0001,
      inicio + duracao * 0.9
    );

    oscilador.connect(volume);
    volume.connect(contexto.destination);

    oscilador.start(inicio);
    oscilador.stop(inicio + duracao);
  });
}

function CartaVisual({ carta }: { carta?: Carta }) {
  const vermelha =
    carta?.naipe === "♥" || carta?.naipe === "♦";

  return (
    <div className="playing-card card-flip-scene">
      <div
        key={carta ? nomeCarta(carta) : "carta-oculta"}
        className={`card-flip-inner ${carta ? "is-revealed" : ""}`}
      >
        <div className="card-flip-back">
          <div className="card-back-inner">♠</div>
        </div>

        <div
          className={`card-flip-front playing-card-face ${
            vermelha ? "red-card" : "black-card"
          }`}
        >
          {carta && (
            <>
              <span className="card-corner">
                {nomeCarta(carta)}
              </span>

              <span className="card-suit">
                {carta.naipe}
              </span>

              <span className="card-corner card-corner-bottom">
                {nomeCarta(carta)}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Fichas({ quantidade }: { quantidade: number }) {
  return (
    <div className="player-chips">
      <div className="chip-stack">
        <span className="chip chip-red" />
        <span className="chip chip-blue" />
        <span className="chip chip-black" />
      </div>

      <strong>{quantidade.toLocaleString("pt-BR")}</strong>
    </div>
  );
}

function compararMaos(
  a: ReturnType<typeof avaliarMao>,
  b: ReturnType<typeof avaliarMao>
): number {
  if (a.categoria !== b.categoria) {
    return a.categoria > b.categoria ? 1 : -1;
  }

  for (let i = 0; i < 5; i++) {
    const va = a.desempate[i] ?? 0;
    const vb = b.desempate[i] ?? 0;

    if (va !== vb) {
      return va > vb ? 1 : -1;
    }
  }

  return 0;
}

function acertarApostasAllIn(
  estado: EstadoApostas
): EstadoApostas {
  if (!estado.allInJogador && !estado.allInBot) {
    return estado;
  }

  const diferenca =
    estado.apostaJogador - estado.apostaBot;

  if (diferenca > 0) {
    return {
      ...estado,
      fichasJogador: estado.fichasJogador + diferenca,
      apostaJogador: estado.apostaBot,
      pote: Math.max(0, estado.pote - diferenca),
      apostaAtual: estado.apostaBot,
    };
  }

  if (diferenca < 0) {
    const devolucao = Math.abs(diferenca);

    return {
      ...estado,
      fichasBot: estado.fichasBot + devolucao,
      apostaBot: estado.apostaJogador,
      pote: Math.max(0, estado.pote - devolucao),
      apostaAtual: estado.apostaJogador,
    };
  }

  return estado;
}

export default function Home() {
  const [mesa, setMesa] =
    useState<ReturnType<typeof novaMesa> | null>(null);

  const [apostas, setApostas] =
    useState<EstadoApostas>(() => iniciarApostas());

  const [forcaBot, setForcaBot] = useState<number | null>(null);

  const [somAtivo, setSomAtivo] = useState(true);

  const contextoAudio = useRef<AudioContext | null>(null);
  const ultimoTurnoBot = useRef<EstadoApostas | null>(null);
  const cartasVisiveisAnteriores = useRef(0);
  const showdownAnterior = useRef(false);

  function prepararAudio() {
    if (typeof window === "undefined") return null;

    if (!contextoAudio.current) {
      const AudioContextClass = window.AudioContext;

      if (!AudioContextClass) return null;

      contextoAudio.current = new AudioContextClass();
    }

    if (contextoAudio.current.state === "suspended") {
      void contextoAudio.current.resume();
    }

    return contextoAudio.current;
  }

  function tocarSom(tipo: TipoSom) {
    if (!somAtivo) return;

    const contexto = prepararAudio();

    if (contexto) {
      emitirSom(contexto, tipo);
    }
  }

  function alternarSom() {
    if (!somAtivo) {
      const contexto = prepararAudio();

      if (contexto) {
        void contexto.resume();
      }

      setSomAtivo(true);
    } else {
      setSomAtivo(false);
    }
  }

  useEffect(() => {
    setMesa(novaMesa());
  }, []);

  // Som quando novas cartas comunitárias aparecem.
  useEffect(() => {
    if (!mesa || !somAtivo) return;

    const quantidade = mesa.cartasVisiveis.length;

    if (quantidade > cartasVisiveisAnteriores.current) {
      const novasCartas =
        quantidade - cartasVisiveisAnteriores.current;

      for (let i = 0; i < novasCartas; i++) {
        setTimeout(() => tocarSom("carta"), i * 160);
      }
    }

    cartasVisiveisAnteriores.current = quantidade;

    const showdownAtual = mesa.rodada === "SHOWDOWN";

    if (showdownAtual && !showdownAnterior.current) {
      tocarSom("carta");
      setTimeout(() => tocarSom("carta"), 180);
    }

    showdownAnterior.current = showdownAtual;
  }, [mesa, somAtivo]);

  function concluirShowdown(
    mesaAtual: NonNullable<typeof mesa>,
    estadoAtual: EstadoApostas
  ) {
    const estadoFinal = acertarApostasAllIn(estadoAtual);

    const maoJogador = avaliarMao([
      ...mesaAtual.cartasJogador,
      ...mesaAtual.cartasComunitarias,
    ]);

    const maoBot = avaliarMao([
      ...mesaAtual.cartasBot,
      ...mesaAtual.cartasComunitarias,
    ]);

    const resultado = compararMaos(maoJogador, maoBot);

    setMesa({
      ...mesaAtual,
      rodada: "SHOWDOWN",
      cartasVisiveis: mesaAtual.cartasComunitarias,
      status: "finalizada",
      mensagem: "Mão encerrada.",
    });

    if (resultado > 0) {
      tocarSom("vitoria");

      setApostas({
        ...estadoFinal,
        status: "finalizada",
        vencedor: "jogador",
        fichasJogador:
          estadoFinal.fichasJogador + estadoFinal.pote,
        pote: 0,
        mensagem: `Você venceu com ${maoJogador.nome}!`,
      });
    } else if (resultado < 0) {
      tocarSom("derrota");

      setApostas({
        ...estadoFinal,
        status: "finalizada",
        vencedor: "bot",
        fichasBot:
          estadoFinal.fichasBot + estadoFinal.pote,
        pote: 0,
        mensagem: `Poker Bot venceu com ${maoBot.nome}!`,
      });
    } else {
      const metade = Math.floor(estadoFinal.pote / 2);

      setApostas({
        ...estadoFinal,
        status: "finalizada",
        vencedor: null,
        fichasJogador:
          estadoFinal.fichasJogador + metade,
        fichasBot:
          estadoFinal.fichasBot +
          estadoFinal.pote - metade,
        pote: 0,
        mensagem: "Empate! O pote foi dividido.",
      });
    }
  }

  function revelarCartasRestantes(
    mesaAtual: NonNullable<typeof mesa>,
    estadoAtual: EstadoApostas
  ) {
    let estadoRodada = {
      rodada: mesaAtual.rodada,
      cartasVisiveis: mesaAtual.cartasVisiveis,
    };

    while (estadoRodada.rodada !== "SHOWDOWN") {
      estadoRodada = avancarRodada(
        estadoRodada,
        mesaAtual.cartasComunitarias
      );
    }

    concluirShowdown(
      {
        ...mesaAtual,
        rodada: "SHOWDOWN",
        cartasVisiveis: estadoRodada.cartasVisiveis,
        status: "finalizada",
      },
      estadoAtual
    );
  }

  function verificarAllIn(
    mesaAtual: NonNullable<typeof mesa>,
    estado: EstadoApostas
  ) {
    if (
      (estado.allInJogador || estado.allInBot) &&
      estado.apostaJogador === estado.apostaBot
    ) {
      revelarCartasRestantes(mesaAtual, estado);
      return true;
    }

    return false;
  }

  // Jogada automática do Poker Bot.
  useEffect(() => {
    if (
      !mesa ||
      apostas.status !== "jogando" ||
      apostas.turno !== "bot"
    ) {
      return;
    }

    if (ultimoTurnoBot.current === apostas) {
      return;
    }

    ultimoTurnoBot.current = apostas;

    const falta = Math.max(
      0,
      apostas.apostaAtual - apostas.apostaBot
    );

    const decisao = apostas.allInJogador
      ? {
          acao: "call" as const,
          valor: falta,
          confianca: 100,
          motivo: "Jogador está ALL-IN. Poker Bot pagou.",
        }
      : decidirAcaoBot({
          cartasBot: mesa.cartasBot,
          comunitarias: mesa.cartasVisiveis,
          pote: apostas.pote,
          valorParaPagar: falta,
          fichasBot: apostas.fichasBot,
        });

    setForcaBot(decisao.confianca);

    const acoes: Record<
      "fold" | "check" | "call" | "raise",
      AcaoJogador
    > = {
      fold: "FOLD",
      check: "CHECK",
      call: "CALL",
      raise: "RAISE",
    };

    let valorBot = decisao.valor;

    if (decisao.acao === "raise" && falta > 0) {
      valorBot = Math.max(1, decisao.valor - falta);
    }

    let depoisBot = executarAcaoBot(
      apostas,
      acoes[decisao.acao],
      valorBot
    );

    if (apostas.allInJogador) {
      depoisBot = acertarApostasAllIn(depoisBot);
    }

    if (verificarAllIn(mesa, depoisBot)) {
      return;
    }

    setApostas({
      ...depoisBot,
      mensagem: `Poker Bot: ${decisao.motivo}`,
    });

    if (decisao.acao === "fold") {
      tocarSom("fold");
    } else if (decisao.acao === "raise") {
      tocarSom("raise");
    } else if (decisao.acao === "call") {
      tocarSom("call");
    } else {
      tocarSom("check");
    }
  }, [mesa, apostas]);

  function jogar(acao: AcaoJogador) {
    if (
      !mesa ||
      apostas.status !== "jogando" ||
      apostas.turno !== "jogador"
    ) {
      return;
    }

    const sons: Record<AcaoJogador, TipoSom> = {
      CHECK: "check",
      CALL: "call",
      RAISE: "raise",
      FOLD: "fold",
      ALL_IN: "allin",
    };

    tocarSom(sons[acao]);

    let depoisJogador = executarAcao(
      apostas,
      acao,
      acao === "RAISE" ? 100 : 0
    );

    if (apostas.allInBot) {
      depoisJogador = acertarApostasAllIn(depoisJogador);
    }

    if (verificarAllIn(mesa, depoisJogador)) {
      return;
    }

    setApostas(depoisJogador);
  }

  function proximaRodada() {
    if (!mesa) return;

    if (apostas.fichasJogador <= 0) {
      setApostas({
        ...apostas,
        mensagem: "Fim de jogo! Você ficou sem fichas.",
      });
      return;
    }

    if (
      apostas.status === "finalizada" ||
      mesa.rodada === "SHOWDOWN"
    ) {
      const proximoSmallBlind =
        apostas.smallBlind === "jogador"
          ? "bot"
          : "jogador";

      setMesa(novaMesa());

      setApostas(
        iniciarApostas(
          apostas.fichasJogador,
          apostas.fichasBot,
          proximoSmallBlind
        )
      );

      cartasVisiveisAnteriores.current = 0;
      showdownAnterior.current = false;

      setForcaBot(null);
      ultimoTurnoBot.current = null;

      tocarSom("carta");
      return;
    }

    if (apostas.allInJogador || apostas.allInBot) {
      if (apostas.apostaJogador === apostas.apostaBot) {
        revelarCartasRestantes(mesa, apostas);
      }
      return;
    }

    if (apostas.apostaJogador !== apostas.apostaBot) {
      setApostas({
        ...apostas,
        mensagem:
          "As apostas precisam estar igualadas antes de avançar.",
      });
      return;
    }

    const estado = avancarRodada(
      {
        rodada: mesa.rodada,
        cartasVisiveis: mesa.cartasVisiveis,
      },
      mesa.cartasComunitarias
    );

    if (estado.rodada === "SHOWDOWN") {
      concluirShowdown(
        {
          ...mesa,
          rodada: "SHOWDOWN",
          cartasVisiveis: estado.cartasVisiveis,
          status: "finalizada",
        },
        apostas
      );
      return;
    }

    setMesa({
      ...mesa,
      rodada: estado.rodada,
      cartasVisiveis: estado.cartasVisiveis,
      status: "jogando",
      mensagem: `Rodada: ${estado.rodada}`,
    });

    const primeiroJogador =
      apostas.smallBlind === "bot"
        ? "jogador"
        : "bot";

    setApostas({
      ...apostas,
      apostaJogador: 0,
      apostaBot: 0,
      apostaAtual: 0,
      turno: primeiroJogador,
      mensagem: `Começou a rodada ${estado.rodada}.`,
    });

    ultimoTurnoBot.current = null;
  }

  if (!mesa) {
    return (
      <main className="loading-screen">
        <div className="loading-symbol">♠</div>
        <p>Preparando o cassino...</p>
      </main>
    );
  }

  const semFichas = apostas.fichasJogador <= 0;

  const finalizada =
    mesa.rodada === "SHOWDOWN" ||
    apostas.status === "finalizada" ||
    semFichas;

  const mostrarCartasBot = mesa.rodada === "SHOWDOWN";

  const smallBlindJogador =
    apostas.smallBlind === "jogador";

  return (
    <main className="casino-page">
      <header className="casino-header">
        <div className="brand">
          <div className="brand-icon">♠</div>

          <div>
            <h1>
              POKER <span>AI</span>
            </h1>
            <p>TEXAS HOLD'EM</p>
          </div>
        </div>

        <div className="header-controls">
          <button
            type="button"
            className="sound-toggle"
            onClick={alternarSom}
            aria-label={somAtivo ? "Desativar som" : "Ativar som"}
          >
            {somAtivo ? "🔊 SOM" : "🔇 MUDO"}
          </button>

          <div className="balance-box">
            <span>SEU SALDO</span>
            <strong>
              🪙 {apostas.fichasJogador.toLocaleString("pt-BR")}
            </strong>
          </div>
        </div>
      </header>

      <section className="game-container">
        <div className="casino-table">
          <div className="table-wood">
            <div className="table-gold-ring">
              <div className="table-felt">
                <div className="table-logo">♠ POKER AI ♠</div>

                <div className="opponent-seat">
                  <div className="seat-avatar">🤖</div>

                  <div className="seat-info">
                    <span>ADVERSÁRIO</span>
                    <strong>Poker Bot</strong>

                    <small>
                      {apostas.fichasBot.toLocaleString("pt-BR")} fichas
                    </small>

                    <small>
                      {smallBlindJogador ? "BIG BLIND" : "SMALL BLIND"}
                    </small>

                    {apostas.allInBot && <small>ALL-IN</small>}
                  </div>

                  <div className="opponent-cards">
                    {mesa.cartasBot.map((carta, i) => (
                      <CartaVisual
                        key={i}
                        carta={mostrarCartasBot ? carta : undefined}
                      />
                    ))}
                  </div>
                </div>

                <div className="community-area">
                  <div className="pot-display">
                    <span>POTE DA MESA</span>

                    <strong>
                      🪙 {apostas.pote.toLocaleString("pt-BR")}
                    </strong>

                    <div className="pot-chips">
                      <i className="chip chip-red" />
                      <i className="chip chip-blue" />
                      <i className="chip chip-black" />
                    </div>
                  </div>

                  <div className="round-label">
                    {mesa.rodada}
                  </div>

                  <div className="community-cards">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <CartaVisual
                        key={i}
                        carta={mesa.cartasVisiveis[i]}
                      />
                    ))}
                  </div>

                  {forcaBot !== null && (
                    <div className="bot-confidence">
                      INTELIGÊNCIA DO BOT: {forcaBot}%
                    </div>
                  )}
                </div>

                <div className="player-seat">
                  <div className="player-cards">
                    {mesa.cartasJogador.map((carta, i) => (
                      <CartaVisual key={i} carta={carta} />
                    ))}
                  </div>

                  <div className="player-profile">
                    <div className="seat-avatar player-avatar">
                      👤
                    </div>

                    <div className="seat-info">
                      <span>JOGADOR</span>
                      <strong>Você</strong>

                      <small>
                        {apostas.fichasJogador.toLocaleString("pt-BR")} fichas
                      </small>

                      <small>
                        {smallBlindJogador ? "SMALL BLIND" : "BIG BLIND"}
                      </small>

                      {apostas.allInJogador && <small>ALL-IN</small>}
                    </div>

                    <Fichas quantidade={apostas.fichasJogador} />
                  </div>
                </div>

                <div className="table-watermark">
                  TEXAS HOLD'EM
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="game-message">
          <div className="message-indicator" />

          <p>
            {semFichas
              ? "Fim de jogo! Você perdeu todas as fichas."
              : apostas.mensagem}
          </p>

          <div className="game-stats">
            <span>RODADA: {mesa.rodada}</span>
            <span>APOSTA ATUAL: {apostas.apostaAtual}</span>
          </div>
        </div>

        {!finalizada && (
          <section className="action-panel">
            <div className="action-heading">
              <span>♠</span> SUAS AÇÕES <span>♠</span>
            </div>

            <div className="action-grid">
              <button
                onClick={() => jogar("CHECK")}
                disabled={
                  apostas.turno !== "jogador" ||
                  apostas.apostaAtual > apostas.apostaJogador ||
                  apostas.allInJogador
                }
                className="action-button check-button"
              >
                <span>✓</span> CHECK
              </button>

              <button
                onClick={() => jogar("CALL")}
                disabled={
                  apostas.turno !== "jogador" ||
                  apostas.apostaAtual === apostas.apostaJogador ||
                  apostas.allInJogador
                }
                className="action-button call-button"
              >
                <span>🪙</span> CALL
              </button>

              <button
                onClick={() => jogar("RAISE")}
                disabled={
                  apostas.turno !== "jogador" ||
                  apostas.fichasJogador <=
                    Math.max(
                      0,
                      apostas.apostaAtual - apostas.apostaJogador
                    ) + 100
                }
                className="action-button raise-button"
              >
                <span>⬆</span> RAISE 100
              </button>

              <button
                onClick={() => jogar("ALL_IN")}
                disabled={
                  apostas.turno !== "jogador" ||
                  apostas.fichasJogador <= 0 ||
                  apostas.allInJogador
                }
                className="action-button raise-button"
              >
                <span>🔥</span> ALL-IN
              </button>

              <button
                onClick={() => jogar("FOLD")}
                disabled={apostas.turno !== "jogador"}
                className="action-button fold-button"
              >
                <span>✕</span> FOLD
              </button>
            </div>
          </section>
        )}

        {semFichas ? (
          <button className="next-round-button" disabled>
            FIM DE JOGO — SEM FICHAS
          </button>
        ) : (
          <button
            onClick={proximaRodada}
            disabled={
              !finalizada &&
              (
                apostas.turno !== "jogador" ||
                apostas.apostaJogador !== apostas.apostaBot
              )
            }
            className="next-round-button"
          >
            {finalizada
              ? "♠ NOVA PARTIDA"
              : "AVANÇAR RODADA  →"}
          </button>
        )}
      </section>

      <footer className="casino-footer">
        ♠ POKER AI © 2026 — TEXAS HOLD'EM ♠
      </footer>
    </main>
  );
}

