"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

type Mesa = {
  id: string;
  status: string;
  mao_atual: number;
  jogadores: number;
  capacidade: number;
  vagas: number;
};

export default function Lobby() {
  const router = useRouter();

  async function sair() {
    const supabase = createClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      setMensagem("Não foi possível sair da conta.");
      return;
    }

    router.replace("/");
    router.refresh();
  }
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [processando, setProcessando] = useState(false);
  const [mensagem, setMensagem] = useState("");

  const carregarMesas = useCallback(async () => {
    try {
      const resposta = await fetch("/api/multiplayer/listar", {
        cache: "no-store",
      });
      const dados = await resposta.json();

      if (!resposta.ok) throw new Error(dados.erro || "Erro ao listar mesas.");

      setMesas(Array.isArray(dados.mesas) ? dados.mesas : []);
    } catch (erro) {
      setMensagem(erro instanceof Error ? erro.message : "Erro ao carregar mesas.");
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregarMesas();
  }, [carregarMesas]);

  async function criarMesa() {
    setProcessando(true);
    setMensagem("");

    try {
      const resposta = await fetch("/api/multiplayer/criar", {
        method: "POST",
      });
      const dados = await resposta.json();

      if (!resposta.ok) throw new Error(dados.erro || "Não foi possível criar a mesa.");

      router.push(`/multiplayer/mesa/${dados.mesaId}`);
    } catch (erro) {
      setMensagem(erro instanceof Error ? erro.message : "Erro ao criar mesa.");
    } finally {
      setProcessando(false);
    }
  }

  async function entrarMesa(mesaId: string) {
    setProcessando(true);
    setMensagem("");

    try {
      const resposta = await fetch("/api/multiplayer/entrar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mesaId }),
      });
      const dados = await resposta.json();

      if (!resposta.ok) throw new Error(dados.erro || "Não foi possível entrar.");

      router.push(`/multiplayer/mesa/${mesaId}`);
    } catch (erro) {
      setMensagem(erro instanceof Error ? erro.message : "Erro ao entrar na mesa.");
      await carregarMesas();
    } finally {
      setProcessando(false);
    }
  }

  return (
    <main style={{
      minHeight: "100dvh", background: "#080d0b", color: "#fff",
      padding: "22px 14px", fontFamily: "Arial, sans-serif",
    }}>
      <section style={{ maxWidth: 760, margin: "0 auto" }}>
        <header style={{
          display: "flex", justifyContent: "space-between",
          alignItems: "center", gap: 12, marginBottom: 28,
        }}>
          <div>
            <h1 style={{ color: "#f6d77e", margin: 0 }}>♠ POKER AI</h1>
            <small style={{ color: "#b9c5bd" }}>MULTIPLAYER ONLINE</small>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button onClick={() => router.push("/mesa")} style={botaoSecundario}>
              Jogo local
            </button>
            <button onClick={sair} style={botaoSecundario}>
              🚪 SAIR
            </button>
          </div>
        </header>

        <section style={{
          background: "#14251c", border: "1px solid #b9934e",
          borderRadius: 16, padding: 20, marginBottom: 22,
        }}>
          <h2 style={{ color: "#f6d77e", marginTop: 0 }}>Mesas gratuitas</h2>
          <p style={{ color: "#d0d9d2", lineHeight: 1.5 }}>
            Comece com 1.000 fichas virtuais. Fichas sem valor monetário e sem resgate.
          </p>
          <button
            onClick={criarMesa}
            disabled={processando}
            style={botaoPrincipal}
          >
            {processando ? "AGUARDE..." : "+ CRIAR MESA"}
          </button>
        </section>

        <div style={{
          display: "flex", justifyContent: "space-between",
          alignItems: "center", marginBottom: 12,
        }}>
          <h2 style={{ margin: 0, fontSize: 19 }}>Mesas disponíveis</h2>
          <button onClick={() => void carregarMesas()} style={botaoSecundario}>
            Atualizar
          </button>
        </div>

        {mensagem && (
          <p style={{ color: "#ffb0a8", background: "#351c19", padding: 12, borderRadius: 8 }}>
            {mensagem}
          </p>
        )}

        {carregando ? (
          <p style={{ color: "#cbd5ce" }}>Carregando mesas...</p>
        ) : mesas.length === 0 ? (
          <p style={{
            color: "#b9c5bd", background: "#142019",
            padding: 18, borderRadius: 12,
          }}>
            Nenhuma mesa disponível. Crie uma e comece a jogar!
          </p>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {mesas.map((mesa) => (
              <article key={mesa.id} style={{
                background: "#142019", border: "1px solid #365341",
                borderRadius: 12, padding: 16,
                display: "flex", justifyContent: "space-between",
                alignItems: "center", gap: 12,
              }}>
                <div>
                  <strong style={{ color: "#f6d77e" }}>
                    Mesa {mesa.id.slice(0, 8)}
                  </strong>
                  <p style={{ margin: "7px 0 0", color: "#cbd5ce", fontSize: 13 }}>
                    {mesa.jogadores}/{mesa.capacidade} jogadores · {mesa.vagas} vagas
                  </p>
                  <small style={{ color: "#9eafa3" }}>
                    {mesa.status === "aguardando" ? "Aguardando jogadores" : "Em andamento"}
                  </small>
                </div>
                <button
                  disabled={processando}
                  onClick={() => void entrarMesa(mesa.id)}
                  style={botaoPrincipal}
                >
                  ENTRAR
                </button>
              </article>
            ))}
          </div>
        )}

        <footer style={{
          marginTop: 32, textAlign: "center",
          color: "#89978e", fontSize: 12,
        }}>
          Apoio voluntário não oferece fichas, vantagens ou prêmios.
        </footer>
      </section>
    </main>
  );
}

const botaoPrincipal: React.CSSProperties = {
  background: "#d5ad62", color: "#172016", border: 0,
  borderRadius: 9, padding: "12px 17px", fontWeight: 900,
  cursor: "pointer",
};

const botaoSecundario: React.CSSProperties = {
  background: "#20352a", color: "#f6d77e",
  border: "1px solid #657c69", borderRadius: 9,
  padding: "9px 12px", cursor: "pointer",
};
