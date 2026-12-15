import "reflect-metadata";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { DatabaseService } from "../db/database.service";
import { AuthRepository } from "../repositories/auth.repository";
import { accountEmail, newPassword } from "../validation/auth.validation";
import { hashPassword } from "./password";

async function readPassword(): Promise<string> {
  if (!process.stdin.isTTY) return readFileSync(0, "utf8").replace(/\r?\n$/, "");

  const mutedOutput = new Writable({ write(_chunk, _encoding, done) { done(); } });
  const terminal = createInterface({ input: process.stdin, output: mutedOutput, terminal: true });
  const abort = new AbortController();
  terminal.on("SIGINT", () => abort.abort());
  try {
    process.stderr.write("Password (hidden): ");
    const password = await terminal.question("", { signal: abort.signal });
    process.stderr.write("\nConfirm password (hidden): ");
    const confirmation = await terminal.question("", { signal: abort.signal });
    if (password !== confirmation) throw new Error("Passwords did not match.");
    return password;
  } finally {
    process.stderr.write("\n");
    terminal.close();
  }
}

async function manageUsers() {
  const [action, address, ...extra] = process.argv.slice(2);
  const commands = ["create", "create-admin", "promote-admin", "reset-password", "disable", "enable", "prune"];
  if (extra.length || (action === "prune" && address) || !commands.includes(action)) {
    throw new Error("Usage: pnpm auth:user <create|create-admin|promote-admin|reset-password|disable|enable> <email> or pnpm auth:user prune");
  }

  const database = new DatabaseService();
  const accounts = new AuthRepository(database);
  try {
    if (action === "prune") {
      console.log(`Removed ${await accounts.pruneExpired()} expired authentication records.`);
      return;
    }

    const parsed = accountEmail.safeParse(address);
    if (!parsed.success) throw new Error("Provide a valid email address.");
    const email = parsed.data;

    if (action === "promote-admin") {
      if (!(await accounts.promoteAdmin(email))) throw new Error("Account not found.");
      console.log(`Admin access is configured for ${email}.`);
      return;
    }

    if (action === "create" || action === "create-admin" || action === "reset-password") {
      const password = newPassword.safeParse(await readPassword());
      if (!password.success) throw new Error("Use a password between 15 and 128 characters.");
      const passwordHash = await hashPassword(password.data);
      if (action !== "reset-password") {
        const role = action === "create-admin" ? "admin" : "staff";
        try {
          await accounts.createUser(email, passwordHash, role);
        } catch (error) {
          if (error instanceof Error && "code" in error && error.code === "ER_DUP_ENTRY") {
            throw new Error("An account already exists for that email.");
          }
          throw error;
        }
        console.log(`Created ${role} account ${email}.`);
        return;
      }

      if (!(await accounts.updateAccount(email, { passwordHash }))) throw new Error("Account not found.");
      console.log(`Updated password and revoked sessions for ${email}.`);
      return;
    }

    const disabled = action === "disable";
    if (!(await accounts.updateAccount(email, { disabled }))) throw new Error("Account not found.");
    console.log(`${disabled ? "Disabled" : "Enabled"} account ${email}.`);
  } finally {
    await database.onModuleDestroy();
  }
}

void manageUsers().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "The authentication command failed.");
  process.exitCode = 1;
});
