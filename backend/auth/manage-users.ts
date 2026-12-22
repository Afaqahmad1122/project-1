import "reflect-metadata";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { DatabaseService } from "../db/database.service";
import { AuthRepository } from "../repositories/auth.repository";
import { accountEmail, accountLogin, newPassword } from "../validation/auth.validation";
import { existingOrganizationId, superAdminUsername } from "./auth-session";
import { hashPassword } from "./password";

const usage = [
  "Usage: pnpm auth:user <create|create-admin|promote-admin> <email>",
  "       pnpm auth:user <reset-password|disable|enable> <email-or-username>",
  "       pnpm auth:user <create-super-admin|prune>",
  "       pnpm auth:user --help",
].join("\n");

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
  if ((action === "--help" || action === "-h") && address === undefined) {
    console.log(usage);
    return;
  }

  const commands = ["create", "create-admin", "promote-admin", "create-super-admin", "reset-password", "disable", "enable", "prune"];
  const needsAddress = action !== "prune" && action !== "create-super-admin";
  if (extra.length || (!needsAddress && address) || !commands.includes(action)) {
    throw new Error(usage);
  }

  let login: string = superAdminUsername;
  if (needsAddress) {
    const managesExisting = ["reset-password", "disable", "enable"].includes(action);
    const parsed = (managesExisting ? accountLogin : accountEmail).safeParse(address);
    if (!parsed.success) throw new Error("Provide a valid account identifier.");
    login = parsed.data;
  }

  const database = new DatabaseService();
  const accounts = new AuthRepository(database);
  try {
    if (action === "prune") {
      console.log(`Removed ${await accounts.pruneExpired()} expired authentication records.`);
      return;
    }

    if (action === "promote-admin") {
      if (!(await accounts.promoteAdmin(login))) throw new Error("Account not found.");
      console.log(`Admin access is configured for ${login}.`);
      return;
    }

    if (action === "create" || action === "create-admin" || action === "create-super-admin" || action === "reset-password") {
      const password = newPassword.safeParse(await readPassword());
      if (!password.success) throw new Error("Use a password between 15 and 128 characters.");
      const passwordHash = await hashPassword(password.data);
      if (action !== "reset-password") {
        const role = action === "create-admin" ? "admin" : "staff";
        try {
          if (action === "create-super-admin") {
            await accounts.createSuperAdmin(passwordHash);
          } else {
            await accounts.createUser(login, passwordHash, role, existingOrganizationId);
          }
        } catch (error) {
          if (error instanceof Error && "code" in error && error.code === "ER_DUP_ENTRY") {
            throw new Error(`An account already exists for ${login}.`);
          }
          throw error;
        }
        console.log(`Created ${action === "create-super-admin" ? "super admin" : role} account ${login}.`);
        return;
      }

      if (!(await accounts.updateAccount(login, { passwordHash }))) throw new Error("Account not found.");
      console.log(`Updated password and revoked sessions for ${login}.`);
      return;
    }

    const disabled = action === "disable";
    if (!(await accounts.updateAccount(login, { disabled }))) throw new Error("Account not found.");
    console.log(`${disabled ? "Disabled" : "Enabled"} account ${login}.`);
  } finally {
    await database.onModuleDestroy();
  }
}

void manageUsers().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "The authentication command failed.");
  process.exitCode = 1;
});
