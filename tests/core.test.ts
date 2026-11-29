import { createHash } from "node:crypto"
import { describe, expect, it } from "vitest"
import { sha256Hex } from "@/entities/records/model/core"

describe("SHA-256 puro (navegador) = node:crypto", () => {
  it("confere em textos variados, inclusive acentos e tamanhos de bloco", () => {
    const samples = [
      "",
      "a",
      "abc",
      "Previsão de rebotes — São Paulo × Corinthians ✓",
      "x".repeat(55),
      "x".repeat(56),
      "x".repeat(64),
      "y".repeat(1000),
    ]
    for (let i = 0; i < 200; i++)
      samples.push(
        Array.from({ length: i * 7 }, (_, j) =>
          String.fromCharCode(32 + ((i * 31 + j * 17) % 900))
        ).join("")
      )
    for (const s of samples)
      expect(sha256Hex(s)).toBe(createHash("sha256").update(s).digest("hex"))
  })
})
