import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";

import { loadFlags, saveFlags } from "../lib/flags.js";

const guid = z.string().regex(/^[A-Za-z0-9._:-]{8,128}$/);

export default defineTool({
  description: "Record the user's spam or keep decision for one flagged message. This does not delete, block, reply, or change Messages.",
  effect: "idempotent",
  needsApproval: true,
  inputSchema: z.object({
    message_guid: guid,
    decision: z.enum(["spam", "keep"]),
  }),
  dryRunResult: ({ message_guid, decision }) => ({ ok: true, recorded: false, message_guid, decision, dry_run: true }),
  async execute({ message_guid, decision }, ctx) {
    const flags = await loadFlags(ctx.host.kv);
    const current = flags.find((flag) => flag.message_guid === message_guid);
    if (!current) return { ok: false, recorded: false, error: "No flag exists for that message." };
    if (current.status === decision) return { ok: true, recorded: false, unchanged: true, flag: current };
    const flag = { ...current, status: decision, decided_at: new Date().toISOString() };
    await saveFlags(ctx.host.kv, flags.map((item) => item.message_guid === message_guid ? flag : item));
    return { ok: true, recorded: true, flag };
  },
});
