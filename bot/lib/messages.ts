import { realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const TEXT_LIMIT = 1000;

export type InboundMessage = {
  message_guid: string;
  sender: string;
  sent_at: string;
  service: string;
  text: string;
};

export type MessageRead =
  | { ok: true; messages: InboundMessage[] }
  | { ok: false; error: string };

function databasePath(): string {
  const directory = realpathSync(join(homedir(), "Library", "Messages"));
  const database = realpathSync(join(directory, "chat.db"));
  if (database !== join(directory, "chat.db")) {
    throw new Error("The Messages database is not the local chat store.");
  }
  return database;
}

function accessError(error: unknown): string {
  const message = error instanceof Error ? error.message : "The Messages database could not be opened.";
  if (/operation not permitted|authorization|EPERM|SQLITE_CANTOPEN|unable to open/i.test(message)) {
    return "Messages could not be opened. Grant Full Disk Access to the app running this agent, then try again.";
  }
  if (/no such file|ENOENT/i.test(message)) {
    return "No local Messages database was found on this Mac.";
  }
  return "The Messages database could not be read.";
}

function sentAt(value: bigint | number | null): string {
  if (value === null) return "unknown";
  const raw = typeof value === "bigint" ? value : BigInt(Math.trunc(value));
  const nanos = raw > 10_000_000_000_000n ? raw : raw * 1_000_000_000n;
  const instant = new Date(Date.UTC(2001, 0, 1) + Number(nanos / 1_000_000n));
  return Number.isNaN(instant.getTime()) ? "unknown" : instant.toISOString();
}

function readRows(limit: number, guid?: string): InboundMessage[] {
  const database = new DatabaseSync(databasePath(), { readOnly: true, readBigInts: true });
  try {
    const statement = database.prepare(`
      SELECT m.guid AS guid, h.id AS sender, m.text AS text, m.service AS service, m.date AS sent_raw
      FROM message m
      LEFT JOIN handle h ON h.ROWID = m.handle_id
      WHERE m.is_from_me = 0
        AND IFNULL(m.associated_message_type, 0) = 0
        AND m.text IS NOT NULL
        AND length(trim(m.text)) > 0
        AND (? IS NULL OR m.guid = ?)
      ORDER BY m.date DESC
      LIMIT ?
    `);
    return statement.all(guid ?? null, guid ?? null, limit).flatMap((row) => {
      if (typeof row !== "object" || row === null) return [];
      const record = row as Record<string, unknown>;
      if (typeof record.guid !== "string" || typeof record.text !== "string") return [];
      const sent = record.sent_raw;
      return [{
        message_guid: record.guid,
        sender: typeof record.sender === "string" && record.sender ? record.sender : "unknown",
        sent_at: sentAt(typeof sent === "bigint" || typeof sent === "number" ? sent : null),
        service: typeof record.service === "string" && record.service ? record.service : "iMessage",
        text: record.text.slice(0, TEXT_LIMIT),
      }];
    });
  } finally {
    database.close();
  }
}

export function listInbound(limit: number): MessageRead {
  try {
    return { ok: true, messages: readRows(limit) };
  } catch (error) {
    return { ok: false, error: accessError(error) };
  }
}

export function messageByGuid(guid: string): { ok: true; message?: InboundMessage } | { ok: false; error: string } {
  try {
    return { ok: true, message: readRows(1, guid)[0] };
  } catch (error) {
    return { ok: false, error: accessError(error) };
  }
}
