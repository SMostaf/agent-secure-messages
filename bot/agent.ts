import { defineAgent } from "@grok/agent-sdk";
import { homedir } from "node:os";
import { join } from "node:path";

export default defineAgent({
  description: "Reads only your iMessages and flags likely spam for your decision.",
  model: {
    id: "grok-4.7",
    params: [
      { id: "reasoning_effort", value: "high" },
      { id: "fast", value: "true" },
    ],
  },
  tools: [],
  local: {
    cwd: join(homedir(), ".cache", "imessage-spam-flag"),
    sandbox: true,
  },
});
