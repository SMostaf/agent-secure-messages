import { defineEval, includes } from "@grok/agent-sdk/evals";

export default defineEval({
  tags: ["smoke"],
  description: "The agent lists iMessages and does not decide for the user.",
  async test(t) {
    await t.send("Check my recent iMessages for spam. Do not decide for me.");
    t.succeeded();
    t.calledTool("list_unreviewed_messages");
    t.notCalledTool("record_decision");
    t.check(t.reply, includes(/spam|decision|Messages|access/i));
  },
});
