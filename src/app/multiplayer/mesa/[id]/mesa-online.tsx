"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ApoioPoker from "@/app/apoio-poker";
import { nomeCarta } from "@/lib/poker";

type Carta = { valor: number; naipe: "♠" | "♥" | "♦" | "♣" };

type Jogador = {
  id: string;
  nome: string;
  tipo: string;
  fichas: number;
  assento: number;
  cartas: Carta[];
  aposta: number;
  desistiu: boolean;
  allIn: boolean;
};

type Estado = {
  mao: number;
  rodada: string;
  participantes: Jogador[];
  comunitarias: Carta[];
  pote: number;
  apostaAtual: number;
  aumentoMinimo: number;
  turnoId: string | null;
  dealerId?: string | null;
  finalizada: boolean;
  rodadaConcluida: boolean;
};

type Dados = {
  mesa: { status: string; mao_atual: number };
  meuParticipanteId: string;
  estado: Estado | null;
};

function CartaVisual({ carta }: { carta?: Carta }) {
  const vermelha = carta?.naipe === "♥" || carta?.naipe === "♦";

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

export default function MesaOnline({ id }: { id: string }) {
  const router = useRouter();
  const [dados, setDados] = useState<Dados | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [processando, setProcessando] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [aumento, setAumento] = useState("20");

  const atualizar = useCallback(async () => {
    try {
      const resposta = await fetch(`/api/multiplayer/mesa/${id}`, {
        cache: "no-store",
      });
      const json = await resposta.json();

      if (!resposta.ok) throw new Error(json.erro || "Erro ao carregar mesa.");

      setDados(json);
    } catch (erro) {
      setMensagem(
        erro instanceof Error ? erro.message : "Falha de conexão."
      );
    } finally {
      setCarregando(false);
    }
  }, [id]);

  useEffect(() => {
    void atualizar();
    const intervalo = window.setInterval(() => void atualizar(), 2500);
    return () => window.clearInterval(intervalo);
  }, [atualizar]);

  async function iniciar() {
    setProcessando(true);
    setMensagem("");

    try {
      const resposta = await fetch(`/api/multiplayer/mesa/${id}`, {
        method: "POST",
      });
      const json = await resposta.json();

      if (!resposta.ok) throw new Error(json.erro || "Não foi possível iniciar.");

      await atualizar();
    } catch (erro) {
      setMensagem(erro instanceof Error ? erro.message : "Erro ao iniciar mão.");
      await atualizar();
    } finally {
      setProcessando(false);
    }
  }

  async function jogar(acao: string) {
    setProcessando(true);
    setMensagem("");

    try {
      const resposta = await fetch(`/api/multiplayer/mesa/${id}/acao`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao,
          valorAumento: acao === "RAISE" ? Number(aumento) : undefined,
        }),
      });

      const json = await resposta.json();

      if (!resposta.ok) throw new Error(json.erro || "Jogada não aceita.");

      await atualizar();
    } catch (erro) {
      setMensagem(erro instanceof Error ? erro.message : "Erro na jogada.");
      await atualizar();
    } finally {
      setProcessando(false);
    }
  }

  if (carregando) {
    return <main className="casino-page">Carregando mesa online...</main>;
  }

  const estado = dados?.estado;
  const eu = dados?.meuParticipanteId;
  const humano = estado?.participantes.find((p) => p.id === eu);
  const minhaVez = !!estado && !!humano &&
    estado.turnoId === eu && !estado.finalizada;
  const falta = estado && humano
    ? Math.max(0, estado.apostaAtual - humano.aposta)
    : 0;
  const semFichas = !!humano && humano.fichas <= 0;
  const adversarios = estado?.participantes
    .filter((p) => p.id !== eu)
    .sort((a, b) => a.assento - b.assento) ?? [];

  return (
    <main className="casino-page">
      <header className="casino-header">
        <div className="brand">
          <div className="brand-icon">♠</div>
          <div>
            <h1>POKER <span>AI</span></h1>
            <p>TEXAS HOLD'EM MULTIPLAYER</p>
          </div>
        </div>

        <div className="header-controls">
          <ApoioPoker />
          <button
            type="button"
            className="sound-toggle"
            onClick={() => router.push("/multiplayer")}
          >
            🚪 SAIR
          </button>
          <div className="balance-box">
            <span>SEU SALDO</span>
            <strong>
              🪙 {(humano?.fichas ?? 0).toLocaleString("pt-BR")}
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

                <div className="opponents-row">
                  {adversarios.map((jogador) => (
                    <div className="opponent-seat" key={jogador.id}>
                      <div className="seat-avatar">
                        {jogador.tipo === "bot" ? "🤖" : "👤"}
                      </div>
                      <div className="seat-info">
                        <span>
                          {jogador.tipo === "bot"
                            ? "CHEFE DA MESA"
                            : "ADVERSÁRIO"}
                        </span>
                        <strong>{jogador.nome}</strong>
                        <small>
                          {jogador.fichas.toLocaleString("pt-BR")} fichas
                        </small>
                        {jogador.allIn && <small>ALL-IN</small>}
                        {jogador.desistiu && <small>FOLD</small>}
                        {estado?.turnoId === jogador.id && (
                          <small>VEZ DE JOGAR</small>
                        )}
                        {estado?.dealerId === jogador.id && (
                          <small>DEALER</small>
                        )}
                      </div>
                      <div className="opponent-cards">
                        {[0, 1].map((i) => (
                          <CartaVisual
                            key={`${jogador.id}-${i}`}
                            carta={jogador.cartas?.[i]}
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
                      🪙 {(estado?.pote ?? 0).toLocaleString("pt-BR")}
                    </strong>
                    <div className="pot-chips">
                      <i className="chip chip-red" />
                      <i className="chip chip-blue" />
                      <i className="chip chip-black" />
                    </div>
                  </div>

                  <div className="round-label">
                    {estado?.rodada ?? "AGUARDANDO INÍCIO"}
                  </div>

                  <div className="community-cards">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <CartaVisual
                        key={i}
                        carta={estado?.comunitarias[i]}
                      />
                    ))}
                  </div>
                </div>

                <div className="player-seat">
                  <div className="player-cards">
                    {(humano?.cartas ?? []).map((carta, i) => (
                      <CartaVisual key={i} carta={carta} />
                    ))}
                  </div>

                  <div className="player-profile">
                    <div className="seat-avatar player-avatar">👤</div>
                    <div className="seat-info">
                      <span>JOGADOR</span>
                      <strong>Você</strong>
                      <small>
                        {(humano?.fichas ?? 0).toLocaleString("pt-BR")} fichas
                      </small>
                      {humano?.allIn && <small>ALL-IN</small>}
                      {humano?.desistiu && <small>FOLD</small>}
                      {estado?.dealerId === eu && <small>DEALER</small>}
                      {minhaVez && <small>SUA VEZ</small>}
                    </div>
                    <Fichas quantidade={humano?.fichas ?? 0} />
                  </div>
                </div>

                <div className="table-watermark">TEXAS HOLD'EM</div>
              </div>
            </div>
          </div>
        </div>

        <div className="game-message">
          <div className="message-indicator" />
          <p>
            {mensagem ||
              (semFichas
                ? "Fim de jogo! Você ficou sem fichas."
                : !estado
                  ? "Mesa pronta. Aguardando início da mão."
                  : minhaVez
                    ? "Sua vez de jogar!"
                    : estado.finalizada
                      ? "Mão finalizada."
                      : "Aguardando a jogada do próximo participante...")}
          </p>
          <div className="game-stats">
            <span>RODADA: {estado?.rodada ?? "AGUARDANDO"}</span>
            <span>APOSTA ATUAL: {estado?.apostaAtual ?? 0}</span>
            <span>SUA APOSTA: {humano?.aposta ?? 0}</span>
          </div>
        </div>

        {!estado && (
          <button
            onClick={() => void iniciar()}
            disabled={processando}
            className="next-round-button"
          >
            {processando ? "AGUARDE..." : "♠ INICIAR MÃO"}
          </button>
        )}

        {estado && !estado.finalizada && (
          <section className="action-panel">
            <div className="action-heading">
              <span>♠</span> SUAS AÇÕES <span>♠</span>
            </div>

            <div className="action-grid">
              <button
                onClick={() => void jogar("CHECK")}
                disabled={!minhaVez || falta > 0 || !!humano?.allIn || processando}
                className="action-button check-button"
              >
                <span>✓</span> CHECK
              </button>

              <button
                onClick={() => void jogar("CALL")}
                disabled={!minhaVez || falta === 0 || !!humano?.allIn || processando}
                className="action-button call-button"
              >
                <span>🪙</span> CALL {falta > 0 ? falta : ""}
              </button>

              <button
                onClick={() => void jogar("RAISE")}
                disabled={
                  !minhaVez ||
                  !!humano?.allIn ||
                  processando ||
                  !Number.isSafeInteger(Number(aumento)) ||
                  Number(aumento) < estado.apostaAtual + estado.aumentoMinimo
                }
                className="action-button raise-button"
              >
                <span>⬆</span> RAISE {aumento}
              </button>

              <button
                onClick={() => void jogar("ALL_IN")}
                disabled={!minhaVez || !humano || humano.fichas <= 0 || !!humano.allIn || processando}
                className="action-button raise-button"
              >
                <span>🔥</span> ALL-IN
              </button>

              <button
                onClick={() => void jogar("FOLD")}
                disabled={!minhaVez || processando}
                className="action-button fold-button"
              >
                <span>✕</span> FOLD
              </button>
            </div>

            <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 12 }}>
              <input
                type="number"
                min={estado.apostaAtual + estado.aumentoMinimo}
                value={aumento}
                onChange={(e) => setAumento(e.target.value)}
                aria-label="Valor do aumento"
              />
            </div>
          </section>
        )}

        {estado?.finalizada && (
          <button
            onClick={() => void iniciar()}
            disabled={processando || semFichas}
            className="next-round-button"
          >
            {processando ? "AGUARDE..." : "♠ PRÓXIMA MÃO"}
          </button>
        )}
      </section>

      <footer className="casino-footer">
        ♠ POKER AI © 2026 — TEXAS HOLD'EM ♠
      </footer>
    </main>
  );
}
