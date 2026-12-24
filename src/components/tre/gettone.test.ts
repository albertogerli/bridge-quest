import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";

/** Un nome senza immagine è un buco bianco in pagina, e TypeScript non lo vede. */
describe("gettoni", () => {
  it("ogni nome ha la sua immagine", () => {
    const tipo = readFileSync("src/components/tre/gettone.tsx", "utf8").match(/NomeGettone =([\s\S]*?);/)![1];
    const nomi = [...tipo.matchAll(/"([\w-]+)"/g)].map((m) => m[1]);
    expect(nomi.length).toBeGreaterThan(30);
    expect(nomi.filter((n) => !existsSync(`public/3d/gettoni/${n}.webp`))).toEqual([]);
  });
});
