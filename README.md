# agent-secure-messages
Filter out imessages with social engineering, impersonation and smishing attacks

## steps
Run npx --yes "@grok/agent-sdk@0.7.4" validate --dir <project>/imessage-spam-flag

Run npx --yes "@grok/agent-sdk@0.7.4" deploy --dir <project>/imessage-spam-flag --dry-run

Run npx --yes "@grok/agent-sdk@0.7.4" deploy --dir <project>/imessage-spam-flag in your own terminal. Save the alias token in a password manager. The command prints it once

Run npx --yes "@grok/agent-sdk@0.7.4" session create --slug imessage-spam-flag --message "Check my recent iMessages for spam. Do not decide for me." --wait
