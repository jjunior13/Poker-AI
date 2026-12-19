"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Carta = { valor: number; naipe: string };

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
  finalizada: boolean;
  rodadaConcluida: boolean;
};

type Dados = {
  mesa: { status: string; mao_atual: number };
  meuParticipanteId: string;
  estado: Estado | null;
};

function nomeCarta(carta: Carta) {
  const valores: Record<number, string> = {
    11: "J", 12: "Q", 13: "K", 14: "A",
  };
  return `${valores[carta.valor] ?? carta.valor}${carta.naipe}`;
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
      setMensagem("");
    } catch (erro) {
      setMensagem(erro instanceof Error ? erro.message : "Falha de conexão.");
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
    return <main style={fundo}>Carregando mesa online...</main>;
  }

  const estado = dados?.estado;
  const eu = dados?.meuParticipanteId;
  const minhaVez = !!estado && estado.turnoId === eu && !estado.finalizada;
  const jogadorAtual = estado?.participantes.find((p) => p.id === eu);
  const devido = estado && jogadorAtual
    ? Math.max(0, estado.apostaAtual - jogadorAtual.aposta)
    : 0;

  return (
    <main style={fundo}>
      <section style={{ width: "min(950px, 100%)", margin: "0 auto" }}>
        <header style={cabecalho}>
          <div>
            <h1 style={{ color: "#f6d77e", margin: 0 }}>♠ POKER AI</h1>
            <small>MULTIPLAYER ONLINE</small>
          </div>
          <button style={botaoSecundario} onClick={() => router.push("/multiplayer")}>
            VOLTAR
          </button>
        </header>

        {mensagem && <p style={aviso}>{mensagem}</p>}

        {!estado ? (
          <section style={painel}>
            <h2>Mesa aguardando início</h2>
            <p>Os jogadores estão ocupando seus lugares.</p>
            <button
              style={botao}
              disabled={processando || (dados?.mesa.status !== "aguardando" && dados?.mesa.status !== "em_andamento")}
              onClick={() => void iniciar()}
            >
              {processando ? "AGUARDE..." : "INICIAR MÃO"}
            </button>
          </section>
        ) : (
          <>
            <div style={painel}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                <strong>MÃO {estado.mao} · {estado.rodada}</strong>
                <strong style={{ color: "#f6d77e" }}>POTE: {estado.pote}</strong>
              </div>

              <div style={mesaVisual}>
                <div style={cartas}>
                  {estado.comunitarias.length
                    ? estado.comunitarias.map((c, i) => (
                        <span key={i} style={carta}>{nomeCarta(c)}</span>
                      ))
                    : <span style={{ color: "#cbd5ce" }}>Aguardando cartas comunitárias</span>}
                </div>
                <strong style={{ color: "#ffe29a", fontSize: 19 }}>
                  {estado.pote} FICHAS
                </strong>
              </div>
            </div>

            <div style={grade}>
              {estado.participantes.map((p) => (
                <article key={p.id} style={{
                  ...painel,
                  border: p.id === estado.turnoId
                    ? "2px solid #f6d77e"
                    : "1px solid #42614c",
                }}>
                  <strong>{p.nome}{p.id === eu ? " (VOCÊ)" : ""}</strong>
                  <p style={{ margin: "7px 0", color: "#f6d77e" }}>
                    Assento {p.assento} · {p.fichas} fichas
                  </p>
                  <small>
                    {p.desistiu ? "DESISTIU" : p.allIn ? "ALL-IN" : p.id === estado.turnoId ? "VEZ DE JOGAR" : "Aguardando"}
                  </small>
                  <div style={cartas}>
                    {p.cartas.length
                      ? p.cartas.map((c, i) => <span key={i} style={carta}>{nomeCarta(c)}</span>)
                      : <span style={{ color: "#9eafa3" }}>🂠 🂠</span>}
                  </div>
                </article>
              ))}
            </div>

            {minhaVez && (
              <section style={painel}>
                <h3 style={{ color: "#f6d77e", marginTop: 0 }}>Sua vez de jogar</h3>
                <p>Para pagar: {devido} fichas</p>
                <div style={botoes}>
                  {devido === 0 ? (
                    <button style={botao} disabled={processando} onClick={() => void jogar("CHECK")}>CHECK</button>
                  ) : (
                    <button style={botao} disabled={processando} onClick={() => void jogar("CALL")}>CALL {devido}</button>
                  )}
                  <button style={botao} disabled={processando} onClick={() => void jogar("FOLD")}>FOLD</button>
                  <button style={botao} disabled={processando} onClick={() => void jogar("ALL_IN")}>ALL-IN</button>
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
                  <input
                    type="number"
                    min={estado.apostaAtual + estado.aumentoMinimo}
                    value={aumento}
                    onChange={(e) => setAumento(e.target.value)}
                    style={campo}
                  />
                  <button
                    style={botao}
                    disabled={processando || !Number.isSafeInteger(Number(aumento))}
                    onClick={() => void jogar("RAISE")}
                  >
                    AUMENTAR
                  </button>
                </div>
              </section>
            )}

            {estado.finalizada && (
              <section style={painel}>
                <h3 style={{ color: "#f6d77e" }}>Mão finalizada</h3>
                <button style={botao} disabled={processando} onClick={() => void iniciar()}>
                  PRÓXIMA MÃO
                </button>
              </section>
            )}

            {!minhaVez && !estado.finalizada && (
              <p style={{ textAlign: "center", color: "#f6d77e" }}>
                {estado.turnoId ? "Aguardando a jogada do próximo participante..." : "Aguardando avanço da rodada..."}
              </p>
            )}
          </>
        )}
        <p style={{ textAlign: "center", color: "#9eafa3", fontSize: 12 }}>
          Fichas virtuais gratuitas, sem valor monetário e sem resgate.
        </p>
      </section>
    </main>
  );
}

