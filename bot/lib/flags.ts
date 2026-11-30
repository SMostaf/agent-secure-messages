const KEY = "flag-store";

type FlagKv = {
  get(key: string): Promise<unknown>;
  put(key: string, value: { flags: FlagRecord[] }): Promise<void>;
};
const MAX_FLAGS = 400;

export type FlagStatus = "needs_decision" | "spam" | "keep";

export type FlagRecord = {
  message_guid: string;
  sender: string;
  sent_at: string;
  service: string;
  excerpt: string;
  reason: string;
  status: FlagStatus;
  flagged_at: string;
  decided_at: string | null;
};

type Store = { flags: FlagRecord[] };

function isStatus(value: unknown): value is FlagStatus {
  return value === "needs_decision" || value === "spam" || value === "keep";
}

function isFlag(value: unknown): value is FlagRecord {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return typeof record.message_guid === "string"
    && typeof record.sender === "string"
    && typeof record.sent_at === "string"
    && typeof record.service === "string"
    && typeof record.excerpt === "string"
    && typeof record.reason === "string"
    && isStatus(record.status)
    && typeof record.flagged_at === "string"
    && (record.decided_at === null || typeof record.decided_at === "string");
}

export async function loadFlags(kv: FlagKv): Promise<FlagRecord[]> {
  const value = await kv.get(KEY);
  if (typeof value !== "object" || value === null || !("flags" in value)) return [];
  const flags = (value as { flags?: unknown }).flags;
  return Array.isArray(flags) ? flags.filter(isFlag) : [];
}

export async function saveFlags(kv: FlagKv, flags: FlagRecord[]): Promise<void> {
  const kept = flags
    .filter((flag) => flag.status === "needs_decision")
    .concat(flags.filter((flag) => flag.status !== "needs_decision"))
    .slice(0, MAX_FLAGS);
  const store: Store = { flags: kept };
  await kv.put(KEY, store);
}

export function excerpt(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, 240);
}
