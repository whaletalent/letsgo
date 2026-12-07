// Exit 0 if <login> has admin permission on the repo, 1 otherwise.
import { fileURLToPath } from "node:url";
import { permissionOf, repoFrom } from "../lib/gh";

export const isAdmin = (permission: string): boolean => permission === "admin";

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const login = process.argv[2];
  if (!login) {
    console.error("usage: is-admin.ts <login> [owner/repo]");
    process.exit(2);
  }
  const permission = permissionOf(repoFrom(process.argv[3]), login);
  console.log(`${login}: ${permission}`);
  process.exit(isAdmin(permission) ? 0 : 1);
}
