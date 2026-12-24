import { describe, expect, it } from "vitest";
import { schermataDelGioco } from "./misura-mani";

describe("schermataDelGioco", () => {
  it("dice quale gioco è, in italiano e sotto /en", () => {
    expect(schermataDelGioco("/gioca/mano-del-giorno")).toBe("mano-del-giorno");
    expect(schermataDelGioco("/en/gioca/smazzata")).toBe("smazzata");
    expect(schermataDelGioco("/gioca")).toBe("gioca");
    expect(schermataDelGioco("/")).toBe("home");
    expect(schermataDelGioco("/en")).toBe("home");
  });
  it("non lascia passare identificativi", () => {
    const id = "9adec48d-4448-4afb-a4a0-e4d0f72f40d0";
    expect(schermataDelGioco(`/classi/${id}/compito/${id}`)).toBe("compito");
    expect(schermataDelGioco(`/classi/${id}`)).toBe("classe");
    expect(schermataDelGioco(`/gioca/${id}`)).toBe("gioca");
    expect(schermataDelGioco(`/${id}`)).toBe("home");
  });
});
