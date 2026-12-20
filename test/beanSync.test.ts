import { describe, expect, test } from "bun:test";
import { planBeanSync, type BeanInput, type StoredBean } from "../src/beanSync.ts";

const bean = (url: string, over: Partial<BeanInput> = {}): BeanInput => ({
  roasteryId: "r",
  roasteryName: "R",
  title: url,
  url,
  publishedAt: "2026-01-01T00:00:00.000Z",
  available: true,
  currency: "USD",
  price: 20,
  grams: 250,
  pricePer100g: 8,
  ...over,
});

const stored = (id: string, input: BeanInput, firstSeenAt = 1): StoredBean<string> => ({ ...input, _id: id, firstSeenAt });

describe("planBeanSync", () => {
  test("writes nothing when the feed is unchanged", () => {
    const plan = planBeanSync([stored("a", bean("u1")), stored("b", bean("u2"))], [bean("u1"), bean("u2")], 100);
    expect(plan).toEqual({ inserts: [], patches: [], deletes: [] });
  });

  test("patches only changed beans and keeps firstSeenAt", () => {
    const plan = planBeanSync([stored("a", bean("u1"), 5), stored("b", bean("u2"))], [bean("u1", { price: 25 }), bean("u2")], 100);
    expect(plan.inserts).toEqual([]);
    expect(plan.deletes).toEqual([]);
    expect(plan.patches).toEqual([{ id: "a", doc: { ...bean("u1", { price: 25 }), firstSeenAt: 5 } }]);
  });

  test("inserts new beans and deletes missing ones", () => {
    const now = Date.parse("2026-06-01T00:00:00.000Z");
    const plan = planBeanSync([stored("a", bean("u1")), stored("b", bean("u2"))], [bean("u1"), bean("u3", { publishedAt: "" })], now);
    expect(plan.deletes).toEqual(["b"]);
    expect(plan.patches).toEqual([]);
    expect(plan.inserts).toEqual([{ ...bean("u3", { publishedAt: new Date(now).toISOString() }), firstSeenAt: now }]);
  });

  test("first sync of a shop leaves publishedAt empty", () => {
    const plan = planBeanSync<string>([], [bean("u1", { publishedAt: "" })], 100);
    expect(plan.inserts).toEqual([{ ...bean("u1", { publishedAt: "" }), firstSeenAt: 100 }]);
  });

  test("carries over publishedAt when the feed omits it", () => {
    const plan = planBeanSync([stored("a", bean("u1"))], [bean("u1", { publishedAt: "" })], 100);
    expect(plan).toEqual({ inserts: [], patches: [], deletes: [] });
  });

  test("duplicate urls in the feed stay as separate rows", () => {
    const plan = planBeanSync([stored("a", bean("u1"))], [bean("u1"), bean("u1")], 100);
    expect(plan.inserts).toHaveLength(1);
    expect(plan.deletes).toEqual([]);
  });
});
