import { hashPassword } from "../lib/auth.js";
if (!process.env.ADMIN_PASSWORD)
  throw new Error("Set ADMIN_PASSWORD temporarily, then run npm run password");
console.log(await hashPassword(process.env.ADMIN_PASSWORD));
