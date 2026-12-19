import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";

export async function POST(request: Request) {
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

    const { data, error } = await admin.rpc(
      "criar_mesa_multiplayer",
      {
        p_usuario_id: auth.user.id,
      }
    );

    if (error) {
      console.error("Erro ao criar mesa multiplayer:", error);

      if (error.message.includes("Limite de 4 mesas abertas")) {
        return NextResponse.json(
          { erro: "Limite de 4 mesas abertas atingido." },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { erro: "Não foi possível criar a mesa." },
        { status: 400 }
      );
    }

    const resultado = Array.isArray(data) ? data[0] : null;

    if (
      !resultado?.mesa_id ||
      !resultado?.participante_id
    ) {
      throw new Error("Retorno inválido da criação da mesa.");
    }

    return NextResponse.json(
      {
        sucesso: true,
        mesaId: resultado.mesa_id,
        participanteId: resultado.participante_id,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Erro na API de criação de mesa:", error);

    return NextResponse.json(
      { erro: "Erro interno ao criar a mesa." },
      { status: 500 }
    );
  }
}
