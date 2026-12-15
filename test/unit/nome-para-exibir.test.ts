import { describe, expect, it } from "vitest";
import { nomeParaExibir } from "@/lib/dominio/catalogo";

// Quebra de linha do nome do item (pedido da equipe na homologação da SPEC-030, 15/12/2026): na tela, o número e a
// unidade logo depois dele ficam na mesma linha ("300 mL"). O nome gravado não muda.

const NBSP = " ";

describe("nomeParaExibir", () => {
  it("junta o número e a unidade curta que vem depois dele", () => {
    expect(nomeParaExibir("Shampoo Hidratante 300 mL")).toBe(`Shampoo Hidratante 300${NBSP}mL`);
    expect(nomeParaExibir("Máscara de Hidratação 250 g")).toBe(`Máscara de Hidratação 250${NBSP}g`);
    expect(nomeParaExibir("Máscara Profissional (balde 1 kg)")).toBe(`Máscara Profissional (balde 1${NBSP}kg)`);
    expect(nomeParaExibir("Óleo 1,5 L e 2 un")).toBe(`Óleo 1,5${NBSP}L e 2${NBSP}un`);
  });

  it("não muda o que já está junto, as palavras longas nem o texto sem número", () => {
    expect(nomeParaExibir("Condicionador Phytoervas Iluminador 500mL")).toBe("Condicionador Phytoervas Iluminador 500mL");
    expect(nomeParaExibir("Kit 2 Escovas")).toBe("Kit 2 Escovas");
    expect(nomeParaExibir("Corte feminino")).toBe("Corte feminino");
    expect(nomeParaExibir("")).toBe("");
  });

  it("junta só o espaço, mesmo quando há mais de um", () => {
    expect(nomeParaExibir("Água 500   ml")).toBe(`Água 500${NBSP}ml`);
  });
});
