import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";

export async function GET(request: Request) {
  try {
    request.headers.get("cookie");

    const supabase = await createClient();
    const { data: auth, error: authError } =
      await supabase.auth.getUser();

    if (authError || !auth.user) {
      return NextResponse.json(
        { erro: "Autenticação necessária." },
        { status: 401 }
      );
    }

    const admin = createAdminClient();

    const { data: mesas, error: mesasError } = await admin
      .from("mesas")
      .select("id, status, max_humanos, mao_atual, criada_em")
      .in("status", ["aguardando", "em_andamento"])
      .order("criada_em", { ascending: true });

    if (mesasError) {
      throw mesasError;
    }

    const ids = (mesas ?? []).map((mesa) => mesa.id);

    if (ids.length === 0) {
      return NextResponse.json({
        sucesso: true,
        mesas: [],
      });
    }

    const { data: participantes, error: participantesError } =
      await admin
        .from("mesa_participantes")
        .select("mesa_id, tipo, status")
        .in("mesa_id", ids)
        .eq("tipo", "humano")
        .neq("status", "saiu");

    if (participantesError) {
      throw participantesError;
    }

    const mesasDisponiveis = (mesas ?? [])
      .map((mesa) => {
        const totalHumanos = (participantes ?? []).filter(
          (participante) => participante.mesa_id === mesa.id
        ).length;

        return {
          id: mesa.id,
          status: mesa.status,
          maoAtual: mesa.mao_atual,
          jogadores: totalHumanos,
          capacidade: mesa.max_humanos,
          vagas: Math.max(0, mesa.max_humanos - totalHumanos),
        };
      })
      .filter((mesa) => mesa.vagas > 0);

    return NextResponse.json({
      sucesso: true,
      mesas: mesasDisponiveis,
    });
  } catch (error) {
    console.error("Erro ao listar mesas multiplayer:", error);

    return NextResponse.json(
      { erro: "Não foi possível listar as mesas." },
      { status: 500 }
    );
  }
}
