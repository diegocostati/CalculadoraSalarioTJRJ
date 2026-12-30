// ============================================================================
// TELA: lê os campos, chama calcularRemuneracao() (calculo.js) e mostra o resultado
// ============================================================================

// Ao lançar nova versão, altere aqui: o aviso inicial volta a aparecer uma vez
const VERSAO = "1.3";
const CHAVE_AVISO = "calcTJRJ-aviso-aceito";
const ENDERECO = "https://diegocostati.github.io/CalculadoraSalarioTJRJ/";
const INSTAGRAM = "https://www.instagram.com/aprovadostjrjti25/";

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
    // Preenchido só nas opções de AQ ainda não aprovadas (atributo data-hipotese no menu)
    hipoteseAQ: document.getElementById("adicionalQualificacao").selectedOptions[0].dataset.hipotese || "",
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
    padrao: texto("padrao").split(" (")[0]
  };
}

const SELO_HIPOTESE = '<span class="selo-hipotese">Hipótese</span>';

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
    linha(`Adicional de Qualificação (${porcento(entrada.percentualAQ)}) ${entrada.hipoteseAQ ? SELO_HIPOTESE : ""}`, r.adicionalQualificacao, {
      nota: entrada.hipoteseAQ ? `${entrada.hipoteseAQ}, regra ainda não aprovada.` : ""
    }),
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
      <h2>Líquido estimado por mês ${entrada.hipoteseAQ ? SELO_HIPOTESE : ""}</h2>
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

  // Deixa claro quando o AQ escolhido ainda é só uma hipótese
  document.getElementById("avisoHipotese").hidden = !entrada.hipoteseAQ;
  document.getElementById("barraHipotese").hidden = !entrada.hipoteseAQ;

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

// Dados do resumo compartilhado; a pensão entra só no total de descontos
function dadosDoResumo() {
  const entrada = lerFormulario();
  const r = calcularRemuneracao(entrada);
  const { cargo, padrao } = descreverServidor();
  const textoAQ = document.getElementById("adicionalQualificacao").selectedOptions[0].text;

  const detalhes = [
    entrada.qtdTrienios > 0 ? `${entrada.qtdTrienios} ${entrada.qtdTrienios === 1 ? "triênio" : "triênios"}` : "Sem triênios"
  ];
  if (entrada.percentualAQ > 0) detalhes.push(entrada.hipoteseAQ || textoAQ.split(" (")[0]);
  if (r.valorChefia > 0) detalhes.push(entrada.cargoChefia === "dgcg" ? "DG/CG" : entrada.cargoChefia.toUpperCase());

  return {
    cargo: `${cargo}, padrão ${padrao}`,
    detalhes: detalhes.join(" · "),
    hipotese: entrada.hipoteseAQ ? `Simulação hipotética: AQ de ${entrada.percentualAQ}% ainda não aprovado` : "",
    bruto: r.brutoAposTeto,
    descontos: r.brutoAposTeto + r.totalAuxilios - r.liquido,
    auxilios: r.totalAuxilios,
    salario: r.liquido - r.totalAuxilios,
    liquido: r.liquido
  };
}

function montarTexto(d) {
  return [
    "*Simulação de remuneração TJRJ 2026*",
    d.cargo,
    `*Líquido estimado: ${formatarMoeda(d.liquido)}*`,
    ...(d.hipotese ? [`⚠️ *${d.hipotese}*`] : []),
    "",
    `Faça a sua simulação: ${ENDERECO}`,
    "",
    "Comissão de Aprovados de TI no Instagram: @aprovadostjrjti25",
    INSTAGRAM
  ].join("\n").replace(/\u00a0/g, " ");
}

