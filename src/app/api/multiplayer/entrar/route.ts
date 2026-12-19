import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getUser();

    if (!auth.user) {
      return NextResponse.json({ erro: "Autenticação necessária." }, { status: 401 });
    }

    const body = await request.json();
    const mesaId = body.mesaId;

    if (
      typeof mesaId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(mesaId)
    ) {
      return NextResponse.json({ erro: "Mesa inválida." }, { status: 400 });
    }

    const admin = createAdminClient();

    const { data, error } = await admin.rpc("entrar_mesa_multiplayer", {
      p_mesa_id: mesaId,
      p_usuario_id: auth.user.id,
    });

    if (error) {
      return NextResponse.json(
        { erro: error.message || "Não foi possível entrar na mesa." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      sucesso: true,
      participanteId: data,
      mesaId,
    });
  } catch (error) {
    console.error("Erro ao entrar na mesa:", error);
    return NextResponse.json({ erro: "Falha ao entrar na mesa." }, { status: 500 });
  }
}
