// ============================================================================
// TELA: lê os campos, chama calcularRemuneracao() (calculo.js) e mostra o resultado
// ============================================================================

// Ao lançar nova versão, altere aqui: o aviso inicial volta a aparecer uma vez
const VERSAO = "1.3";
const CHAVE_AVISO = "calcTJRJ-aviso-aceito";

function formatarMoeda(valor) {
  return valor.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

function alternarRegimePrevidencia() {
  const regime = document.getElementById("regimePrevidencia").value;
  const blocoPrevComp = document.getElementById("blocoPrevComp");
  const prevComp = document.getElementById("prevComp");

  if (regime === "pre2013") {
    blocoPrevComp.style.opacity = "0.5";
    prevComp.disabled = true;
    prevComp.value = 0;
  } else {
    blocoPrevComp.style.opacity = "1";
    prevComp.disabled = false;
  }
  calcular();
}

// Lê um campo numérico garantindo que o valor fique entre o mínimo e o máximo
function lerNumero(id, min = 0, max = Infinity) {
  const valor = parseFloat(document.getElementById(id).value) || 0;
  return Math.min(Math.max(valor, min), max);
}

function lerFormulario() {
  const valor = id => document.getElementById(id).value;

  return {
    cargo: valor("cargo"),
    padrao: parseInt(valor("padrao")),
    regime: valor("regimePrevidencia"),
    qtdTrienios: parseInt(valor("trieniosQuantidade")),
    percentualAQ: parseFloat(valor("adicionalQualificacao")),
    cargoChefia: valor("cargoChefia"),
    qtdFilhosCreche: parseInt(valor("filhosCreche")) || 0,
    dependentes: Math.floor(lerNumero("dependentes")),
    percentualPensao: lerNumero("pensao", 0, 100),
    basePensaoTipo: valor("basePensao"),
    outros: lerNumero("outros"),
    percentualPrevComp: parseFloat(valor("prevComp")) || 0,
    gratificacoesExtras: lerNumero("gratificacoesExtras")
  };
}

function calcular() {
  const entrada = lerFormulario();
  const r = calcularRemuneracao(entrada);

  // Barra fixa no topo
  document.getElementById("barraLiquido").textContent = formatarMoeda(r.liquido);
  document.getElementById("barraBruto").textContent = formatarMoeda(r.brutoComAuxilios);

  // Avisa quando a alíquota escolhida não gera desconto por falta de valor acima do teto
  document.getElementById("avisoPrevComp").hidden =
    !(entrada.regime === "pos2013" && entrada.percentualPrevComp > 0 && r.rjprevComplementar === 0);

  // Demonstrativo completo
  document.getElementById("resultado").innerHTML = `
    <h3>Demonstrativo de Remuneração Estimada (TJRJ)</h3>
    <hr>
    
    <strong>Vantagens e Adicionais do Cargo:</strong><br>
    Vencimento-Base: ${formatarMoeda(r.vencimentoBase)}<br>
    GAJ (100%): ${formatarMoeda(r.gaj)}<br>
    APJ (100%): ${formatarMoeda(r.apj)}<br>
    Triênio (${(r.percTrienio * 100).toFixed(0)}%): ${formatarMoeda(r.valorTrienio)}<br>
    Adicional de Qualificação (AQ): ${formatarMoeda(r.adicionalQualificacao)}<br>
    ${r.valorChefia > 0 ? `Cargo em Comissão / Função de Chefia: <strong>+${formatarMoeda(r.valorChefia)}</strong><br>` : ""}
    ${entrada.gratificacoesExtras > 0 ? `Gratificações Extras: ${formatarMoeda(entrada.gratificacoesExtras)}<br>` : ""}
    <strong>Salário Bruto Remuneratório:</strong> ${formatarMoeda(r.salarioBrutoRemuneratorio)}<br>
    ${r.abateTeto > 0 ? `
    Abate-teto: <span class="text-desconto">-${formatarMoeda(r.abateTeto)}</span><br>
    <strong>Bruto limitado ao teto:</strong> ${formatarMoeda(r.brutoAposTeto)}<br>
    <small style="color: var(--text-muted); display: block;">*Teto do Judiciário estadual: subsídio de desembargador. Não inclui os auxílios.</small>
    ` : ""}<br>

    <strong>Previdência Social (Obrigatória):</strong><br>
    <small style="color: var(--text-muted); display: block; margin-bottom: 4px;">*Calculada sobre o cargo efetivo (${formatarMoeda(r.basePrevidenciariaEfetiva)}), excluindo chefias transitórias.</small>
    Previdência Obrigatória (RIOPREV 14%): <span class="text-desconto">-${formatarMoeda(r.rjprevObrigatoria)}</span><br><br>

    ${entrada.regime === "pos2013" && r.rjprevComplementar > 0 ? `
    <strong>Previdência Complementar (Opcional):</strong><br>
    Previdência Complementar (RJPREV ${entrada.percentualPrevComp.toLocaleString("pt-BR")}%): <span class="text-desconto">-${formatarMoeda(r.rjprevComplementar)}</span><br><br>
    ` : ""}

    <strong>Imposto de Renda (IRPF 2026):</strong><br>
    Deduções de Dependentes informadas: +${formatarMoeda(r.deducaoDep)}<br>
    Base de Cálculo do IR: ${formatarMoeda(r.baseIR)}<br>
    Desc. IR na Fonte (IRPF): <span class="text-desconto">-${formatarMoeda(r.ir)}</span><br><br>

    <strong>Outros Descontos e Retenções:</strong><br>
    Pensão Alimentícia: <span class="text-desconto">-${formatarMoeda(r.pensao)}</span><br>
    ${r.pensao > 0 ? `<small style="color: var(--text-muted); display: block; margin-bottom: 4px;">*${entrada.percentualPensao.toLocaleString("pt-BR")}% sobre o ${entrada.basePensaoTipo === "liquido" ? "líquido, após previdência obrigatória e IR" : "bruto"} (${formatarMoeda(r.basePensao)}), sem os auxílios.</small>` : ""}
    Outros Descontos: <span class="text-desconto">-${formatarMoeda(entrada.outros)}</span><br><br>

    <strong>Benefícios e Auxílios Ganhos (Isentos):</strong><br>
    Auxílio Alimentação: ${formatarMoeda(AUX_ALIMENTACAO)}<br>
    Auxílio Transporte: ${formatarMoeda(AUX_TRANSPORTE)}<br>
    Auxílio Creche: ${formatarMoeda(r.valorCrecheTotal)}<br>
    ${entrada.cargo === "analista_oja" ? `Gratificação de Locomoção (OJA): ${formatarMoeda(GRATIFICACAO_LOCALIZACAO_OJA)}<br>` : ""}
    Total em Auxílios Indenizados: +${formatarMoeda(r.totalAuxilios)}<br><br>

    <div style="background-color: #1e3a8a; color: white; padding: 10px; border-radius: 8px; margin-bottom: 12px; font-weight: bold;">
      Salário Bruto + Benefícios: ${formatarMoeda(r.brutoComAuxilios)}
    </div>

    <strong>Salário Líquido Final:</strong> <span class="text-liquido" style="color: #10b981; font-weight: bold; font-size: 1.2em;">${formatarMoeda(r.liquido)}</span>
  `;
}

// O navegador pode bloquear o armazenamento (ex.: aba anônima); nesse caso o aviso só reaparece
function avisoJaAceito() {
  try {
    return localStorage.getItem(CHAVE_AVISO) === VERSAO;
  } catch {
    return false;
  }
}

function registrarAceite() {
  try {
    localStorage.setItem(CHAVE_AVISO, VERSAO);
  } catch {
    // sem armazenamento disponível
  }
}

document.addEventListener("DOMContentLoaded", () => {
  alternarRegimePrevidencia();

  const modal = document.getElementById("disclaimerModal");
  const btnAceitar = document.getElementById("btnAceitarDisclaimer");

  if (!avisoJaAceito()) {
    modal.hidden = false;
    btnAceitar.focus({ preventScroll: true });
  }

  btnAceitar.addEventListener("click", () => {
    registrarAceite();
    modal.style.opacity = "0";
    setTimeout(() => {
      modal.hidden = true;
    }, 300);
  });
});
