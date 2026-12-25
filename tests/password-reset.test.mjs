import assert from "node:assert/strict";
import { mkdtemp, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const dataDir = await mkdtemp(path.join(os.tmpdir(), "finab-password-reset-"));
process.env.FINAB_DATA_DIR = dataDir;
process.env.FINAB_ADMIN_EMAIL = "owner@example.test";
process.env.FINAB_ADMIN_PASSWORD = "Test-only-owner-password-2026";
process.env.FINAB_SESSION_SECRET = "test-only-session-secret";
const auth = await import("../src/lib/appointments.ts");
const mailer = await import("../src/lib/password-reset-mailer.ts");
const { allowPasswordResetRequest } = await import("../src/lib/password-reset-rate-limit.ts");

try {
  await test("a reset token is single-use and invalidates existing sessions", async () => {
    const owner = (await auth.findUser("owner@example.test"));
    assert.ok(owner);
    const oldSession = auth.createSession(owner);
    assert.ok(await auth.readCurrentSession(oldSession));

    const issued = await auth.issuePasswordResetToken("OWNER@example.test");
    assert.ok(issued?.token);
    assert.equal(issued.user.email, "owner@example.test");
    const publicUsers = await auth.listUsers();
    assert.equal("resetTokenHash" in publicUsers[0], false);
    assert.equal("passwordHash" in publicUsers[0], false);
    assert.equal((await stat(path.join(dataDir, "appointments.json"))).mode & 0o777, 0o600);

    assert.equal(await auth.completePasswordReset(issued.token, "New-owner-password-2026"), true);
    assert.equal(await auth.completePasswordReset(issued.token, "Another-owner-password-2026"), false);
    assert.equal(await auth.readCurrentSession(oldSession), null);

    const updated = await auth.findUser("owner@example.test");
    assert.ok(updated);
    assert.equal(auth.verifyPassword("New-owner-password-2026", updated.passwordHash), true);
    assert.ok(await auth.readCurrentSession(auth.createSession(updated)));
  });

  await test("unknown accounts and expired reset tokens cannot change a password", async () => {
    assert.equal(await auth.issuePasswordResetToken("missing@example.test"), null);
    const issued = await auth.issuePasswordResetToken("owner@example.test");
    assert.ok(issued);
    assert.equal(await auth.completePasswordReset(issued.token, "Expired-owner-password-2026", Date.now() + 31 * 60 * 1000), false);
    const owner = await auth.findUser("owner@example.test");
    assert.ok(owner);
    assert.equal(auth.verifyPassword("New-owner-password-2026", owner.passwordHash), true);
  });

  await test("new accounts require strong passwords and can use the reset flow", async () => {
    await assert.rejects(auth.createDashboardUser({ name: "Test user", email: "short@example.test", phone: "", password: "short", role: "partner" }), /12 et 128/);
    const created = await auth.createDashboardUser({ name: "Test user", email: "partner@example.test", phone: "", password: "Initial-partner-password-2026", role: "partner" });
    const oldSession = auth.createSession(created);
    assert.ok(await auth.readCurrentSession(oldSession));
    const issued = await auth.issuePasswordResetToken(created.email);
    assert.ok(issued);
    assert.equal(await auth.completePasswordReset(issued.token, "Updated-partner-password-2026"), true);
    assert.equal(await auth.readCurrentSession(oldSession), null);
  });

  await test("reset email configuration fails closed and links stay on the FINAB domain", async () => {
    const originalPassword = process.env.FINAB_SMTP_PASSWORD;
    const originalOrigin = process.env.FINAB_PUBLIC_ORIGIN;
    delete process.env.FINAB_SMTP_PASSWORD;
    delete process.env.FINAB_PUBLIC_ORIGIN;
    try {
      assert.equal(mailer.isPasswordResetEmailConfigured(), false);
      process.env.FINAB_SMTP_PASSWORD = "test-only-not-a-real-secret";
      assert.equal(mailer.isPasswordResetEmailConfigured(), true);
      assert.equal(mailer.buildPasswordResetUrl("test-token"), "https://finablasolution.cloud/admin/reset-password?token=test-token");
      assert.equal(mailer.isTrustedResetOrigin("https://attacker.example"), false);
      process.env.FINAB_PUBLIC_ORIGIN = "https://attacker.example";
      assert.throws(() => mailer.buildPasswordResetUrl("test-token"), /Invalid public origin/);
    } finally {
      if (originalPassword === undefined) delete process.env.FINAB_SMTP_PASSWORD;
      else process.env.FINAB_SMTP_PASSWORD = originalPassword;
      if (originalOrigin === undefined) delete process.env.FINAB_PUBLIC_ORIGIN;
      else process.env.FINAB_PUBLIC_ORIGIN = originalOrigin;
    }
  });

  await test("password reset requests are rate limited by address and client", () => {
    const now = 1_000_000;
    for (let count = 0; count < 3; count += 1) assert.equal(allowPasswordResetRequest({ ip: "192.0.2.10", email: "owner@example.test", now }), true);
    assert.equal(allowPasswordResetRequest({ ip: "192.0.2.10", email: "owner@example.test", now }), false);
  });
} finally {
  await rm(dataDir, { recursive: true, force: true });
}
