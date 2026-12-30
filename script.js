// ============================================================================
// TELA: lê os campos, chama calcularRemuneracao() (calculo.js) e mostra o resultado
// ============================================================================

// Ao lançar nova versão, altere aqui: o aviso inicial volta a aparecer uma vez
const VERSAO = "1.3";
const CHAVE_AVISO = "calcTJRJ-aviso-aceito";
const ENDERECO = "https://diegocostati.github.io/CalculadoraSalarioTJRJ/";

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

// Nome do cargo e do padrão, como aparecem nos menus ("A1 (inicial...)" vira "A1")
function descreverServidor() {
  const texto = id => {
    const campo = document.getElementById(id);
    return campo.options[campo.selectedIndex].text;
  };
  return {
    cargo: texto("cargo"),
    padrao: texto("padrao").split(" (")[0],
    trienios: texto("trieniosQuantidade")
  };
}

// Monta uma linha do demonstrativo; linhas com valor zero não aparecem
function linha(nome, valor, { sinal = "", nota = "", classe = "" } = {}) {
  if (Math.abs(valor) < 0.005) return "";
  return `
    <div class="linha ${classe}">
      <dt>${nome}${nota ? `<small>${nota}</small>` : ""}</dt>
      <dd>${sinal}${formatarMoeda(valor)}</dd>
    </div>`;
}

function bloco(titulo, total, linhas, { sinal = "", classe = "" } = {}) {
  return `
    <section class="bloco ${classe}">
      <h3><span>${titulo}</span><span>${sinal}${formatarMoeda(total)}</span></h3>
      <dl>${linhas.join("")}</dl>
    </section>`;
}

function montarDemonstrativo(entrada, r) {
  const { cargo, padrao } = descreverServidor();
  const porcento = valor => `${valor.toLocaleString("pt-BR")}%`;
  const descontos = r.brutoAposTeto + r.totalAuxilios - r.liquido;
  const salarioLiquido = r.liquido - r.totalAuxilios;
  const menos = { sinal: "− " };

  const bruto = bloco("Remuneração bruta", r.brutoAposTeto, [
    linha("Vencimento-base", r.vencimentoBase),
    linha("GAJ (100%)", r.gaj),
    linha("APJ (100%)", r.apj),
    linha(`Triênios (${porcento(Math.round(r.percTrienio * 100))})`, r.valorTrienio),
    linha(`Adicional de Qualificação (${porcento(entrada.percentualAQ)})`, r.adicionalQualificacao),
    linha("Cargo em comissão ou função", r.valorChefia),
    linha("Gratificação extra", entrada.gratificacoesExtras),
    linha("Abate-teto", r.abateTeto, {
      ...menos,
      classe: "negativo",
      nota: `Total sem o corte: ${formatarMoeda(r.salarioBrutoRemuneratorio)}. O teto é o subsídio de desembargador e não inclui os auxílios.`
    })
  ]);

  const saidas = bloco("Descontos", descontos, [
    linha("Rioprevidência (14%)", r.rjprevObrigatoria, {
      ...menos,
      nota: r.valorChefia + entrada.gratificacoesExtras > 0 ? "Só sobre a remuneração do cargo efetivo." : ""
    }),
    linha(`RJPREV (${porcento(entrada.percentualPrevComp)})`, r.rjprevComplementar, {
      ...menos,
      nota: "Só sobre o que passa do teto do INSS."
    }),
    linha("Imposto de Renda", r.ir, {
      ...menos,
      nota: `Base de cálculo: ${formatarMoeda(r.baseIR)}${r.deducaoDep > 0 ? `, com ${formatarMoeda(r.deducaoDep)} de dedução por dependentes` : ""}.`
    }),
    linha("Pensão alimentícia", r.pensao, {
      ...menos,
      nota: `${porcento(entrada.percentualPensao)} sobre o ${entrada.basePensaoTipo === "liquido" ? "líquido, após previdência obrigatória e IR" : "bruto"} (${formatarMoeda(r.basePensao)}).`
    }),
    linha("Outros descontos", entrada.outros, menos)
  ], { sinal: "− ", classe: "bloco-descontos" });

  const auxilios = bloco("Auxílios (isentos)", r.totalAuxilios, [
    linha("Alimentação", AUX_ALIMENTACAO),
    linha("Transporte", AUX_TRANSPORTE),
    linha("Creche", r.valorCrecheTotal),
    linha("Gratificação de locomoção (OJA)", r.valorOjaIndenizatorio)
  ], { sinal: "+ ", classe: "bloco-auxilios" });

  return `
    <div class="destaque">
      <h2>Líquido estimado por mês</h2>
      <p class="destaque-valor">${formatarMoeda(r.liquido)}</p>
      <p class="destaque-cargo">${cargo}, padrão ${padrao}</p>
      <div class="barra-composicao" aria-hidden="true">
        <span class="cor-salario" style="flex-grow: ${Math.max(0, salarioLiquido)}"></span>
        <span class="cor-auxilios" style="flex-grow: ${r.totalAuxilios}"></span>
        <span class="cor-descontos" style="flex-grow: ${descontos}"></span>
      </div>
      <ul class="legenda">
        <li><span class="cor-salario"></span>Salário após descontos <strong>${formatarMoeda(salarioLiquido)}</strong></li>
        <li><span class="cor-auxilios"></span>Auxílios <strong>${formatarMoeda(r.totalAuxilios)}</strong></li>
        <li><span class="cor-descontos"></span>Descontos <strong>${formatarMoeda(descontos)}</strong></li>
      </ul>
    </div>
    <div class="blocos">${bruto}<div>${saidas}${auxilios}</div></div>`;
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

  // A base da pensão só interessa a quem informou pensão
  document.getElementById("campoBasePensao").hidden = entrada.percentualPensao === 0;

  // Mostra quantas opções estão em uso, mesmo com o painel recolhido
  const emUso = [entrada.qtdFilhosCreche, entrada.dependentes, entrada.percentualPensao,
    entrada.outros, entrada.gratificacoesExtras].filter(valor => valor > 0).length;
  const contador = document.getElementById("contadorOpcoes");
  contador.hidden = emUso === 0;
  contador.textContent = `${emUso} em uso`;

  document.getElementById("demonstrativo").innerHTML = montarDemonstrativo(entrada, r);
  document.getElementById("avisoCompartilhar").textContent = "";
}

