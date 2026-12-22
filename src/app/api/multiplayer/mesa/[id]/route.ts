import { NextResponse } from "next/server";
import { iniciarMaoOnline } from "@/lib/motor-online";
import { processarBotsOnline } from "@/lib/processar-bots-online";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";


export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    request.headers.get("cookie");
    const { id } = await params;

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      return NextResponse.json({ erro: "Identificador da mesa inválido." }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: auth, error: authError } = await supabase.auth.getUser();

    if (authError || !auth.user) {
      return NextResponse.json({ erro: "Autenticação necessária." }, { status: 401 });
    }

    const admin = createAdminClient();

    const { data: meuParticipante, error: participacaoError } = await admin
      .from("mesa_participantes")
      .select("id")
      .eq("mesa_id", id)
      .eq("usuario_id", auth.user.id)
      .eq("tipo", "humano")
      .eq("status", "ativo")
      .maybeSingle();

    if (participacaoError) throw participacaoError;

    if (!meuParticipante) {
      return NextResponse.json({ erro: "Você não possui assento ativo nesta mesa." }, { status: 403 });
    }

    const { error: presencaError } = await admin
      .from("mesa_participantes")
      .update({ ultima_atividade: new Date().toISOString() })
      .eq("id", meuParticipante.id);

    if (presencaError) throw presencaError;

    const { data: mesa, error: mesaError } = await admin
      .from("mesas")
      .select("id,status,max_humanos,mao_atual,versao,criada_em,atualizada_em")
      .eq("id", id)
      .maybeSingle();

    if (mesaError) throw mesaError;
    if (!mesa) {
      return NextResponse.json({ erro: "Mesa não encontrada." }, { status: 404 });
    }

    const { data: participantes, error: participantesError } = await admin
      .from("mesa_participantes")
      .select("id,tipo,bot_key,assento,nome_exibicao,fichas,status")
      .eq("mesa_id", id)
      .eq("status", "ativo")
      .order("assento", { ascending: true });

    if (participantesError) throw participantesError;

    const { data: privado, error: privadoError } = await admin
      .from("mesa_estado_privado")
      .select("estado,versao")
      .eq("mesa_id", id)
      .maybeSingle();

    if (privadoError) throw privadoError;

    const bruto = privado?.estado;
    let estadoPublico: Record<string, unknown> | null = null;

    if (
      bruto &&
      typeof bruto === "object" &&
      !Array.isArray(bruto) &&
      Number(mesa.mao_atual) > 0
    ) {
      const estado = bruto as Record<string, unknown>;
      const jogadores = Array.isArray(estado.participantes)
        ? estado.participantes
        : [];

      estadoPublico = {
        mao: estado.mao,
        rodada: estado.rodada,
        participantes: jogadores.map((item) => {
          const jogador = item as Record<string, unknown>;
          return {
            id: jogador.id,
            nome: participantes?.find(
              (atual) => atual.id === jogador.id
            )?.nome_exibicao ?? jogador.nome,
            tipo: jogador.tipo,
            fichas: jogador.fichas,
            assento: jogador.assento,
            cartas: jogador.id === meuParticipante.id &&
              Array.isArray(jogador.cartas)
                ? jogador.cartas
                : [],
            aposta: jogador.aposta,
            contribuicaoTotal: jogador.contribuicaoTotal,
            desistiu: jogador.desistiu,
            allIn: jogador.allIn,
          };
        }),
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
        resultadoMao: estado.resultadoMao,
        jogadoresAtuaram: estado.jogadoresAtuaram,
        apostasQuandoAgiram: estado.apostasQuandoAgiram,
      };
    }

    return NextResponse.json({
      sucesso: true,
      mesa,
      versao: Number(privado?.versao ?? mesa.versao),
      meuParticipanteId: meuParticipante.id,
      participantes: participantes ?? [],
      estado: estadoPublico,
    });
  } catch (error) {
    console.error("Erro ao consultar mesa multiplayer:", error);
    return NextResponse.json(
      { erro: "Não foi possível consultar a mesa." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    request.headers.get("cookie");
    const { id } = await params;

    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
    ) {
      return NextResponse.json(
        { erro: "Identificador da mesa inválido." },
        { status: 400 }
      );
    }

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

    const { data: meuParticipante, error: meuErro } =
      await admin
        .from("mesa_participantes")
        .select("id")
        .eq("mesa_id", id)
        .eq("usuario_id", auth.user.id)
        .eq("tipo", "humano")
        .eq("status", "ativo")
        .maybeSingle();

    if (meuErro) throw meuErro;

    if (!meuParticipante) {
      return NextResponse.json(
        { erro: "Você não possui assento ativo nesta mesa." },
        { status: 403 }
      );
    }

    const { data: mesa, error: mesaErro } = await admin
      .from("mesas")
      .select("id,status,mao_atual,versao")
      .eq("id", id)
      .maybeSingle();

    if (mesaErro) throw mesaErro;

    if (!mesa) {
      return NextResponse.json(
        { erro: "Mesa não encontrada." },
        { status: 404 }
      );
    }

    const { data: privado, error: privadoErro } =
      await admin
        .from("mesa_estado_privado")
        .select("estado,versao")
        .eq("mesa_id", id)
        .maybeSingle();

    if (privadoErro) throw privadoErro;

    if (!privado) {
      return NextResponse.json(
        { erro: "Estado privado da mesa não encontrado." },
        { status: 409 }
      );
    }

    const versao = Number(mesa.versao);
    const versaoPrivada = Number(privado.versao);
    const maoAtual = Number(mesa.mao_atual);

    if (
      !Number.isSafeInteger(versao) ||
      !Number.isSafeInteger(versaoPrivada) ||
      !Number.isSafeInteger(maoAtual) ||
      versao !== versaoPrivada
    ) {
      return NextResponse.json(
        { erro: "Versões da mesa inconsistentes. Atualize a mesa." },
        { status: 409 }
      );
    }

    const estadoAnterior =
      privado.estado &&
      typeof privado.estado === "object" &&
      !Array.isArray(privado.estado)
        ? privado.estado as Record<string, unknown>
        : {};

    if (
      mesa.status !== "aguardando" &&
      mesa.status !== "em_andamento"
    ) {
      return NextResponse.json(
        { erro: "A mesa não pode iniciar uma nova mão neste momento." },
        { status: 409 }
      );
    }

    if (
      mesa.status === "em_andamento" &&
      estadoAnterior.finalizada !== true
    ) {
      return NextResponse.json(
        { erro: "A mão atual ainda não foi finalizada." },
        { status: 409 }
      );
    }

    const { data: participantes, error: participantesErro } =
      await admin
        .from("mesa_participantes")
        .select("id,tipo,assento,nome_exibicao,fichas")
        .eq("mesa_id", id)
        .eq("status", "ativo")
        .order("assento", { ascending: true });

    if (participantesErro) throw participantesErro;

    const jogadores = (participantes ?? []).map((p) => {
      if (p.tipo !== "humano" && p.tipo !== "bot") {
        throw new Error("Tipo de participante inválido.");
      }

      const fichas = Number(p.fichas);
      const assento = Number(p.assento);

      if (
        !Number.isSafeInteger(fichas) ||
        !Number.isSafeInteger(assento)
      ) {
        throw new Error("Dados de participante inválidos.");
      }

      return {
        id: p.id,
        nome: p.nome_exibicao,
        tipo: p.tipo,
        fichas,
        assento,
      };
    });

    const numeroMao = maoAtual + 1;

    if (!Number.isSafeInteger(numeroMao)) {
      throw new Error("Número de mão inválido.");
    }

    const estadoInicial = iniciarMaoOnline({
      mao: numeroMao,
      participantes: jogadores,
      dealerAnteriorId:
        typeof estadoAnterior.dealerId === "string"
          ? estadoAnterior.dealerId
          : null,
    });

    const { data: inicioSalvo, error: salvarErro } = await admin.rpc(
      "salvar_estado_online_v2",
      {
        p_mesa_id: id,
        p_usuario_id: auth.user.id,
        p_versao_esperada: versao,
        p_mao_numero: numeroMao,
        p_estado: estadoInicial,
        p_evento: "mao_iniciada",
        p_participante_id: meuParticipante.id,
        p_detalhes: {
          participantes: estadoInicial.participantes.map((p) => ({
            id: p.id,
            assento: p.assento,
            tipo: p.tipo,
          })),
          dealer_id: estadoInicial.dealerId,
          acoes_bot: [],
        },
        p_nova_mao: true,
      }
    );

    if (salvarErro) {
      console.error("Erro ao salvar início da mão:", salvarErro);
      return NextResponse.json(
        { erro: "Não foi possível iniciar a mão. Atualize a mesa." },
        { status: 409 }
      );
    }

    const confirmacaoInicio = inicioSalvo as {
      sucesso?: boolean;
      versao?: number;
      mao_atual?: number;
    } | null;

    if (
      !confirmacaoInicio?.sucesso ||
      typeof confirmacaoInicio.versao !== "number"
    ) {
      return NextResponse.json(
        { erro: "O banco não confirmou o início da mão." },
        { status: 409 }
      );
    }

    const resultadoBots = processarBotsOnline(estadoInicial);
    let estado = estadoInicial;
    let versaoFinal = confirmacaoInicio.versao;

    if (resultadoBots.acoes.length > 0) {
      estado = resultadoBots.estado;

      const { data: botSalvo, error: erroBot } = await admin.rpc(
        "salvar_estado_online_v2",
        {
          p_mesa_id: id,
          p_usuario_id: auth.user.id,
          p_versao_esperada: confirmacaoInicio.versao,
          p_mao_numero: numeroMao,
          p_estado: estado,
          p_evento: estado.finalizada ? "mao_finalizada" : "acao_jogador",
          p_participante_id: meuParticipante.id,
          p_detalhes: {
            acao: "bot_automatico",
            rodada: estado.rodada,
            finalizada: estado.finalizada,
            acoes_bot: resultadoBots.acoes,
          },
          p_nova_mao: false,
        }
      );

      if (erroBot) {
        console.error("Erro ao salvar ação inicial do bot:", erroBot);
        return NextResponse.json(
          { erro: "A mão foi iniciada, mas a ação do bot não foi confirmada. Atualize a mesa." },
          { status: 409 }
        );
      }

      const confirmacaoBot = botSalvo as {
        sucesso?: boolean;
        versao?: number;
      } | null;

      if (!confirmacaoBot?.sucesso) {
        return NextResponse.json(
          { erro: "O banco não confirmou a ação inicial do bot." },
          { status: 409 }
        );
      }

      if (typeof confirmacaoBot.versao === "number") {
        versaoFinal = confirmacaoBot.versao;
      }
    }

    const estadoPublico = {
      mao: estado.mao,
      rodada: estado.rodada,
      participantes: estado.participantes.map((p) => ({
        ...p,
        cartas:
          p.id === meuParticipante.id ? p.cartas : [],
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
      jogadoresAtuaram: estado.jogadoresAtuaram,
      apostasQuandoAgiram: estado.apostasQuandoAgiram,
    };

    return NextResponse.json({
      sucesso: true,
      versao: versaoFinal,
      mao_atual: numeroMao,
      meuParticipanteId: meuParticipante.id,
      estado: estadoPublico,
    });
  } catch (error) {
    console.error("Erro ao iniciar mão multiplayer:", error);

    return NextResponse.json(
      { erro: "Não foi possível iniciar a mão." },
      { status: 500 }
    );
  }
}