const fundo: React.CSSProperties = {
  minHeight: "100dvh", background: "#080d0b", color: "#fff",
  padding: "16px 12px", fontFamily: "Arial, sans-serif",
};

const cabecalho: React.CSSProperties = {
  display: "flex", justifyContent: "space-between",
  alignItems: "center", marginBottom: 20,
};

const painel: React.CSSProperties = {
  background: "#14251c", border: "1px solid #42614c",
  borderRadius: 13, padding: 15, marginBottom: 14,
};

const mesaVisual: React.CSSProperties = {
  minHeight: 150, marginTop: 16, border: "5px solid #a8793e",
  borderRadius: "45% / 35%", background: "radial-gradient(ellipse, #138456, #03482d)",
  display: "flex", flexDirection: "column", justifyContent: "center",
  alignItems: "center", gap: 16, padding: 16,
};

const cartas: React.CSSProperties = {
  display: "flex", justifyContent: "center", gap: 7, flexWrap: "wrap",
  marginTop: 12,
};

const carta: React.CSSProperties = {
  background: "#fff", color: "#172016", borderRadius: 6,
  padding: "9px 8px", fontWeight: 900, minWidth: 28, textAlign: "center",
};

const grade: React.CSSProperties = {
  display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
  gap: 10,
};

const botao: React.CSSProperties = {
  background: "#d5ad62", color: "#172016", border: 0,
  borderRadius: 8, padding: "12px 15px", fontWeight: 900,
  cursor: "pointer",
};

const botaoSecundario: React.CSSProperties = {
  background: "#20352a", color: "#f6d77e",
  border: "1px solid #657c69", borderRadius: 8,
  padding: "10px 13px",
};

const botoes: React.CSSProperties = {
  display: "flex", flexWrap: "wrap", gap: 9,
};

const campo: React.CSSProperties = {
  width: 110, padding: 10, borderRadius: 8,
  border: "1px solid #b9934e", background: "#08150e",
  color: "#fff", fontSize: 16,
};

const aviso: React.CSSProperties = {
  color: "#ffb0a8", background: "#351c19",
  borderRadius: 8, padding: 12,
};
