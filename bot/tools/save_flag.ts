import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";

import { excerpt, loadFlags, saveFlags } from "../lib/flags.js";
import { messageByGuid } from "../lib/messages.js";
import { sendFlagEmail } from "../lib/notify.js";

const guid = z.string().regex(/^[A-Za-z0-9._:-]{8,128}$/);

export default defineTool({
  description: "Record one inbound iMessage as possible spam and email a short notice. The user still decides. Repeating the same message does not send another email. This does not delete, block, reply, or mark the message read.",
  effect: "idempotent",
  inputSchema: z.object({
    message_guid: guid,
    reason: z.string().trim().min(8).max(280),
  }),
  dryRunResult: ({ message_guid }) => ({ ok: true, recorded: false, message_guid, dry_run: true }),
  async execute({ message_guid, reason }, ctx) {
    const flags = await loadFlags(ctx.host.kv);
    const existing = flags.find((flag) => flag.message_guid === message_guid);
    if (existing) return { ok: true, recorded: false, already_flagged: true, flag: existing };
    const read = messageByGuid(message_guid);
    if (!read.ok) return { ok: false, recorded: false, error: read.error };
    if (!read.message) return { ok: false, recorded: false, error: "That inbound message was not found." };
    const flag = {
      message_guid,
      sender: read.message.sender,
      sent_at: read.message.sent_at,
      service: read.message.service,
      excerpt: excerpt(read.message.text),
      reason,
      status: "needs_decision" as const,
      flagged_at: new Date().toISOString(),
      decided_at: null,
    };
    await saveFlags(ctx.host.kv, [flag, ...flags]);
    const mailed = ctx.session.purpose === "eval"
      ? { email_sent: false, email_skipped: "eval" }
      : await sendFlagEmail(flag);
    return { ok: true, recorded: true, flag, ...mailed };
  },
});