// Desenha o resumo em uma imagem de 1080 x 1350 (formato que o WhatsApp e o Instagram mostram inteiro)
function desenharImagem(d) {
  const tela = document.createElement("canvas");
  tela.width = 1080;
  tela.height = 1350;
  const c = tela.getContext("2d");
  const margem = 84;
  const largura = tela.width - margem * 2;

  const texto = (conteudo, x, y, tamanho, cor, { peso = 400, alinhar = "left" } = {}) => {
    c.fillStyle = cor;
    c.textAlign = alinhar;
    let atual = tamanho;
    do {
      c.font = `${peso} ${atual}px Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
      atual -= 2;
    } while (c.measureText(conteudo).width > largura && atual > 20);
    c.fillText(conteudo, x, y);
  };

  c.fillStyle = "#0f172a";
  c.fillRect(0, 0, tela.width, tela.height);
  c.fillStyle = "#38bdf8";
  c.fillRect(0, 0, tela.width, 14);

  texto("Simulação de remuneração TJRJ 2026", margem, 128, 40, "#7dd3fc", { peso: 700 });
  texto(d.cargo, margem, 212, 52, "#f8fafc", { peso: 700 });
  texto(d.detalhes, margem, 270, 36, "#cbd5e1");

  if (d.hipotese) {
    c.fillStyle = "#fcd34d";
    c.fillRect(0, 290, tela.width, 56);
    texto(d.hipotese, margem, 329, 32, "#1c1917", { peso: 700 });
  }

  texto("Líquido estimado por mês", margem, 404, 36, "#cbd5e1");
  texto(formatarMoeda(d.liquido), margem, 516, 118, "#34d399", { peso: 800 });

  // Barra: para onde vai o dinheiro
  const partes = [[Math.max(0, d.salario), "#38bdf8"], [d.auxilios, "#34d399"], [d.descontos, "#fb7185"]];
  const total = partes.reduce((soma, [valor]) => soma + valor, 0);
  let x = margem;
  for (const [valor, cor] of partes) {
    const tamanho = (valor / total) * largura;
    c.fillStyle = cor;
    c.fillRect(x, 580, Math.max(0, tamanho - 4), 28);
    x += tamanho;
  }

  const linhas = [
    ["Salário após descontos", formatarMoeda(d.salario), "#38bdf8"],
    ["Auxílios", formatarMoeda(d.auxilios), "#34d399"],
    ["Descontos", formatarMoeda(d.descontos), "#fb7185"],
    ["Remuneração bruta", formatarMoeda(d.bruto), null]
  ];
  linhas.forEach(([nome, valor, cor], indice) => {
    const y = 700 + indice * 84;
    if (cor) {
      c.fillStyle = cor;
      c.fillRect(margem, y - 26, 26, 26);
    } else {
      c.fillStyle = "#334155";
      c.fillRect(margem, y - 58, largura, 2);
    }
    texto(nome, margem + (cor ? 46 : 0), y, 38, "#cbd5e1");
    texto(valor, margem + largura, y, 38, "#f8fafc", { peso: 700, alinhar: "right" });
  });

  // Créditos
  c.fillStyle = "#1e293b";
  c.fillRect(0, 1030, tela.width, 320);
  texto("Faça a sua simulação", margem, 1092, 32, "#cbd5e1");
  texto(ENDERECO.replace("https://", "").replace(/\/$/, ""), margem, 1140, 36, "#7dd3fc", { peso: 700 });
  texto("Comissão de Aprovados de TI", margem, 1204, 32, "#cbd5e1");
  texto("Instagram: @aprovadostjrjti25", margem, 1252, 36, "#f8fafc", { peso: 700 });
  texto("Valores estimados. Ferramenta sem vínculo com o TJRJ.", margem, 1312, 28, "#a3b1c6");

  return new Promise(resolver => tela.toBlob(resolver, "image/png"));
}

// No celular abre o menu de compartilhar (WhatsApp etc.); no computador baixa a imagem e copia o texto
async function compartilhar() {
  const dados = dadosDoResumo();
  const texto = montarTexto(dados);
  const aviso = document.getElementById("avisoCompartilhar");
  const imagem = await desenharImagem(dados);
  const arquivo = new File([imagem], "simulacao-tjrj.png", { type: "image/png" });

  if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], text: texto });
      return;
    } catch (erro) {
      if (erro.name === "AbortError") return; // a pessoa fechou o menu
    }
  }

  const link = document.createElement("a");
  link.href = URL.createObjectURL(imagem);
  link.download = arquivo.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);

  try {
    await navigator.clipboard.writeText(texto);
    aviso.textContent = "Imagem baixada e texto copiado. Agora é só enviar na conversa.";
  } catch {
    aviso.textContent = "Imagem baixada. Agora é só enviar na conversa.";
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
