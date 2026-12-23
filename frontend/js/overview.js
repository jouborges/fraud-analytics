
"use strict";

/* Fraud Analytics 2.0 — Overview */

(async function iniciarOverview() {
    const root = document.querySelector(".fa-overview");

    if (!root) return;

    const status = document.getElementById("ov-status");

    const inteiro = new Intl.NumberFormat("pt-BR", {
        maximumFractionDigits: 0
    });

    const decimal = new Intl.NumberFormat("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    const percentual = valor => decimal.format(valor) + "%";

    function preencher(id, valor) {
        const elemento = document.getElementById(id);

        if (elemento) {
            elemento.textContent = valor;
        }
    }

    async function carregarJSON(caminho) {
        const resposta = await fetch(caminho, {
            cache: "no-store"
        });

        if (!resposta.ok) {
            throw new Error(
                `Falha ao carregar ${caminho}: HTTP ${resposta.status}`
            );
        }

        return resposta.json();
    }

    function validarContagem(valor, nome) {
        if (!Number.isInteger(valor) || valor < 0) {
            throw new Error(`Contagem inválida: ${nome}`);
        }
    }

    function validarModelo(modelo, total, fraudes) {
        if (!modelo) {
            throw new Error("Modelo não encontrado.");
        }

        for (const campo of ["TP", "FP", "FN", "TN"]) {
            validarContagem(modelo[campo], campo);
        }

        const registros =
            modelo.TP + modelo.FP + modelo.FN + modelo.TN;

        if (registros !== total) {
            throw new Error("Total da matriz de confusão inconsistente.");
        }

        if (modelo.TP + modelo.FN !== fraudes) {
            throw new Error("Total de fraudes inconsistente.");
        }
    }

    function validarDados(indicadores, experimentos) {
        validarContagem(
            indicadores.total_transacoes,
            "Total de transações"
        );

        validarContagem(
            indicadores.total_fraudes,
            "Total de fraudes"
        );

        validarContagem(
            indicadores.total_legitimas,
            "Total de legítimas"
        );

        if (
            indicadores.total_transacoes <= 0 ||
            indicadores.total_fraudes +
            indicadores.total_legitimas !==
            indicadores.total_transacoes
        ) {
            throw new Error("Composição do dataset inconsistente.");
        }

        validarContagem(
            experimentos.registros_validacao,
            "Registros de validação"
        );

        validarContagem(
            experimentos.fraudes_validacao,
            "Fraudes de validação"
        );

        if (
            experimentos.registros_validacao <= 0 ||
            experimentos.fraudes_validacao <= 0 ||
            experimentos.fraudes_validacao >
            experimentos.registros_validacao
        ) {
            throw new Error("Amostra de validação inválida.");
        }

        if (
            !Array.isArray(experimentos.modelos) ||
            !Array.isArray(experimentos.limiares_rf)
        ) {
            throw new Error("Resultados experimentais incompletos.");
        }
    }

    function reducaoPercentual(anterior, atual) {
        if (anterior <= 0) return null;

        return ((anterior - atual) / anterior) * 100;
    }

    function formatarReducao(valor) {
        return valor === null
            ? "Não aplicável"
            : percentual(valor);
    }

    try {
        const [indicadores, experimentos] = await Promise.all([
            carregarJSON("./data/indicadores.json"),
            carregarJSON("./data/experimentos.json")
        ]);

        validarDados(indicadores, experimentos);

        const total = experimentos.registros_validacao;
        const fraudes = experimentos.fraudes_validacao;

        const logistica = experimentos.modelos.find(
            modelo => modelo.modelo === "Regressão Logística V2"
        );

        const floresta = experimentos.modelos.find(
            modelo => modelo.modelo === "Random Forest"
        );

        validarModelo(logistica, total, fraudes);
        validarModelo(floresta, total, fraudes);

        const alertasLogistica = logistica.TP + logistica.FP;
        const alertasFloresta = floresta.TP + floresta.FP;

        const reducaoFP = reducaoPercentual(
            logistica.FP,
            floresta.FP
        );

        const reducaoAlertas = reducaoPercentual(
            alertasLogistica,
            alertasFloresta
        );

        const taxaFraude =
            indicadores.total_fraudes /
            indicadores.total_transacoes * 100;

        // Dimensão do dataset

        preencher(
            "ov-total-transacoes",
            inteiro.format(indicadores.total_transacoes)
        );

        preencher(
            "ov-total-fraudes",
            inteiro.format(indicadores.total_fraudes)
        );

        preencher(
            "ov-taxa-fraude",
            percentual(taxaFraude)
        );

        // Amostra de validação

        preencher(
            "ov-validacao-total",
            inteiro.format(total)
        );

        preencher(
            "ov-validacao-fraudes",
            inteiro.format(fraudes)
        );

        // Impacto operacional

        preencher(
            "ov-reducao-fp",
            formatarReducao(reducaoFP)
        );

        preencher(
            "ov-reducao-alertas",
            formatarReducao(reducaoAlertas)
        );

        preencher(
            "ov-fraudes-identificadas",
            `${inteiro.format(floresta.TP)} de ${inteiro.format(fraudes)}`
        );

        preencher(
            "ov-fp-contexto",
            `De ${inteiro.format(logistica.FP)} para ` +
            `${inteiro.format(floresta.FP)} falsos alertas.`
        );

        preencher(
            "ov-alertas-contexto",
            `De ${inteiro.format(alertasLogistica)} para ` +
            `${inteiro.format(alertasFloresta)} alertas potenciais.`
        );

        // Comparação entre modelos

        const modelos = [
            ["lr", logistica],
            ["rf", floresta]
        ];

        for (const [prefixo, modelo] of modelos) {
            const alertas = modelo.TP + modelo.FP;

            preencher(
                `ov-${prefixo}-limiar`,
                decimal.format(modelo.Limiar)
            );

            preencher(
                `ov-${prefixo}-tp`,
                inteiro.format(modelo.TP)
            );

            preencher(
                `ov-${prefixo}-fp`,
                inteiro.format(modelo.FP)
            );

            preencher(
                `ov-${prefixo}-fn`,
                inteiro.format(modelo.FN)
            );

            preencher(
                `ov-${prefixo}-alertas`,
                inteiro.format(alertas)
            );

            preencher(
                `ov-${prefixo}-precision`,
                alertas > 0
                    ? percentual(modelo.TP / alertas * 100)
                    : "Não aplicável"
            );

            preencher(
                `ov-${prefixo}-recall`,
                percentual(modelo.TP / fraudes * 100)
            );
        }

        // Interpretação do trade-off

        const diferencaFN = floresta.FN - logistica.FN;

        let interpretacao;

        if (diferencaFN > 0) {
            interpretacao =
                `O Random Forest deixou de identificar ` +
                `${inteiro.format(diferencaFN)} fraudes adicionais ` +
                `nos limiares comparados. A escolha deve considerar ` +
                `tanto o volume de alertas quanto o custo das ` +
                `fraudes não detectadas.`;
        } else if (diferencaFN < 0) {
            interpretacao =
                `O Random Forest deixou passar ` +
                `${inteiro.format(Math.abs(diferencaFN))} fraudes ` +
                `a menos nessa comparação experimental.`;
        } else {
            interpretacao =
                "Os dois modelos apresentaram a mesma quantidade " +
                "de fraudes não detectadas nos limiares comparados.";
        }

        preencher("ov-tradeoff", interpretacao);

        // Cenários alternativos do Random Forest

        for (const cenario of experimentos.limiares_rf) {
            validarModelo(cenario, total, fraudes);

            if (
                !Number.isFinite(cenario.Limiar) ||
                cenario.Limiar < 0 ||
                cenario.Limiar > 1
            ) {
                throw new Error("Limiar inválido.");
            }
        }

        const alternativas = experimentos.limiares_rf
            .filter(cenario =>
                cenario.TP >= logistica.TP &&
                cenario.FP <= logistica.FP &&
                (
                    cenario.TP > logistica.TP ||
                    cenario.FP < logistica.FP
                )
            )
            .sort((a, b) => b.TP - a.TP || a.FP - b.FP);

        const alternativa = alternativas[0];

        if (alternativa) {
            preencher(
                "ov-cenario-alternativo",
                `Com limiar de ${decimal.format(alternativa.Limiar)}, ` +
                `o Random Forest identificou ` +
                `${inteiro.format(alternativa.TP)} fraudes e gerou ` +
                `${inteiro.format(alternativa.FP)} falsos alertas. ` +
                `Nesse cenário de validação, apresentou resultados ` +
                `mais favoráveis que a Regressão Logística nesses ` +
                `dois indicadores.`
            );
        } else {
            preencher(
                "ov-cenario-alternativo",
                "Nenhum dos limiares avaliados apresentou melhora " +
                "simultânea nesses dois indicadores em relação " +
                "à Regressão Logística."
            );
        }

        if (status) {
            status.textContent =
                "Indicadores carregados a partir dos resultados experimentais.";
        }

    } catch (erro) {
        console.error("Fraud Analytics Overview:", erro);

        root.querySelectorAll("[data-ov-value]").forEach(elemento => {
            elemento.textContent = "Indisponível";
        });

        if (status) {
            status.classList.add("ov-status-error");
            status.textContent =
                "Não foi possível carregar os indicadores. " +
                "Verifique os arquivos de dados e o servidor local.";
        }
    }
})();
