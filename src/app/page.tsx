
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import ApoioPoker from "@/app/apoio-poker";

export default function Home() {
  const router = useRouter();
  const supabase = createClient();

  const [modo, setModo] = useState<"login" | "cadastro">("login");
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [carregando, setCarregando] = useState(false);

  async function entrar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMensagem("");
    setCarregando(true);

    try {
      if (modo === "cadastro") {
        const { error } = await supabase.auth.signUp({
          email,
          password: senha,
          options: {
            data: {
              nome,
              telefone,
            },
          },
        });

        if (error) throw error;

        const { data: { session } } =
          await supabase.auth.getSession();

        if (session) {
          router.replace("/modos");
          router.refresh();
        } else {
          setMensagem(
            "Conta criada. Entre com seu e-mail e senha."
          );
          setModo("login");
        }
      } else {
        const { error } =
          await supabase.auth.signInWithPassword({
            email,
            password: senha,
          });

        if (error) throw error;

        router.replace("/modos");
        router.refresh();
      }
    } catch (erro) {
      setMensagem(
        erro instanceof Error
          ? erro.message
          : "Não foi possível realizar a operação."
      );
    } finally {
      setCarregando(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-logo">♠</div>

        <h1>POKER <span>AI</span></h1>
        <p className="auth-subtitle">TEXAS HOLD'EM</p>

        <div className="auth-tabs">
          <button
            type="button"
            className={modo === "login" ? "active" : ""}
            onClick={() => {
              setModo("login");
              setMensagem("");
            }}
          >
            ENTRAR
          </button>

          <button
            type="button"
            className={modo === "cadastro" ? "active" : ""}
            onClick={() => {
              setModo("cadastro");
              setMensagem("");
            }}
          >
            CADASTRAR
          </button>
        </div>

        <form onSubmit={entrar}>
          {modo === "cadastro" && (
            <>
              <label>Nome completo</label>
              <input
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Seu nome"
                required
              />

              <label>Telefone</label>
              <input
                type="tel"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                placeholder="(00) 00000-0000"
                required
              />
            </>
          )}

          <label>E-mail</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="seu@email.com"
            required
          />

          <label>Senha</label>
          <input
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            placeholder="Sua senha"
            minLength={6}
            required
          />

          {mensagem && (
            <div className="auth-message">
              {mensagem}
            </div>
          )}

          <button
            type="submit"
            className="auth-submit"
            disabled={carregando}
          >
            {carregando
              ? "AGUARDE..."
              : modo === "login"
                ? "ENTRAR NO POKER"
                : "CRIAR CONTA"}
          </button>
        </form>

        <ApoioPoker />

        <p className="auth-footer">
          ♠ POKER AI © 2026
        </p>
      </section>
    </main>
  );
}

