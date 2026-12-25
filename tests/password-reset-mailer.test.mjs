import assert from "node:assert/strict";
import net from "node:net";
import test from "node:test";
import { sendPasswordResetEmail } from "../src/lib/password-reset-mailer.ts";

await test("configured mailer sends a reset link over the configured SMTP transport", async () => {
  const previous = Object.fromEntries(["FINAB_SMTP_HOST", "FINAB_SMTP_PORT", "FINAB_SMTP_SECURE", "FINAB_SMTP_USER", "FINAB_SMTP_PASSWORD", "FINAB_SMTP_FROM", "FINAB_PUBLIC_ORIGIN"].map((key) => [key, process.env[key]]));
  let received = "";
  let authOk = false;
  const server = net.createServer((socket) => {
    socket.write("220 localhost ESMTP\r\n");
    let buffer = "";
    let inData = false;
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      let newline;
      while ((newline = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, newline).replace(/\r$/, "");
        buffer = buffer.slice(newline + 1);
        if (inData) {
          if (line === ".") {
            inData = false;
            socket.write("250 Message accepted\r\n");
          } else {
            received += `${line}\n`;
          }
        } else if (/^EHLO\s/i.test(line) || /^HELO\s/i.test(line)) {
          socket.write("250-localhost\r\n250-AUTH PLAIN LOGIN\r\n250 SIZE 1048576\r\n");
        } else if (/^AUTH PLAIN\s/i.test(line)) {
          const encoded = line.split(/\s+/).at(-1) || "";
          const decoded = Buffer.from(encoded, "base64").toString("utf8");
          authOk = decoded.includes("test-mailbox-password");
          socket.write(authOk ? "235 Authentication successful\r\n" : "535 Authentication failed\r\n");
        } else if (/^MAIL FROM:/i.test(line) || /^RCPT TO:/i.test(line)) {
          socket.write("250 OK\r\n");
        } else if (/^DATA$/i.test(line)) {
          inData = true;
          socket.write("354 End data with <CR><LF>.<CR><LF>\r\n");
        } else if (/^RSET$/i.test(line)) {
          socket.write("250 Reset\r\n");
        } else if (/^QUIT$/i.test(line)) {
          socket.write("221 Bye\r\n");
          socket.end();
        } else {
          socket.write("250 OK\r\n");
        }
      }
    });
  });

  try {
    process.env.FINAB_SMTP_HOST = "127.0.0.1";
    process.env.FINAB_SMTP_PORT = "0";
    process.env.FINAB_SMTP_SECURE = "false";
    process.env.FINAB_SMTP_USER = "contact@finablasolution.cloud";
    process.env.FINAB_SMTP_PASSWORD = "test-mailbox-password";
    process.env.FINAB_SMTP_FROM = "contact@finablasolution.cloud";
    process.env.FINAB_PUBLIC_ORIGIN = "https://finablasolution.cloud";
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    assert.ok(address && typeof address === "object");
    process.env.FINAB_SMTP_PORT = String(address.port);

    await sendPasswordResetEmail({ to: "owner@example.test", name: "Test Owner", token: "test-one-time-token" });
    assert.equal(authOk, true);
    const normalizedMail = received.replace(/=\r?\n/g, "").replace(/=3D/g, "=");
    assert.match(received, /Subject: =\?UTF-8\?Q\?/);
    assert.ok(normalizedMail.includes("https://finablasolution.cloud/admin/reset-password?token=test-one-time-token"));
    assert.doesNotMatch(normalizedMail, /test-mailbox-password/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
