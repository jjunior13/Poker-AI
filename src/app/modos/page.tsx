export const instant = false;
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";

export default async function ModosPage() {
  await connection();

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/");

  return (
    <main style={{
      minHeight: "100dvh",
      background: "#07130f",
      color: "#fff",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: 20,
      gap: 22
    }}>
      <h1 style={{ fontSize: 30, margin: 0 }}>
        POKER <span style={{ color: "#36c982" }}>AI</span>
      </h1>
      <p style={{ color: "#b8c8bf", margin: 0 }}>
        Escolha como deseja jogar
      </p>

      <a href="/mesa" style={card}>
        <strong>♠ JOGO DEMO</strong>
        <span>Jogue localmente contra os bots.</span>
      </a>

      <a href="/multiplayer" style={card}>
        <strong>🌐 MULTIPLAYER ONLINE</strong>
        <span>Jogue online com outros jogadores e fichas virtuais grátis.</span>
      </a>

      <p style={{ color: "#91a69a", fontSize: 12, textAlign: "center" }}>
        1.000 fichas virtuais grátis. Sem valor monetário e sem resgate.
      </p>
    </main>
  );
}

const card = {
  width: "100%",
  maxWidth: 420,
  boxSizing: "border-box" as const,
  padding: 24,
  border: "1px solid #286548",
  borderRadius: 14,
  background: "#10251b",
  color: "#fff",
  textDecoration: "none",
  display: "flex",
  flexDirection: "column" as const,
  gap: 10,
  fontSize: 18
};
