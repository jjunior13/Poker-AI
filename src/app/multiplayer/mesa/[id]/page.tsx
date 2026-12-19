export const instant = false;
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import MesaOnline from "./mesa-online";

export default async function MesaOnlinePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();

  if (!auth.user) redirect("/");

  const { id } = await params;

  return <MesaOnline id={id} />;
}
