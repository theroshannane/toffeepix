import { describe, expect, test } from "vitest";
import { RECIPES } from "@/lib/recipes";
import { columns, fill, newStep, nextTime, problemsIn, slug, waitsFor, type Step } from "@/lib/workflow";
import { decide } from "@/server/runs/flow";

const step = (id: string, kind: Step["kind"], set: Step["set"] = {}, more: Partial<Step> = {}): Step => ({ id, name: id, kind, set, ...more });

describe("a workflow", () => {
  test.each(RECIPES.map((r) => [r.name, r] as const))("the starter \"%s\" is ready to run", (_, recipe) => expect(problemsIn(recipe.steps)).toEqual({}));

  test("steps that need nothing from each other stand side by side", () => {
    const steps = [step("idea", "text-in"), step("a", "picture", { prompt: "{{idea}}" }), step("b", "picture", { prompt: "{{idea}}" }), step("end", "save", { files: ["a", "b"] })];
    expect(columns(steps)).toEqual({ idea: 0, a: 1, b: 1, end: 2 });
  });

  test("everything after a question waits for it", () => {
    const steps = [step("ok", "approve"), step("pic", "picture", { prompt: "a cat" })];
    expect(waitsFor(steps[1]!, steps)).toEqual(["ok"]);
  });

  test("mistakes are found before it runs", () => {
    expect(problemsIn([step("a", "picture", { prompt: "{{later}}" }), step("later", "text-in")])).toEqual({ a: expect.stringContaining("later") });
    expect(problemsIn([step("a", "picture", { prompt: "" })])).toEqual({ a: expect.stringContaining("Fill in") });
    expect(problemsIn([step("w", "write", { ask: "hello" }), step("e", "edit", { file: "w", tool: "cutout" })])).toEqual({ e: expect.stringContaining("does not give a file") });
    expect(problemsIn([step("x", "notify", { message: "hi" }, { when: { step: "nope", is: "yes" } })])).toEqual({ x: expect.stringContaining("yes or no") });
  });

  test("words from other steps are filled in", () => expect(fill("Hello {{ name }}, {{gone}}!", { name: { text: "Asha" } })).toBe("Hello Asha, !"));
  test("names stay unique", () => expect([slug("Make a picture!", []), slug("Make a picture", ["make-a-picture"]), slug("हिन्दी", [])]).toEqual(["make-a-picture", "make-a-picture-2", "step"]));
  test("a new step starts with sensible settings", () => expect(newStep("picture", []).set).toMatchObject({ aspect: "4:5", quality: "standard" }));
});

describe("what happens next", () => {
  const at = "2026-01-01T00:00:00Z";
  const steps = [step("good", "check", { file: "f" }), step("fix", "picture", { prompt: "x" }, { when: { step: "good", is: "no" } }), step("ok", "approve"), step("send", "send", { address: "https://x.y" })];
  test("a step waits, is skipped or goes", () => {
    expect(decide(steps[1]!, { steps, states: {} })).toBe("wait");
    expect(decide(steps[1]!, { steps, states: { good: { status: "done", value: { choice: "yes" }, at } } })).toBe("skip");
    expect(decide(steps[1]!, { steps, states: { good: { status: "done", value: { choice: "no" }, at } } })).toBe("go");
  });
  test("a no stops everything after it", () => {
    const states = { good: { status: "done" as const, value: { choice: "yes" as const }, at }, fix: { status: "skipped" as const, at }, ok: { status: "done" as const, value: { choice: "no" as const }, at } };
    expect(decide(steps[3]!, { steps, states })).toBe("skip");
  });
});

describe("schedules", () => {
  const base = { at: "09:00", weekday: 1, day: 1, zone: "Asia/Kolkata" };
  test("every day, in the person's own time", () => {
    expect(nextTime({ ...base, every: "day" }, new Date("2026-12-12T02:00:00Z")).toISOString()).toBe("2026-12-12T03:30:00.000Z");
    expect(nextTime({ ...base, every: "day" }, new Date("2026-12-12T03:30:00Z")).toISOString()).toBe("2026-12-13T03:30:00.000Z");
  });
  test("every Monday, and on the first of the month", () => {
    expect(nextTime({ ...base, every: "week" }, new Date("2026-12-12T02:00:00Z")).toISOString()).toBe("2026-12-14T03:30:00.000Z");
    expect(nextTime({ ...base, every: "month" }, new Date("2026-12-12T02:00:00Z")).toISOString()).toBe("2027-01-01T03:30:00.000Z");
  });
  test("a clock change does not move it", () => {
    const london = { ...base, zone: "Europe/London", every: "day" as const };
    expect(nextTime(london, new Date("2027-03-27T12:00:00Z")).toISOString()).toBe("2027-03-28T08:00:00.000Z");
    expect(nextTime(london, new Date("2027-03-26T12:00:00Z")).toISOString()).toBe("2027-03-27T09:00:00.000Z");
  });
});
