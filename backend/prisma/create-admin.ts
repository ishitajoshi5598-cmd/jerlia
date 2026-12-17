import path from "path";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";

// Support both Docker (env injected by Compose) and local runs from backend/.
dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), "../.env") });

const prisma = new PrismaClient();

const envSchema = z.object({
  ADMIN_EMAIL: z.string().trim().email("ADMIN_EMAIL must be a valid email address"),
  ADMIN_PASSWORD: z.string().min(8, "ADMIN_PASSWORD must be at least 8 characters"),
});

async function main() {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error("Could not create admin account. Set ADMIN_EMAIL and ADMIN_PASSWORD in .env first.");
    for (const issue of parsed.error.issues) {
      console.error(`- ${issue.message}`);
    }
    process.exitCode = 1;
    return;
  }

  const email = parsed.data.ADMIN_EMAIL.toLowerCase();
  const passwordHash = await bcrypt.hash(parsed.data.ADMIN_PASSWORD, 12);

  await prisma.adminUser.upsert({
    where: { email },
    update: { passwordHash },
    create: { email, passwordHash },
  });

  // Never print the password (or its hash).
  console.log(`Admin account is ready for ${email}.`);
}

main()
  .catch(() => {
    console.error("Could not create admin account.");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