function montarResumo() {
  const r = calcularRemuneracao(lerFormulario());
  const { cargo, padrao, trienios } = descreverServidor();
  const descontos = r.brutoAposTeto + r.totalAuxilios - r.liquido;

  return [
    "*Simulação de remuneração TJRJ 2026*",
    `${cargo}, padrão ${padrao}`,
    trienios.startsWith("Nenhum") ? "Sem triênios" : trienios.replace("Triênio", "triênio").replace(" - Máximo", ""),
    "",
    `Bruto: ${formatarMoeda(r.brutoAposTeto)}`,
    `Descontos: ${formatarMoeda(descontos)}`,
    `Auxílios: ${formatarMoeda(r.totalAuxilios)}`,
    `*Líquido estimado: ${formatarMoeda(r.liquido)}*`,
    "",
    "Valores estimados. Faça a sua simulação:",
    ENDERECO
  ].join("\n").replace(/\u00a0/g, " ");
}

// No celular abre o menu de compartilhar (WhatsApp etc.); no computador copia o texto
async function compartilhar() {
  const texto = montarResumo();
  const aviso = document.getElementById("avisoCompartilhar");

  if (navigator.share) {
    try {
      await navigator.share({ text: texto });
      return;
    } catch (erro) {
      if (erro.name === "AbortError") return; // a pessoa fechou o menu
    }
  }

  try {
    await navigator.clipboard.writeText(texto);
    aviso.textContent = "Resumo copiado. Agora é só colar na conversa.";
  } catch {
    aviso.textContent = "Não foi possível compartilhar neste navegador.";
  }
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
  document.getElementById("btnCompartilhar").addEventListener("click", compartilhar);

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
