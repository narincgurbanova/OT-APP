import 'dotenv/config';
import postgres from 'postgres';
import bcrypt from 'bcrypt';

const sql = postgres(process.env.DATABASE_URL!, { max: 1 });

type SeedUser = {
  username: string;
  email: string;
  name: string;
  role: 'admin' | 'user' | 'manager' | string;
  password: string;
};

const users: SeedUser[] = [
  {
    username: 'admin',
    email: 'admin@local',
    name: 'Administrator',
    role: 'admin',
    password: 'Admin!123',
  },
  // Add any other demo users here safely; they will be upserted:
  // { username: 'demo', email: 'demo@local', name: 'Demo User', role: 'user', password: 'Demo!123' },
];

async function upsertUser(u: SeedUser) {
  const username = u.username.toLowerCase();
  const email = u.email.toLowerCase();

  const passwordHash = await bcrypt.hash(u.password, 12);

  const rows = await sql/*sql*/`
    INSERT INTO users (username, email, name, role, active, password_hash)
    VALUES (${username}, ${email}, ${u.name}, ${u.role}, true, ${passwordHash})
    ON CONFLICT (username) DO UPDATE
      SET
        email = EXCLUDED.email,
        name = EXCLUDED.name,
        role = EXCLUDED.role,
        active = true
    RETURNING id, username;
  `;
  return rows[0];
}

async function main() {
  console.log('🌱 Starting database seeding...');

  if (!process.env.DATABASE_URL) {
    console.error('❌ DATABASE_URL is not set.');
    process.exit(1);
  }

  try {
    console.log('Creating/updating demo users...');
    for (const u of users) {
      const res = await upsertUser(u);
      console.log(`✓ Upserted user: ${res.username}`);
    }

    console.log('✅ Seeding complete.');
    process.exit(0);
  } catch (err: any) {
    console.error('❌ Seeding failed:', err);
    process.exit(1);
  } finally {
    await sql.end({ timeout: 1_000 });
  }
}

main();
