// ============================================================================
// REGRAS DE CÁLCULO (sem acesso à tela)
// Para atualizar valores, altere as tabelas abaixo e os casos em testes/calculo.test.js
// ============================================================================

// Tabelas Salariais Oficiais 2026 obtidas através das diretrizes do TJRJ
const tabelaVencimentos2026 = {
  tecnico: {
    1: 1895.18, 2: 1970.99, 3: 2049.81, 4: 2131.81,
    5: 2217.09, 6: 2305.78, 7: 2398.01, 8: 2493.92,
    9: 2593.68, 10: 2697.42, 11: 2805.32, 12: 2917.54,
    13: 3150.95, 14: 3403.01, 15: 3675.25, 16: 3969.26
  },
  analista: {
    1: 3121.28, 2: 3246.14, 3: 3375.98, 4: 3511.03,
    5: 3651.47, 6: 3797.51, 7: 3949.43, 8: 4107.41,
    9: 4271.71, 10: 4442.57, 11: 4620.26, 12: 4805.09,
    13: 5189.49, 14: 5604.65, 15: 6053.02, 16: 6537.27
  },
  analista_oja: {
    1: 3121.28, 2: 3246.14, 3: 3375.98, 4: 3511.03,  
    5: 3651.47, 6: 3797.51, 7: 3949.43, 8: 4107.41,  
    9: 4271.71, 10: 4442.57, 11: 4620.26, 12: 4805.09,  
    13: 5189.49, 14: 5604.65, 15: 6053.02, 16: 6537.27   
  }
};

// Tabela Oficial de Cargos em Comissão e Funções de Confiança (Anexo III - TJRJ)
const tabelaChefiaTJRJ = {
  "nenhum": 0.00,
  "cai-1": 1089.08,
  "cai-2": 2158.16,
  "cai-3": 4291.31,
  "cai-4": 4904.36,
  "cai-5": 5517.39,
  "cai-6": 6130.45,
  "dai-6": 6080.49,
  "das-6": 9828.71,
  "das-7": 10486.77,
  "das-8": 11124.80,
  "das-9": 12249.28,
  "das-10": 21700.22,
  "das-11": 25943.03,
  "dgcg": 33471.43
};

// Constantes de Benefícios e Parâmetros Fiscais Vigentes em 2026
const AUX_ALIMENTACAO = 3420.00;
const AUX_TRANSPORTE = 1320.00;
const TETO_AUX_CRECHE_INDIVIDUAL = 1843.13;
const DEDUCAO_DEP_IR = 189.59;
const TETO_INSS = 8475.55;
const ALIQUOTA_RIOPREV = 0.14;
const GRATIFICACAO_LOCALIZACAO_OJA = 3560.57;

// Teto dos servidores do Judiciário estadual (CF, art. 37, XI): subsídio de desembargador,
// que é 90,25% do subsídio de ministro do STF. Fonte: Anexo III-C do TJRJ, janeiro/2026.
const TETO_CONSTITUCIONAL = 41845.49;

// base: valor após as deduções (tabela progressiva)
// rendimentosTributaveis: bruto tributável, antes das deduções (redutor da Lei 15.270/2025)
function calcularIR(base, rendimentosTributaveis) {
  let irTradicional = 0;
  
  if (base <= 2428.80) {
    irTradicional = 0;
  } else if (base <= 2826.65) {
    irTradicional = base * 0.075 - 182.16;
  } else if (base <= 3751.05) {
    irTradicional = base * 0.15 - 394.16;
  } else if (base <= 4664.68) {
    irTradicional = base * 0.225 - 675.49;
  } else {
    irTradicional = base * 0.275 - 908.73;
  }

  // Redutor de 2026: a faixa é definida pelo rendimento tributável, não pela base já deduzida
  if (rendimentosTributaveis <= 5000.00) {
    return 0;
  } else if (rendimentosTributaveis <= 7350.00) {
    let redutor = 978.62 - (0.133145 * rendimentosTributaveis);
    let irFinal = irTradicional - redutor;
    return Math.max(0, irFinal);
  }

  return Math.max(0, irTradicional);
}

function obterPercentualTrienio(quantidade) {
  if (quantidade === 0) return 0;
  let percentual = 10 + (quantidade - 1) * 5;
  return Math.min(percentual, 60) / 100;
}

