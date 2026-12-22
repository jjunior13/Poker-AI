import { NextResponse } from "next/server";
import {
  executarAcaoOnline,
  avancarRodadaOnline,
  finalizarShowdownOnline,
  type EstadoOnline,
  type AcaoOnline,
} from "@/lib/motor-online";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { processarBotsOnline } from "@/lib/processar-bots-online";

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

    const body = await request.json();
    const acoes: AcaoOnline[] = ["FOLD", "CHECK", "CALL", "RAISE", "ALL_IN"];

    if (!acoes.includes(body.acao)) {
      return NextResponse.json({ erro: "Ação inválida." }, { status: 400 });
    }

    const admin = createAdminClient();

    const { data: meuParticipante, error: participanteErro } = await admin
      .from("mesa_participantes")
      .select("id")
      .eq("mesa_id", id)
      .eq("usuario_id", auth.user.id)
      .eq("tipo", "humano")
      .eq("status", "ativo")
      .maybeSingle();

    if (participanteErro) throw participanteErro;

    if (!meuParticipante) {
      return NextResponse.json({ erro: "Você não possui assento ativo." }, { status: 403 });
    }

    const { data: mesa, error: mesaErro } = await admin
      .from("mesas")
      .select("status,mao_atual,versao")
      .eq("id", id)
      .maybeSingle();

    if (mesaErro) throw mesaErro;

    if (!mesa || mesa.status !== "em_andamento") {
      return NextResponse.json({ erro: "A mesa não está em andamento." }, { status: 409 });
    }

    const { data: privado, error: privadoErro } = await admin
      .from("mesa_estado_privado")
      .select("estado,versao")
      .eq("mesa_id", id)
      .maybeSingle();

    if (privadoErro) throw privadoErro;

    if (!privado?.estado || typeof privado.estado !== "object") {
      return NextResponse.json({ erro: "Estado da partida indisponível." }, { status: 409 });
    }

    const versao = Number(mesa.versao);
    const versaoPrivada = Number(privado.versao);

    if (
      !Number.isSafeInteger(versao) ||
      versao !== versaoPrivada ||
      Number(mesa.mao_atual) !== Number((privado.estado as EstadoOnline).mao)
    ) {
      return NextResponse.json({ erro: "A partida foi atualizada. Atualize a tela." }, { status: 409 });
    }

    const estadoAnterior = privado.estado as EstadoOnline;

    if (estadoAnterior.finalizada || estadoAnterior.turnoId !== meuParticipante.id) {
      return NextResponse.json({ erro: "Não é sua vez de jogar." }, { status: 409 });
    }

    let estado = executarAcaoOnline({
      estado: estadoAnterior,
      participanteId: meuParticipante.id,
      acao: body.acao,
      valorAumento: body.acao === "RAISE" ? Number(body.valorAumento) : undefined,
    });

    let evento: string = "acao_jogador";

    if (estado.finalizada) {
      evento = "mao_finalizada";
    } else if (estado.rodadaConcluida) {
      if (estado.rodada === "SHOWDOWN") {
        estado = finalizarShowdownOnline(estado);
        evento = "mao_finalizada";
      } else {
        estado = avancarRodadaOnline(estado);
        evento = "rodada_avancada";

        if (estado.rodada === "SHOWDOWN" && !estado.finalizada) {
          estado = finalizarShowdownOnline(estado);
          evento = "mao_finalizada";
        }
      }
    }

    const resultadoBots = processarBotsOnline(estado);
    estado = resultadoBots.estado;

    if (estado.finalizada) {
      evento = "mao_finalizada";
    }

    const { data: salvo, error: salvarErro } = await admin.rpc(
      "salvar_estado_online_v2",
      {
        p_mesa_id: id,
        p_usuario_id: auth.user.id,
        p_versao_esperada: versao,
        p_mao_numero: estado.mao,
        p_estado: estado,
        p_evento: evento,
        p_participante_id: meuParticipante.id,
        p_detalhes: {
          acao: body.acao,
          participante_id: meuParticipante.id,
          rodada: estado.rodada,
          finalizada: estado.finalizada,
          acoes_bot: resultadoBots.acoes,
        },
        p_nova_mao: false,
      }
    );

    if (salvarErro) {
      console.error("Erro ao salvar jogada:", salvarErro);
      return NextResponse.json(
        { erro: "A jogada não foi confirmada. Atualize a mesa." },
        { status: 409 }
      );
    }

    const confirmacao = salvo as { sucesso?: boolean; versao?: number } | null;

    if (!confirmacao?.sucesso) {
      return NextResponse.json({ erro: "O banco não confirmou a jogada." }, { status: 409 });
    }

    const estadoPublico = {
      mao: estado.mao,
      rodada: estado.rodada,
      participantes: estado.participantes.map((p) => ({
        ...p,
        cartas: p.id === meuParticipante.id ? p.cartas : [],
      })),
      comunitarias: estado.comunitarias,
      pote: estado.pote,
      apostaAtual: estado.apostaAtual,
      aumentoMinimo: estado.aumentoMinimo,
      dealerId: estado.dealerId,
      smallBlindId: estado.smallBlindId,
      bigBlindId: estado.bigBlindId,
      turnoId: estado.turnoId,
      finalizada: estado.finalizada,
      rodadaConcluida: estado.rodadaConcluida,
    };

    return NextResponse.json({
      sucesso: true,
      versao: confirmacao.versao,
      estado: estadoPublico,
    });
  } catch (error) {
    console.error("Erro ao executar jogada online:", error);
    return NextResponse.json(
      { erro: error instanceof Error ? error.message : "Não foi possível executar a jogada." },
      { status: 400 }
    );
  }
}
