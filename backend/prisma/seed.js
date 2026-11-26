import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

const connectionString =
  process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/campusone?schema=public';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const DEFAULT_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || 'CampusOne@123';

async function main() {
  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, 10);

  // Core departments
  const cse = await prisma.department.upsert({
    where: { code: 'CSE' },
    update: {},
    create: { name: 'Computer Science and Engineering', code: 'CSE' },
  });

  await prisma.department.upsert({
    where: { code: 'ECE' },
    update: {},
    create: { name: 'Electronics and Communication Engineering', code: 'ECE' },
  });

  // Sample course
  await prisma.course.upsert({
    where: { code: 'CS301' },
    update: {},
    create: {
      name: 'Database Management Systems',
      code: 'CS301',
      department_id: cse.id,
      credits: 4,
    },
  });

  // 1. Admin account
  await prisma.user.upsert({
    where: { email: 'admin@campusone.edu' },
    update: {},
    create: {
      name: 'System Administrator',
      email: 'admin@campusone.edu',
      password_hash: passwordHash,
      role: 'admin',
      department_scope: null,
      status: 'active',
    },
  });

  // 2. Higher Authority (Campus-wide Principal / Registrar: department_scope = ALL)
  await prisma.user.upsert({
    where: { email: 'registrar@campusone.edu' },
    update: {},
    create: {
      name: 'Dr. Kavita Nair',
      email: 'registrar@campusone.edu',
      password_hash: passwordHash,
      role: 'authority',
      department_scope: 'ALL',
      status: 'active',
    },
  });

  // 3. Higher Authority (Department HOD scoped to CSE)
  await prisma.user.upsert({
    where: { email: 'hod.cse@campusone.edu' },
    update: {},
    create: {
      name: 'Dr. Arvind Mehta',
      email: 'hod.cse@campusone.edu',
      password_hash: passwordHash,
      role: 'authority',
      department_scope: 'CSE',
      status: 'active',
    },
  });

  // 4. Faculty account
  const facultyUser = await prisma.user.upsert({
    where: { email: 'faculty@campusone.edu' },
    update: {},
    create: {
      name: 'Prof. Neha Kulkarni',
      email: 'faculty@campusone.edu',
      password_hash: passwordHash,
      role: 'faculty',
      department_scope: null,
      status: 'active',
    },
  });

  await prisma.faculty.upsert({
    where: { user_id: facultyUser.id },
    update: {},
    create: {
      user_id: facultyUser.id,
      department: 'CSE',
      designation: 'Associate Professor',
    },
  });

  // 5. Student account
  const studentUser = await prisma.user.upsert({
    where: { email: 'student@campusone.edu' },
    update: {},
    create: {
      name: 'Ananya Sharma',
      email: 'student@campusone.edu',
      password_hash: passwordHash,
      role: 'student',
      department_scope: null,
      status: 'active',
    },
  });

  await prisma.student.upsert({
    where: { user_id: studentUser.id },
    update: {},
    create: {
      user_id: studentUser.id,
      roll_no: 'CO-2026-CSE-001',
      name: 'Ananya Sharma',
      year: 3,
      course: 'B.Tech CSE',
      section: 'A',
      department: 'CSE',
      contact_info: {
        phone: '+91 98220 41145',
        address: 'Lucknow, Uttar Pradesh',
      },
    },
  });

  console.log('Seed completed. Local development accounts are ready.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
