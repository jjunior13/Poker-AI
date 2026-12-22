"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import ApoioPoker from "@/app/apoio-poker";
import { nomeCarta } from "@/lib/poker";
import type { Carta } from "@/lib/poker";
import { iniciarMesaMultiplayer } from "@/lib/mesa-multiplayer";
import { iniciarNovaMao } from "@/lib/fluxo-multiplayer";
import {
  executarAcaoHumano,
  executarTurnosBots,
  avancarFluxoCompleto,
} from "@/lib/controlador-multiplayer";
import type {
  ParticipanteId,
  AcaoMultiplayer,
} from "@/lib/apostas-multiplayer";
import type { MesaMultiplayer } from "@/lib/mesa-multiplayer";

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
              <span className="card-corner">{nomeCarta(carta)}</span>
              <span className="card-suit">{carta.naipe}</span>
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

type JogoProps = {
  fichasIniciais: number;
};

const IDS_BOTS: ParticipanteId[] = [
  "jogador1",
  "jogador2",
  "botMaster",
];

export default function Home({ fichasIniciais }: JogoProps) {
  const router = useRouter();
  const supabase = createClient();

  const [mesa, setMesa] = useState<MesaMultiplayer | null>(null);
  const [somAtivo, setSomAtivo] = useState(true);

  const contextoAudio = useRef<AudioContext | null>(null);
  const cartasAnteriores = useRef(0);
  const resultadoAnterior = useRef<string | null>(null);

  async function sair() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      alert("Não foi possível sair da conta.");
      return;
    }

    router.replace("/");
    router.refresh();
  }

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
    if (contexto) emitirSom(contexto, tipo);
  }

  function alternarSom() {
    if (!somAtivo) {
      const contexto = prepararAudio();
      if (contexto) void contexto.resume();
      setSomAtivo(true);
    } else {
      setSomAtivo(false);
    }
  }

  useEffect(() => {
    setMesa(
      iniciarMesaMultiplayer(
        fichasIniciais,
        fichasIniciais,
        "jogador3"
      )
    );
  }, [fichasIniciais]);

  // Executa automaticamente os turnos dos bots e avança as rodadas.
  useEffect(() => {
    if (!mesa) return;

    let atual = mesa;

    for (let i = 0; i < 40; i++) {
      if (atual.apostas.status === "finalizada") break;

      if (atual.apostas.status === "rodada_concluida") {
        const anterior = atual;
        atual = avancarFluxoCompleto(atual);

        if (atual === anterior) break;
        continue;
      }

      const turno = atual.apostas.turno;

      if (turno && IDS_BOTS.includes(turno)) {
        const anterior = atual;
        atual = executarTurnosBots(atual);

        if (atual === anterior) break;
        continue;
      }

      // Chegou a vez do jogador humano.
      break;
    }

    if (atual !== mesa) {
      setMesa(atual);
    }
  }, [mesa]);

  // Efeitos sonoros ao distribuir cartas e concluir uma mão.
  useEffect(() => {
    if (!mesa || !somAtivo) return;

    const quantidade = mesa.rodada.cartasVisiveis.length;

    if (quantidade > cartasAnteriores.current) {
      const novas = quantidade - cartasAnteriores.current;

      for (let i = 0; i < novas; i++) {
        window.setTimeout(() => tocarSom("carta"), i * 150);
      }
    }

    cartasAnteriores.current = quantidade;

    if (mesa.apostas.status === "finalizada") {
      const vencedor = mesa.apostas.vencedor ?? "empate";

      if (resultadoAnterior.current !== vencedor) {
        resultadoAnterior.current = vencedor;

        if (vencedor === "jogador3") {
          tocarSom("vitoria");
        } else {
          tocarSom("derrota");
        }
      }
    }
  }, [mesa, somAtivo]);

  function jogar(acao: AcaoMultiplayer) {
    if (!mesa) return;

    const sons: Record<AcaoMultiplayer, TipoSom> = {
      CHECK: "check",
      CALL: "call",
      RAISE: "raise",
      FOLD: "fold",
      ALL_IN: "allin",
    };

    tocarSom(sons[acao]);

    const valor = acao === "RAISE" ? 100 : 0;

    setMesa(executarAcaoHumano(mesa, acao, valor));
  }

  function novaPartida() {
    if (!mesa) return;

    if (mesa.apostas.jogadores.jogador3.fichas <= 0) {
      return;
    }

    const nova = iniciarNovaMao(mesa);

    if (nova) {
      cartasAnteriores.current = 0;
      resultadoAnterior.current = null;
      setMesa(nova);
      tocarSom("carta");
    }
  }

  if (!mesa) {
    return (
      <main className="loading-screen">
        <div className="loading-symbol">♠</div>
        <p>Preparando o cassino...</p>
      </main>
    );
  }

  const apostas = mesa.apostas;
  const humano = apostas.jogadores.jogador3;
  const cartasVisiveis = mesa.rodada.cartasVisiveis;
  const finalizada = apostas.status === "finalizada";
  const semFichas = humano.fichas <= 0;
  const minhaVez =
    apostas.status === "jogando" &&
    apostas.turno === "jogador3";

  const falta = Math.max(
    0,
    apostas.apostaAtual - humano.aposta
  );

  const mostrarCartas = mesa.rodada.rodada === "SHOWDOWN";

  const bots = IDS_BOTS.map((id) => ({
    id,
    jogador: apostas.jogadores[id],
    cartas: mesa.cartasJogadores[id],
  }));

  return (
    <main className="casino-page">
      <header className="casino-header">
        <div className="brand">
          <div className="brand-icon">♠</div>
          <div>
            <h1>
              POKER <span>AI</span>
            </h1>
            <p>TEXAS HOLD'EM MULTIPLAYER</p>
          </div>
        </div>

        <div className="header-controls">
          <ApoioPoker showTerms={false} />
          <button
            type="button"
            className="sound-toggle"
            onClick={alternarSom}
            aria-label={somAtivo ? "Desativar som" : "Ativar som"}
          >
            {somAtivo ? "🔊 SOM" : "🔇 MUDO"}
          </button>

          <button
            type="button"
            className="sound-toggle"
            onClick={() => router.push("/modos")}
          >
            ↩ VOLTAR AO LOBBY
          </button>

          <button
            type="button"
            className="sound-toggle"
            onClick={sair}
          >
            🚪 SAIR
          </button>

          <div className="balance-box">
            <span>SEU SALDO</span>
            <strong>
              🪙 {humano.fichas.toLocaleString("pt-BR")}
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

                <div
                  className="opponents-row"
                  style={{
                    display: "flex",
                    justifyContent: "space-around",
                    alignItems: "flex-start",
                    flexWrap: "wrap",
                    gap: "12px",
                    width: "100%",
                    padding: "12px 4px",
                  }}
                >
                  {bots.map(({ id, jogador, cartas }) => (
                    <div
                      className="opponent-seat"
                      key={id}
                      style={{
                        position: "relative",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        minWidth: "105px",
                        flex: "1 1 28%",
                      }}
                    >
                      <div className="seat-avatar">
                        {jogador.avatar}
                      </div>

                      <div className="seat-info">
                        <span>
                          {id === "botMaster" ? "CHEFE DA MESA" : "ADVERSÁRIO"}
                        </span>
                        <strong>{jogador.nome}</strong>
                        <small>
                          {jogador.fichas.toLocaleString("pt-BR")} fichas
                        </small>
                        {jogador.allIn && <small>ALL-IN</small>}
                        {jogador.desistiu && <small>FOLD</small>}
                        {apostas.turno === id && (
                          <small>VEZ DE JOGAR</small>
                        )}
                        {apostas.dealer === id && <small>DEALER</small>}
                      </div>

                      <div className="opponent-cards">
                        {cartas.map((carta, i) => (
                          <CartaVisual
                            key={`${id}-${i}`}
                            carta={mostrarCartas ? carta : undefined}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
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
                    {mesa.rodada.rodada}
                  </div>

                  <div className="community-cards">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <CartaVisual
                        key={i}
                        carta={cartasVisiveis[i]}
                      />
                    ))}
                  </div>
                </div>

                <div className="player-seat">
                  <div className="player-cards">
                    {mesa.cartasJogadores.jogador3.map((carta, i) => (
                      <CartaVisual key={i} carta={carta} />
                    ))}
                  </div>

                  <div className="player-profile">
                    <div className="seat-avatar player-avatar">👤</div>

                    <div className="seat-info">
                      <span>JOGADOR</span>
                      <strong>Você</strong>
                      <small>
                        {humano.fichas.toLocaleString("pt-BR")} fichas
                      </small>
                      {humano.allIn && <small>ALL-IN</small>}
                      {humano.desistiu && <small>FOLD</small>}
                      {apostas.dealer === "jogador3" && (
                        <small>DEALER</small>
                      )}
                      {minhaVez && <small>SUA VEZ</small>}
                    </div>

                    <Fichas quantidade={humano.fichas} />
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
              ? "Fim de jogo! Você ficou sem fichas."
              : apostas.mensagem}
          </p>

          <div className="game-stats">
            <span>RODADA: {mesa.rodada.rodada}</span>
            <span>APOSTA ATUAL: {apostas.apostaAtual}</span>
            <span>SUA APOSTA: {humano.aposta}</span>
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
                disabled={!minhaVez || falta > 0 || humano.allIn}
                className="action-button check-button"
              >
                <span>✓</span> CHECK
              </button>

              <button
                onClick={() => jogar("CALL")}
                disabled={!minhaVez || falta === 0 || humano.allIn}
                className="action-button call-button"
              >
                <span>🪙</span> CALL {falta > 0 ? falta : ""}
              </button>

              <button
                onClick={() => jogar("RAISE")}
                disabled={
                  !minhaVez ||
                  humano.allIn ||
                  humano.fichas <= falta + 100
                }
                className="action-button raise-button"
              >
                <span>⬆</span> RAISE 100
              </button>

              <button
                onClick={() => jogar("ALL_IN")}
                disabled={!minhaVez || humano.fichas <= 0 || humano.allIn}
                className="action-button raise-button"
              >
                <span>🔥</span> ALL-IN
              </button>

              <button
                onClick={() => jogar("FOLD")}
                disabled={!minhaVez}
                className="action-button fold-button"
              >
                <span>✕</span> FOLD
              </button>
            </div>
          </section>
        )}

        {finalizada && (
          <button
            onClick={novaPartida}
            disabled={semFichas}
            className="next-round-button"
          >
            {semFichas
              ? "FIM DE JOGO — SEM FICHAS"
              : "♠ NOVA MÃO"}
          </button>
        )}
      </section>

      <footer className="casino-footer">
        ♠ POKER AI © 2026 — TEXAS HOLD'EM ♠
      </footer>
    </main>
  );
}
