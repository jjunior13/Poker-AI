export const instant = false;
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import Lobby from "./lobby";

export default async function MultiplayerPage() {
  await connection();

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();

  if (!auth.user) redirect("/");

  return <Lobby />;
}
