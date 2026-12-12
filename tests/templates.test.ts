import { describe, expect, it } from "vitest";
import { RECIPES } from "@/lib/recipes";
import { agentForSharing, flowForSharing, lookForSharing, starsOf } from "@/lib/templates";
import type { Step } from "@/lib/workflow";

describe("sharing a workflow", () => {
  const steps: Step[] = [
    { id: "site-url", name: "Site", kind: "text-in", set: { example: "shop.com", value: "my-private-shop.com" } },
    { id: "read", name: "Read", kind: "site", set: { address: "{{site-url}}" } },
    { id: "read2", name: "Read 2", kind: "site", set: { address: "https://secret.example.com/admin" } },
    { id: "ask", name: "Ask", kind: "agent", set: { agent: "3f0f2c2e-1111-4a4a-9b9b-222222222222", task: "Do it" } },
    { id: "ask2", name: "Ask 2", kind: "agent", set: { agent: "image", task: "Draw" } },
    { id: "pic", name: "Pic", kind: "picture", set: { prompt: "a lamp", look: "3f0f2c2e-1111-4a4a-9b9b-333333333333" } },
    { id: "keep", name: "Keep", kind: "save", set: { files: "{{pic}}", project: "3f0f2c2e-1111-4a4a-9b9b-444444444444" } },
    { id: "out", name: "Out", kind: "send", set: { address: "https://hooks.example.com/abc?token=xyz", note: "hi" } },
  ];
  const shared = flowForSharing(steps);
  const byId = Object.fromEntries(shared.map((s) => [s.id, s.set]));

  it("drops the author's own things", () => {
    expect(byId["site-url"]).toEqual({ example: "shop.com" });
    expect(byId.read2!.address).toBe("");
    expect(byId.ask!.agent).toBeUndefined();
    expect(byId.pic!.look).toBeUndefined();
    expect(byId.keep!.project).toBeUndefined();
    expect(byId.out!.address).toBe("");
  });

  it("keeps the words, links between steps and built-in agents", () => {
    expect(byId.read!.address).toBe("{{site-url}}");
    expect(byId.ask2!.agent).toBe("image");
    expect(byId.pic!.prompt).toBe("a lamp");
    expect(byId.out!.note).toBe("hi");
  });

  it("does not change the original", () => {
    expect(steps[0]!.set.value).toBe("my-private-shop.com");
  });

  it("leaves the recipes whole", () => {
    for (const recipe of RECIPES) expect(flowForSharing(recipe.steps).map((s) => s.id)).toEqual(recipe.steps.map((s) => s.id));
  });
});

describe("sharing an agent and a look", () => {
  it("leaves out memory and pictures", () => {
    expect(agentForSharing({ name: "A", purpose: "p", instructions: "do things well", tools: ["look"], budget: 10, asks: "once", memory: "client is Acme" })).not.toHaveProperty("memory");
    expect(lookForSharing({ name: "L", words: "warm", colors: ["#ffffff"], references: ["x"] })).toEqual({ name: "L", words: "warm", colors: ["#ffffff"] });
  });
});

describe("stars", () => {
  it("averages to one place", () => {
    expect(starsOf([])).toBeNull();
    expect(starsOf([5, 4, 4])).toBe(4.3);
  });
});
