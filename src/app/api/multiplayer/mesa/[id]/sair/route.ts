import { NextResponse } from "next/server";
import {
  desistirParticipanteOnline,
  avancarRodadaOnline,
  finalizarShowdownOnline,
  type EstadoOnline,
} from "@/lib/motor-online";
import { processarBotsOnline } from "@/lib/processar-bots-online";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    request.headers.get("cookie");
    const { id } = await params;

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      return NextResponse.json({ erro: "Mesa inválida." }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: auth, error: authError } = await supabase.auth.getUser();

    if (authError || !auth.user) {
      return NextResponse.json({ erro: "Autenticação necessária." }, { status: 401 });
    }

    const admin = createAdminClient();

    const { data: participante, error: participanteErro } = await admin
      .from("mesa_participantes")
      .select("id")
      .eq("mesa_id", id)
      .eq("usuario_id", auth.user.id)
      .eq("tipo", "humano")
      .eq("status", "ativo")
      .maybeSingle();

    if (participanteErro) throw participanteErro;

    if (!participante) {
      return NextResponse.json({ erro: "Você não possui assento ativo." }, { status: 403 });
    }

    const { data: mesa, error: mesaErro } = await admin
      .from("mesas")
      .select("status,mao_atual,versao")
      .eq("id", id)
      .maybeSingle();

    if (mesaErro) throw mesaErro;
    if (!mesa) {
      return NextResponse.json({ erro: "Mesa não encontrada." }, { status: 404 });
    }

    if (mesa.status === "em_andamento") {
      const { data: privado, error: privadoErro } = await admin
        .from("mesa_estado_privado")
        .select("estado,versao")
        .eq("mesa_id", id)
        .maybeSingle();

      if (privadoErro) throw privadoErro;

      if (!privado?.estado || typeof privado.estado !== "object") {
        throw new Error("Estado da partida indisponível.");
      }

      const versao = Number(mesa.versao);
      const versaoPrivada = Number(privado.versao);
      const estadoAnterior = privado.estado as EstadoOnline;

      if (
        !Number.isSafeInteger(versao) ||
        versao !== versaoPrivada ||
        Number(mesa.mao_atual) !== Number(estadoAnterior.mao)
      ) {
        return NextResponse.json(
          { erro: "A partida foi atualizada. Atualize a tela antes de sair." },
          { status: 409 }
        );
      }

      let estado = desistirParticipanteOnline({
        estado: estadoAnterior,
        participanteId: participante.id,
      });

      if (!estado.finalizada && estado.rodadaConcluida) {
        if (estado.rodada === "SHOWDOWN") {
          estado = finalizarShowdownOnline(estado);
        } else {
          estado = avancarRodadaOnline(estado);

          if (estado.rodada === "SHOWDOWN" && !estado.finalizada) {
            estado = finalizarShowdownOnline(estado);
          }
        }
      }

      if (!estado.finalizada) {
        estado = processarBotsOnline(estado).estado;
      }

      const { data: salvo, error: salvarErro } = await admin.rpc(
        "salvar_estado_online_v2",
        {
          p_mesa_id: id,
          p_usuario_id: auth.user.id,
          p_versao_esperada: versao,
          p_mao_numero: estado.mao,
          p_estado: estado,
          p_evento: "jogador_saiu",
          p_participante_id: participante.id,
          p_detalhes: {
            participante_id: participante.id,
            rodada: estado.rodada,
            finalizada: estado.finalizada,
          },
          p_nova_mao: false,
        }
      );

      if (salvarErro) {
        console.error("Erro ao registrar saída:", salvarErro);
        return NextResponse.json(
          { erro: "A saída não foi confirmada. Atualize a mesa." },
          { status: 409 }
        );
      }

      if (!(salvo as { sucesso?: boolean } | null)?.sucesso) {
        return NextResponse.json(
          { erro: "O banco não confirmou a saída." },
          { status: 409 }
        );
      }
    } else {
      const { error: sairError } = await admin
        .from("mesa_participantes")
        .update({ status: "saiu" })
        .eq("id", participante.id)
        .eq("mesa_id", id)
        .eq("usuario_id", auth.user.id)
        .eq("status", "ativo");

      if (sairError) throw sairError;
    }

    const limite = new Date(Date.now() - 60_000).toISOString();

    const { data: restantes, error: restantesError } = await admin
      .from("mesa_participantes")
      .select("id")
      .eq("mesa_id", id)
      .eq("tipo", "humano")
      .eq("status", "ativo")
      .gte("ultima_atividade", limite);

    if (restantesError) throw restantesError;

    if (!restantes || restantes.length === 0) {
      const { error: mesaEncerradaErro } = await admin
        .from("mesas")
        .update({
          status: "encerrada",
          atualizada_em: new Date().toISOString(),
        })
        .eq("id", id);

      if (mesaEncerradaErro) throw mesaEncerradaErro;

      const { error: participantesErro } = await admin
        .from("mesa_participantes")
        .update({ status: "saiu" })
        .eq("mesa_id", id)
        .neq("status", "saiu");

      if (participantesErro) throw participantesErro;
    }

    return NextResponse.json({ sucesso: true });
  } catch (error) {
    console.error("Erro ao sair da mesa:", error);
    return NextResponse.json(
      { erro: "Não foi possível sair da mesa." },
      { status: 500 }
    );
  }
}
