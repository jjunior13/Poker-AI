
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import Jogo from "./jogo";

async function ConteudoMesa() {
  await connection();
  const supabase = await createClient();

  // Verifica a autenticação
  const {
    data: { user },
    error: erroAuth,
  } = await supabase.auth.getUser();

  if (erroAuth || !user) {
    redirect("/");
  }

  // Consulta o saldo individual
  const { data: perfil, error: erroPerfil } = await supabase
    .from("profiles")
    .select("fichas")
    .eq("id", user.id)
    .single();

  if (erroPerfil || !perfil) {
    console.error("Erro ao consultar perfil:", erroPerfil);
    throw new Error(
      "Não foi possível carregar seu saldo de fichas. Consulte os Runtime Logs."
    );
  }

  return (
    <Jogo fichasIniciais={Number(perfil.fichas)} />
  );
}

export default function MesaPage() {
  return (
    <Suspense
      fallback={
        <main style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#080d0b",
          color: "#f5d68c",
          fontSize: "18px"
        }}>
          Carregando Poker AI...
        </main>
      }
    >
      <ConteudoMesa />
    </Suspense>
  );
}

