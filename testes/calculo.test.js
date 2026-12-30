// Rodar no computador: node --test testes/calculo.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {
  calcularRemuneracao, calcularIR, obterPercentualTrienio,
  tabelaChefiaTJRJ, TETO_AUX_CRECHE_INDIVIDUAL, TETO_CONSTITUCIONAL, TETO_INSS
} = require("../calculo.js");

const conferir = (obtido, esperado) => assert.equal(obtido.toFixed(2), esperado.toFixed(2));

test("Técnico A1 sem adicionais", () => {
  const r = calcularRemuneracao({ cargo: "tecnico", padrao: 1 });
  conferir(r.salarioBrutoRemuneratorio, 5685.54);
  conferir(r.rjprevObrigatoria, 795.98);
  conferir(r.ir, 214.28);
  conferir(r.liquido, 9415.28);
});

test("Analista A1 sem adicionais", () => {
  const r = calcularRemuneracao({ cargo: "analista", padrao: 1 });
  conferir(r.salarioBrutoRemuneratorio, 9363.84);
  conferir(r.rjprevObrigatoria, 1186.58);
  conferir(r.ir, 1340.02);
  conferir(r.liquido, 11577.25);
});

// Exemplos do Comunicado 566295 (gov.br/servidor), sobre a Lei 15.270/2025.
// Aceita 1 centavo de diferença: o governo arredonda cada etapa, a calculadora só o final.
test("IR confere com os exemplos oficiais do governo federal", () => {
  const exemplos = [
    // base após deduções, bruto tributável, IR oficial
    [4392.80, 5000.00, 0],
    [4642.80, 5250.00, 89.53],
    [6511.40, 7350.00, 881.91],
    [6511.41, 7350.01, 881.91]
  ];
  for (const [base, bruto, esperado] of exemplos) {
    const ir = calcularIR(base, bruto);
    assert.ok(Math.abs(ir - esperado) <= 0.0101, `bruto ${bruto}: ${ir} x ${esperado}`);
  }
});

test("Triênios: 10% no primeiro, +5% nos seguintes, máximo de 60%", () => {
  assert.equal(obterPercentualTrienio(0), 0);
  assert.equal(obterPercentualTrienio(1), 0.10);
  assert.equal(obterPercentualTrienio(11), 0.60);
  assert.equal(obterPercentualTrienio(12), 0.60);
});

test("Chefia não altera a previdência", () => {
  const sem = calcularRemuneracao({ cargo: "tecnico", padrao: 1 });
  const com = calcularRemuneracao({ cargo: "tecnico", padrao: 1, cargoChefia: "cai-6" });
  conferir(com.rjprevObrigatoria, sem.rjprevObrigatoria);
  conferir(com.salarioBrutoRemuneratorio - sem.salarioBrutoRemuneratorio, 6130.45);
});

test("Teto corta o excedente antes do IR e não atinge os auxílios", () => {
  const r = calcularRemuneracao({ cargo: "analista", padrao: 16, qtdTrienios: 11, cargoChefia: "dgcg" });
  conferir(r.salarioBrutoRemuneratorio, 64850.33);
  conferir(r.abateTeto, 23004.84);
  conferir(r.brutoAposTeto, TETO_CONSTITUCIONAL);
  conferir(r.rjprevObrigatoria, 1186.58);
  conferir(r.ir, 10272.47);
  conferir(r.liquido, 35126.44);
});

test("Abaixo do teto nada é cortado", () => {
  const r = calcularRemuneracao({ cargo: "analista", padrao: 16, qtdTrienios: 11, percentualAQ: 15 });
  conferir(r.abateTeto, 0);
  conferir(r.brutoAposTeto, r.salarioBrutoRemuneratorio);
});

test("Pensão de 20% sobre o bruto", () => {
  const r = calcularRemuneracao({ cargo: "analista", padrao: 1, percentualPensao: 20 });
  conferir(r.pensao, 1872.77);
});

// Fórmula de folha para pensão sobre o rendimento líquido, resolvida para P:
// P = p x (RB - CP - T x (RB - CP) + PD) / (1 - p x T), com p = 0,20, T = 0,275 e PD = 908,73
test("Pensão de 20% sobre o líquido confere com a fórmula usada em folha", () => {
  const r = calcularRemuneracao({ cargo: "analista", padrao: 1, percentualPensao: 20, basePensaoTipo: "liquido" });
  const formula = 0.20 * (8177.263 * 0.725 + 908.73) / (1 - 0.20 * 0.275);
  conferir(r.pensao, formula);
  conferir(r.pensao, 0.20 * (r.brutoAposTeto - r.rjprevObrigatoria - r.ir));
});

test("RJPREV incide só sobre o que passa do teto, e só para quem entrou após 2013", () => {
  const base = { cargo: "analista", padrao: 1, percentualPrevComp: 8.5 };
  conferir(calcularRemuneracao(base).rjprevComplementar, 75.50);
  conferir(calcularRemuneracao({ ...base, regime: "pre2013" }).rjprevComplementar, 0);
});

test("RJPREV: cada alíquota do plano no Analista A1, e zero abaixo do teto do INSS", () => {
  for (const [aliquota, desconto] of [[5.5, 48.86], [6.5, 57.74], [7.5, 66.62], [8.5, 75.50]]) {
    conferir(calcularRemuneracao({ cargo: "analista", padrao: 1, percentualPrevComp: aliquota }).rjprevComplementar, desconto);
    conferir(calcularRemuneracao({ cargo: "tecnico", padrao: 1, percentualPrevComp: aliquota }).rjprevComplementar, 0);
  }
});

test("AQ hipotético (20% e 30%) incide sobre vencimento, GAJ e APJ e está marcado como hipótese", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  for (const [percentual, liquido] of [[20, 12935.00], [30, 13613.88]]) {
    const r = calcularRemuneracao({ cargo: "analista", padrao: 1, percentualAQ: percentual });
    conferir(r.adicionalQualificacao, 9363.84 * percentual / 100);
    conferir(r.liquido, liquido);
    assert.match(html, new RegExp(`value="${percentual}" data-hipotese="[^"]+">Hipótese:`));
  }
});

test("Valores escritos nos menus são iguais aos usados no cálculo", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const emReais = v => v.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+,)/g, ".");
  for (const [codigo, valor] of Object.entries(tabelaChefiaTJRJ)) {
    const opcao = html.match(new RegExp(`value="${codigo}"[^>]*>([^<]*)<`))[1];
    assert.ok(opcao.includes(`R$ ${emReais(valor)}`), `${codigo}: ${opcao}`);
  }
  for (let n = 1; n <= 4; n++) {
    assert.ok(html.includes(`(R$ ${emReais(n * TETO_AUX_CRECHE_INDIVIDUAL)})`), `creche ${n}`);
  }
  assert.ok(html.includes(`teto do INSS (R$ ${emReais(TETO_INSS)})`), "teto do INSS no aviso");
});
