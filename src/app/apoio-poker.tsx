"use client";

import { useState } from "react";

type Janela = "doacao" | "termos" | null;

export default function ApoioPoker({ showTerms = true }: { showTerms?: boolean }) {
  const [janela, setJanela] = useState<Janela>(null);
  const [copiado, setCopiado] = useState(false);

  async function copiarPix() {
    try {
      await navigator.clipboard.writeText("pokerbrasil@proton.me");
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2500);
    } catch {
      alert("Não foi possível copiar automaticamente. Chave PIX: pokerbrasil@proton.me");
    }
  }

  return (
    <>
      <div className="apoio-actions">
        <button
          type="button"
          className="apoio-button apoio-donate"
          onClick={() => setJanela("doacao")}
        >
          ❤️ AJUDE O PROJETO
        </button>

        {showTerms && (
          <button
            type="button"
            className="apoio-button apoio-terms"
            onClick={() => setJanela("termos")}
          >
            📜 TERMOS DE SERVIÇO
          </button>
        )}
      </div>

      {janela && (
        <div
          className="apoio-overlay"
          onClick={() => setJanela(null)}
        >
          <section
            className="apoio-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="apoio-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="apoio-close"
              onClick={() => setJanela(null)}
              aria-label="Fechar"
            >
              ×
            </button>

            {janela === "doacao" ? (
              <>
                <div className="apoio-icon">❤️</div>
                <h2 id="apoio-modal-title">Ajude o Poker AI a crescer!</h2>

                <p>
                  O Poker AI é um projeto independente, desenvolvido
                  com dedicação e o objetivo de oferecer uma experiência
                  cada vez melhor aos seus jogadores.
                </p>

                <p>
                  Sua contribuição voluntária, de qualquer quantia
                  a partir de <strong>R$ 1,00</strong>, ajuda a manter
                  e aprimorar o aplicativo, além de apoiar o desenvolvedor
                  na realização de seu objetivo de cursar Ciência da
                  Computação.
                </p>

                <p>
                  Cada contribuição é um incentivo para continuar
                  estudando, desenvolvendo novas funcionalidades e
                  melhorando o projeto. Não existe obrigação de contribuir
                  e nenhuma vantagem no jogo é concedida em troca.
                </p>

                <div className="apoio-pix">
                  <span>CHAVE PIX — E-MAIL</span>
                  <strong>pokerbrasil@proton.me</strong>
                  <button
                    type="button"
                    onClick={copiarPix}
                    className="apoio-copy"
                  >
                    {copiado ? "✓ CHAVE COPIADA" : "📋 COPIAR CHAVE PIX"}
                  </button>
                </div>

                <small className="apoio-thanks">
                  Obrigado por apoiar o desenvolvimento do Poker AI!
                </small>
              </>
            ) : (
              <>
                <div className="apoio-icon">📜</div>
                <h2 id="apoio-modal-title">Termos de Serviço</h2>

                <div className="apoio-terms-content">
                  <h3>1. Aceitação</h3>
                  <p>
                    Ao acessar e utilizar o Poker AI, você declara que
                    leu e concorda com estes termos de utilização.
                  </p>

                  <h3>2. Finalidade do aplicativo</h3>
                  <p>
                    O Poker AI é um aplicativo de entretenimento,
                    destinado à prática e simulação do jogo de poker.
                    As partidas disponibilizadas nesta versão utilizam
                    fichas virtuais, sem valor monetário.
                  </p>

                  <h3>3. Conduta dos usuários</h3>
                  <p>
                    O usuário compromete-se a utilizar o aplicativo
                    de maneira responsável, sem tentar explorar falhas,
                    prejudicar outros usuários ou comprometer seu
                    funcionamento.
                  </p>

                  <h3>4. Contribuições voluntárias</h3>
                  <p>
                    As contribuições são espontâneas, não obrigatórias
                    e não representam compra de fichas, apostas ou
                    aquisição de vantagens dentro do jogo.
                  </p>

                  <h3>5. Disponibilidade</h3>
                  <p>
                    O aplicativo poderá receber atualizações,
                    melhorias, correções ou interrupções para manutenção,
                    buscando sempre preservar a melhor experiência possível.
                  </p>

                  <h3>6. Privacidade e contas</h3>
                  <p>
                    Os dados de cadastro e autenticação são utilizados
                    para permitir o acesso às funcionalidades do aplicativo,
                    conforme os recursos e as políticas de privacidade
                    aplicáveis ao serviço.
                  </p>

                  <h3>7. Contato</h3>
                  <p>
                    Dúvidas ou solicitações relacionadas ao aplicativo
                    poderão ser encaminhadas ao responsável pelo projeto.
                  </p>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
