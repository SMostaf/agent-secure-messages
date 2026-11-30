import { spawn } from "node:child_process";

const RECIPIENT = "contacttwirl@gmail.com";

export type FlagNotice = {
  message_guid: string;
  sender: string;
  sent_at: string;
  reason: string;
  excerpt: string;
};

function oneLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

export function sendFlagEmail(notice: FlagNotice): Promise<{ email_sent: boolean; email_error?: string }> {
  const subject = oneLine(`iMessage spam flag: ${notice.sender}`).slice(0, 120);
  const body = [
    "A message was flagged as possible spam. Nothing was deleted, blocked, or answered.",
    "",
    `Sender: ${oneLine(notice.sender)}`,
    `Sent: ${oneLine(notice.sent_at)}`,
    `Message: ${oneLine(notice.message_guid)}`,
    `Reason: ${oneLine(notice.reason)}`,
    "",
    "Excerpt:",
    notice.excerpt.slice(0, 240),
    "",
    "Open the local playground and say whether to mark this message spam or keep.",
  ].join("\n");
  const script = `on run argv
    set noteSubject to item 1 of argv
    set noteBody to item 2 of argv
    set noteTo to item 3 of argv
    tell application "Mail"
      set msg to make new outgoing message with properties {subject:noteSubject, content:noteBody, visible:false}
      tell msg
        make new to recipient at end of to recipients with properties {address:noteTo}
        send
      end tell
    end tell
  end run`;
  return new Promise((resolve) => {
    const child = spawn("/usr/bin/osascript", ["-e", script, subject, body, RECIPIENT], { timeout: 25_000 });
    let errorText = "";
    child.stderr.on("data", (chunk) => {
      errorText += String(chunk);
    });
    child.on("error", (error) => resolve({ email_sent: false, email_error: error.message }));
    child.on("close", (code) => {
      if (code === 0) resolve({ email_sent: true });
      else resolve({ email_sent: false, email_error: errorText.trim().slice(0, 300) || `Mail exited ${code}` });
    });
  });
}
