export type BeanInput = {
  roasteryId: string;
  roasteryName: string;
  title: string;
  url: string;
  publishedAt: string;
  available: boolean;
  currency: string;
  price: number;
  grams: number;
  pricePer100g: number;
};

export type StoredBean<Id> = BeanInput & { _id: Id; firstSeenAt: number };
export type BeanDoc = BeanInput & { firstSeenAt: number };

export type BeanSyncPlan<Id> = {
  inserts: BeanDoc[];
  patches: { id: Id; doc: BeanDoc }[];
  deletes: Id[];
};

const FIELDS = [
  "roasteryId",
  "roasteryName",
  "title",
  "url",
  "publishedAt",
  "available",
  "currency",
  "price",
  "grams",
  "pricePer100g",
  "firstSeenAt",
] as const;

const sameDoc = (a: BeanDoc, b: BeanDoc) => FIELDS.every((f) => a[f] === b[f]);

export function planBeanSync<Id>(existing: StoredBean<Id>[], beans: BeanInput[], now: number): BeanSyncPlan<Id> {
  const previous = new Map(existing.map((b) => [b.url, b]));
  const newSinceLastSync = existing.length > 0 ? new Date(now).toISOString() : "";
  const claimed = new Set<Id>();
  const plan: BeanSyncPlan<Id> = { inserts: [], patches: [], deletes: [] };
  for (const bean of beans) {
    const seen = previous.get(bean.url);
    const publishedAt = bean.publishedAt || (seen ? seen.publishedAt : newSinceLastSync);
    const doc: BeanDoc = { ...bean, publishedAt, firstSeenAt: seen?.firstSeenAt ?? now };
    if (!seen || claimed.has(seen._id)) {
      plan.inserts.push(doc);
      continue;
    }
    claimed.add(seen._id);
    if (!sameDoc(seen, doc)) plan.patches.push({ id: seen._id, doc });
  }
  for (const old of existing) if (!claimed.has(old._id)) plan.deletes.push(old._id);
  return plan;
}