// Recebe os dados do servidor e devolve todas as parcelas da remuneração.
// Percentuais em número inteiro: AQ 10 = 10%, pensão 20 = 20%, RJPREV 8.5 = 8,5%.
function calcularRemuneracao({
  cargo,
  padrao,
  regime = "pos2013",
  qtdTrienios = 0,
  percentualAQ = 0,
  cargoChefia = "nenhum",
  qtdFilhosCreche = 0,
  dependentes = 0,
  percentualPensao = 0,
  basePensaoTipo = "bruto", // "bruto" ou "liquido", conforme a decisão judicial
  outros = 0,
  percentualPrevComp = 0,
  gratificacoesExtras = 0
}) {
  const percAQ = percentualAQ / 100;
  const pensaoPerc = percentualPensao / 100;
  const valorChefia = tabelaChefiaTJRJ[cargoChefia] || 0;

  // 1. Vencimentos estruturais efetivos (Vencimento + GAJ 100% + APJ 100%)
  const vencimentoBase = tabelaVencimentos2026[cargo][padrao];
  const gaj = vencimentoBase; 
  const apj = vencimentoBase; 
  const totalBaseEsmagado = vencimentoBase + gaj + apj;

  // 2. Adicionais de Carreira Efetivos (Triênio e AQ sobre a base do cargo efetivo)
  const percTrienio = obterPercentualTrienio(qtdTrienios);
  const valorTrienio = totalBaseEsmagado * percTrienio;
  const adicionalQualificacao = totalBaseEsmagado * percAQ; 

  // Base do Cargo Efetivo: sofre incidência de Previdência Comum e Complementar
  const basePrevidenciariaEfetiva = totalBaseEsmagado + valorTrienio + adicionalQualificacao;

  // Salário Bruto Remuneratório Total (inclui Chefia e Gratificações Extras)
  const salarioBrutoRemuneratorio = basePrevidenciariaEfetiva + valorChefia + gratificacoesExtras;

  // Teto constitucional: o excedente é cortado antes da previdência e do IR (STF, Tema 639).
  // Auxílios indenizatórios ficam fora do teto.
  const abateTeto = Math.max(0, salarioBrutoRemuneratorio - TETO_CONSTITUCIONAL);
  const brutoAposTeto = salarioBrutoRemuneratorio - abateTeto;

  // 3. Previdência Social Obrigatória (RIOPREV - 14%)
  // ATENÇÃO: Chefia é transitória e NÃO entra na base de cálculo da previdência
  let rjprevObrigatoria = 0;
  if (regime === "pos2013") {
    const baseCalculoPrev = Math.min(basePrevidenciariaEfetiva, TETO_INSS);
    rjprevObrigatoria = baseCalculoPrev * ALIQUOTA_RIOPREV;
  } else {
    rjprevObrigatoria = basePrevidenciariaEfetiva * ALIQUOTA_RIOPREV;
  }

  // Previdência Complementar (RJPREV)
  // Também calculada estritamente sobre a base do cargo efetivo que exceder o teto
  const basePrevComp = Math.max(0, basePrevidenciariaEfetiva - TETO_INSS);
  const rjprevComplementar = regime === "pos2013" ? basePrevComp * (percentualPrevComp / 100) : 0;

  // 4. Imposto de Renda (IRPF) e Pensão Alimentícia
  // O Cargo de Chefia é tributável pelo IR e compõe o bruto integral
  const deducaoDep = dependentes * DEDUCAO_DEP_IR;
  const calcularBaseIR = valorPensao =>
    Math.max(0, brutoAposTeto - rjprevObrigatoria - rjprevComplementar - valorPensao - deducaoDep);

  let basePensao = brutoAposTeto;
  let pensao = basePensao * pensaoPerc;

  // Sobre o líquido (bruto - previdência obrigatória - IR), pensão e IR dependem um do outro:
  // a pensão reduz o IR, e o IR define o líquido. Repete a conta até os dois valores se ajustarem.
  if (basePensaoTipo === "liquido") {
    pensao = 0;
    for (let i = 0; i < 50; i++) {
      basePensao = brutoAposTeto - rjprevObrigatoria - calcularIR(calcularBaseIR(pensao), brutoAposTeto);
      pensao = basePensao * pensaoPerc;
    }
  }

  const baseIR = calcularBaseIR(pensao);
  const ir = calcularIR(baseIR, brutoAposTeto);

  // Consolidação de Benefícios e Auxílios Indenizatórios (Isentos)
  const valorCrecheTotal = qtdFilhosCreche * TETO_AUX_CRECHE_INDIVIDUAL;
  const valorOjaIndenizatorio = cargo === "analista_oja" ? GRATIFICACAO_LOCALIZACAO_OJA : 0;
  const totalAuxilios = AUX_ALIMENTACAO + AUX_TRANSPORTE + valorCrecheTotal + valorOjaIndenizatorio;

  // Encerramento do Cálculo Líquido
  const totalDescontosObrigatorios = rjprevObrigatoria + ir;
  const salarioLiquidoSemAuxilios = brutoAposTeto - totalDescontosObrigatorios - rjprevComplementar - pensao - outros;
  const resultadoFinalLiquidoGeral = salarioLiquidoSemAuxilios + totalAuxilios;

  return {
    vencimentoBase,
    gaj,
    apj,
    percTrienio,
    valorTrienio,
    adicionalQualificacao,
    valorChefia,
    basePrevidenciariaEfetiva,
    salarioBrutoRemuneratorio,
    abateTeto,
    brutoAposTeto,
    rjprevObrigatoria,
    rjprevComplementar,
    basePensao,
    pensao,
    deducaoDep,
    baseIR,
    ir,
    valorCrecheTotal,
    valorOjaIndenizatorio,
    totalAuxilios,
    brutoComAuxilios: brutoAposTeto + totalAuxilios,
    liquido: resultadoFinalLiquidoGeral
  };
}

// Permite que os testes (Node.js) usem estas funções; no navegador é ignorado
if (typeof module !== "undefined") {
  module.exports = {
    calcularRemuneracao, calcularIR, obterPercentualTrienio,
    tabelaChefiaTJRJ, TETO_AUX_CRECHE_INDIVIDUAL, TETO_CONSTITUCIONAL, TETO_INSS
  };
}
