import 'dotenv/config';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

const connectionString =
  process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/campusone?schema=public';

const poolMax = Number(process.env.PG_POOL_MAX);
const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString,
    ...(Number.isFinite(poolMax) && poolMax > 0 ? { max: poolMax } : {}),
  }),
});

const DEFAULT_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || 'CampusOne@123';
const DEMO_DEVICE_API_KEY = process.env.SEED_DEVICE_API_KEY || 'campusone-demo-device-key-2026';

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

async function main() {
  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, 10);

  // 1. Departments / Branches
  const cse = await prisma.department.upsert({
    where: { code: 'CSE' },
    update: {},
    create: { name: 'Computer Science and Engineering', code: 'CSE' },
  });

  const ece = await prisma.department.upsert({
    where: { code: 'ECE' },
    update: {},
    create: { name: 'Electronics and Communication Engineering', code: 'ECE' },
  });

  const me = await prisma.department.upsert({
    where: { code: 'ME' },
    update: {},
    create: { name: 'Mechanical Engineering', code: 'ME' },
  });

  // 2. Classes / Cohorts (Course + Branch + Year + Section)
  const cse3A = await prisma.classSection.upsert({
    where: {
      department_id_program_year_section: {
        department_id: cse.id,
        program: 'B.Tech CSE',
        year: 3,
        section: 'A',
      },
    },
    update: {},
    create: {
      name: 'B.Tech CSE — Year 3 · Sec A',
      department_id: cse.id,
      program: 'B.Tech CSE',
      year: 3,
      section: 'A',
      room: 'LH-201',
      academic_year: '2026-27',
    },
  });

  const cse3B = await prisma.classSection.upsert({
    where: {
      department_id_program_year_section: {
        department_id: cse.id,
        program: 'B.Tech CSE',
        year: 3,
        section: 'B',
      },
    },
    update: {},
    create: {
      name: 'B.Tech CSE — Year 3 · Sec B',
      department_id: cse.id,
      program: 'B.Tech CSE',
      year: 3,
      section: 'B',
      room: 'LH-202',
      academic_year: '2026-27',
    },
  });

  const ece2A = await prisma.classSection.upsert({
    where: {
      department_id_program_year_section: {
        department_id: ece.id,
        program: 'B.Tech ECE',
        year: 2,
        section: 'A',
      },
    },
    update: {},
    create: {
      name: 'B.Tech ECE — Year 2 · Sec A',
      department_id: ece.id,
      program: 'B.Tech ECE',
      year: 2,
      section: 'A',
      room: 'EC-105',
      academic_year: '2026-27',
    },
  });

  await prisma.classSection.upsert({
    where: {
      department_id_program_year_section: {
        department_id: me.id,
        program: 'B.Tech ME',
        year: 2,
        section: 'A',
      },
    },
    update: {},
    create: {
      name: 'B.Tech ME — Year 2 · Sec A',
      department_id: me.id,
      program: 'B.Tech ME',
      year: 2,
      section: 'A',
      room: 'ME-102',
      academic_year: '2026-27',
    },
  });

  // 3. Courses / Subjects
  const cs301 = await prisma.course.upsert({
    where: { code: 'CS301' },
    update: {},
    create: { name: 'Database Management Systems', code: 'CS301', department_id: cse.id, credits: 4 },
  });

  const cs302 = await prisma.course.upsert({
    where: { code: 'CS302' },
    update: {},
    create: { name: 'Operating Systems', code: 'CS302', department_id: cse.id, credits: 4 },
  });

  const cs303 = await prisma.course.upsert({
    where: { code: 'CS303' },
    update: {},
    create: { name: 'Computer Networks', code: 'CS303', department_id: cse.id, credits: 3 },
  });

  const ec201 = await prisma.course.upsert({
    where: { code: 'EC201' },
    update: {},
    create: { name: 'Digital Signal Processing', code: 'EC201', department_id: ece.id, credits: 4 },
  });

  // 4. Core Role Users
  const adminUser = await prisma.user.upsert({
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

  const registrarUser = await prisma.user.upsert({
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

  const hodCseUser = await prisma.user.upsert({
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

  // Faculty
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

  const cseFaculty = await prisma.faculty.upsert({
    where: { user_id: facultyUser.id },
    update: {},
    create: {
      user_id: facultyUser.id,
      department: 'CSE',
      designation: 'Associate Professor',
    },
  });

  const facultyUser2 = await prisma.user.upsert({
    where: { email: 'faculty.ece@campusone.edu' },
    update: {},
    create: {
      name: 'Dr. Siddharth Rao',
      email: 'faculty.ece@campusone.edu',
      password_hash: passwordHash,
      role: 'faculty',
      department_scope: null,
      status: 'active',
    },
  });

  const eceFaculty = await prisma.faculty.upsert({
    where: { user_id: facultyUser2.id },
    update: {},
    create: {
      user_id: facultyUser2.id,
      department: 'ECE',
      designation: 'Professor',
    },
  });

  // 5. Students across multiple classes & branches
  const studentSpecs = [
    {
      email: 'student@campusone.edu',
      name: 'Ananya Sharma',
      roll_no: 'CO-2026-CSE-001',
      year: 3,
      course: 'B.Tech CSE',
      section: 'A',
      department: 'CSE',
      class_id: cse3A.id,
      fingerprint_template_ref: 'FP-TPL-CSE-001',
      contact_info: {
        phone: '+91 98220 41145',
        guardian_name: 'Rajesh Sharma',
        guardian_phone: '+91 98220 41100',
        address: 'Kanpur, Uttar Pradesh',
      },
    },
    {
      email: 'rohan.verma@campusone.edu',
      name: 'Rohan Verma',
      roll_no: 'CO-2026-CSE-002',
      year: 3,
      course: 'B.Tech CSE',
      section: 'A',
      department: 'CSE',
      class_id: cse3A.id,
      fingerprint_template_ref: 'FP-TPL-CSE-002',
      contact_info: {
        phone: '+91 98390 12345',
        guardian_name: 'Sunil Verma',
        guardian_phone: '+91 98390 12300',
        address: 'Lucknow, Uttar Pradesh',
      },
    },
    {
      email: 'meera.joshi@campusone.edu',
      name: 'Meera Joshi',
      roll_no: 'CO-2026-CSE-003',
      year: 3,
      course: 'B.Tech CSE',
      section: 'B',
      department: 'CSE',
      class_id: cse3B.id,
      fingerprint_template_ref: 'FP-TPL-CSE-003',
      contact_info: {
        phone: '+91 97110 55432',
        guardian_name: 'Prakash Joshi',
        guardian_phone: '+91 97110 55400',
        address: 'Kanpur, Uttar Pradesh',
      },
    },
    {
      email: 'kabir.singh@campusone.edu',
      name: 'Kabir Singh',
      roll_no: 'CO-2026-ECE-001',
      year: 2,
      course: 'B.Tech ECE',
      section: 'A',
      department: 'ECE',
      class_id: ece2A.id,
      fingerprint_template_ref: 'FP-TPL-ECE-001',
      contact_info: {
        phone: '+91 99180 77812',
        guardian_name: 'Mahendra Singh',
        guardian_phone: '+91 99180 77800',
        address: 'Varanasi, Uttar Pradesh',
      },
    },
  ];

  const seededStudents = [];
  for (const spec of studentSpecs) {
    const u = await prisma.user.upsert({
      where: { email: spec.email },
      update: {},
      create: {
        name: spec.name,
        email: spec.email,
        password_hash: passwordHash,
        role: 'student',
        department_scope: null,
        status: 'active',
      },
    });

    const st = await prisma.student.upsert({
      where: { user_id: u.id },
      update: { class_id: spec.class_id, fingerprint_template_ref: spec.fingerprint_template_ref },
      create: {
        user_id: u.id,
        roll_no: spec.roll_no,
        name: spec.name,
        year: spec.year,
        course: spec.course,
        section: spec.section,
        department: spec.department,
        class_id: spec.class_id,
        fingerprint_template_ref: spec.fingerprint_template_ref,
        contact_info: spec.contact_info,
      },
    });
    seededStudents.push(st);
  }

  const [ananya, rohan, meera, kabir] = seededStudents;

  // 6. Weekly Timetable Slots linked to classes
  const existingSlots = await prisma.timetable.count();
  if (existingSlots === 0) {
    await prisma.timetable.createMany({
      data: [
        {
          course_id: cs301.id,
          faculty_id: cseFaculty.id,
          class_id: cse3A.id,
          room: 'LH-201',
          day: 'Monday',
          start_time: '09:00',
          end_time: '10:00',
          section: 'A',
        },
        {
          course_id: cs302.id,
          faculty_id: cseFaculty.id,
          class_id: cse3A.id,
          room: 'LH-201',
          day: 'Monday',
          start_time: '11:00',
          end_time: '12:00',
          section: 'A',
        },
        {
          course_id: cs303.id,
          faculty_id: cseFaculty.id,
          class_id: cse3A.id,
          room: 'LAB-104',
          day: 'Tuesday',
          start_time: '10:00',
          end_time: '11:30',
          section: 'A',
        },
        {
          course_id: cs301.id,
          faculty_id: cseFaculty.id,
          class_id: cse3A.id,
          room: 'LH-201',
          day: 'Wednesday',
          start_time: '09:00',
          end_time: '10:00',
          section: 'A',
        },
        {
          course_id: cs302.id,
          faculty_id: cseFaculty.id,
          class_id: cse3A.id,
          room: 'LH-204',
          day: 'Thursday',
          start_time: '14:00',
          end_time: '15:00',
          section: 'A',
        },
        {
          course_id: cs303.id,
          faculty_id: cseFaculty.id,
          class_id: cse3A.id,
          room: 'LH-201',
          day: 'Friday',
          start_time: '10:00',
          end_time: '11:00',
          section: 'A',
        },
        {
          course_id: cs301.id,
          faculty_id: cseFaculty.id,
          class_id: cse3B.id,
          room: 'LH-202',
          day: 'Tuesday',
          start_time: '14:00',
          end_time: '15:00',
          section: 'B',
        },
        {
          course_id: ec201.id,
          faculty_id: eceFaculty.id,
          class_id: ece2A.id,
          room: 'EC-105',
          day: 'Monday',
          start_time: '09:00',
          end_time: '10:00',
          section: 'A',
        },
        {
          course_id: ec201.id,
          faculty_id: eceFaculty.id,
          class_id: ece2A.id,
          room: 'EC-LAB-2',
          day: 'Wednesday',
          start_time: '14:00',
          end_time: '16:00',
          section: 'A',
        },
      ],
    });
  } else {
    // Link existing slots without class_id to their matching class
    await prisma.timetable.updateMany({
      where: { class_id: null, section: 'A', course_id: { in: [cs301.id, cs302.id, cs303.id] } },
      data: { class_id: cse3A.id },
    });
    await prisma.timetable.updateMany({
      where: { class_id: null, section: 'A', course_id: ec201.id },
      data: { class_id: ece2A.id },
    });
  }

  // 7. Biometric Devices (classroom, lab, library)
  const keyHash = sha256(DEMO_DEVICE_API_KEY);
  await prisma.device.upsert({
    where: { device_code: 'BIO-LH201-01' },
    update: {},
    create: {
      device_code: 'BIO-LH201-01',
      type: 'classroom',
      mapped_room: 'LH-201',
      api_key_hash: keyHash,
      is_active: true,
    },
  });
  await prisma.device.upsert({
    where: { device_code: 'BIO-LAB104-01' },
    update: {},
    create: {
      device_code: 'BIO-LAB104-01',
      type: 'lab',
      mapped_room: 'LAB-104',
      api_key_hash: keyHash,
      is_active: true,
    },
  });
  await prisma.device.upsert({
    where: { device_code: 'BIO-LIB-MAIN' },
    update: {},
    create: {
      device_code: 'BIO-LIB-MAIN',
      type: 'library',
      mapped_room: 'Central Library',
      api_key_hash: keyHash,
      is_active: true,
    },
  });

  // 8. Sample Attendance History (for Student Dashboard charts & date drilldown)
  const attendanceCount = await prisma.attendance.count();
  if (attendanceCount === 0) {
    const now = Date.now();
    const daysAgo = (d, hour = 9) => {
      const dt = new Date(now - d * 24 * 60 * 60 * 1000);
      dt.setHours(hour, 10, 0, 0);
      return dt;
    };

    await prisma.attendance.createMany({
      data: [
        { student_id: ananya.id, course_id: cs301.id, source: 'biometric', status: 'present', timestamp: daysAgo(6, 9) },
        { student_id: ananya.id, course_id: cs302.id, source: 'manual', status: 'present', timestamp: daysAgo(6, 11) },
        { student_id: ananya.id, course_id: cs303.id, source: 'biometric', status: 'absent', timestamp: daysAgo(5, 10) },
        { student_id: ananya.id, course_id: cs301.id, source: 'biometric', status: 'present', timestamp: daysAgo(4, 9) },
        { student_id: ananya.id, course_id: cs302.id, source: 'manual', status: 'late', timestamp: daysAgo(3, 14) },
        { student_id: ananya.id, course_id: cs303.id, source: 'biometric', status: 'present', timestamp: daysAgo(2, 10) },
        { student_id: ananya.id, course_id: cs301.id, source: 'biometric', status: 'present', timestamp: daysAgo(1, 9) },
        { student_id: ananya.id, course_id: cs302.id, source: 'manual', status: 'absent', timestamp: daysAgo(1, 11) },
        { student_id: rohan.id, course_id: cs301.id, source: 'biometric', status: 'present', timestamp: daysAgo(2, 9) },
        { student_id: rohan.id, course_id: cs302.id, source: 'manual', status: 'present', timestamp: daysAgo(1, 11) },
        { student_id: meera.id, course_id: cs301.id, source: 'manual', status: 'present', timestamp: daysAgo(2, 14) },
        { student_id: kabir.id, course_id: ec201.id, source: 'biometric', status: 'present', timestamp: daysAgo(2, 9) },
      ],
    });
  }

  // 9. Sample Fees, Payments, Fines & Exam Forms
  const feeCount = await prisma.fee.count();
  if (feeCount === 0) {
    const fee1 = await prisma.fee.create({
      data: {
        student_id: ananya.id,
        label: 'Odd Semester Tuition & Lab Fee (2026-27)',
        total_amount: 65000,
        paid_amount: 45000,
        due_date: new Date('2026-12-15T00:00:00.000Z'),
        status: 'partial',
        payments: {
          create: [
            {
              amount: 25000,
              method: 'UPI',
              reference_no: 'TXN-2026-88410',
              paid_at: new Date('2026-08-12T10:30:00.000Z'),
              recorded_by: registrarUser.id,
            },
            {
              amount: 20000,
              method: 'NetBanking',
              reference_no: 'TXN-2026-91204',
              paid_at: new Date('2026-10-04T14:15:00.000Z'),
              recorded_by: registrarUser.id,
            },
          ],
        },
      },
    });
    void fee1;

    await prisma.fee.create({
      data: {
        student_id: rohan.id,
        label: 'Odd Semester Tuition & Lab Fee (2026-27)',
        total_amount: 65000,
        paid_amount: 65000,
        due_date: new Date('2026-12-15T00:00:00.000Z'),
        status: 'paid',
        payments: {
          create: [
            {
              amount: 65000,
              method: 'NetBanking',
              reference_no: 'TXN-2026-77211',
              paid_at: new Date('2026-08-10T11:00:00.000Z'),
              recorded_by: registrarUser.id,
            },
          ],
        },
      },
    });

    await prisma.fee.create({
      data: {
        student_id: kabir.id,
        label: 'Odd Semester Tuition Fee (2026-27)',
        total_amount: 62000,
        paid_amount: 20000,
        due_date: new Date('2026-11-10T00:00:00.000Z'),
        status: 'overdue',
      },
    });
  }

  const fineCount = await prisma.fine.count();
  if (fineCount === 0) {
    await prisma.fine.createMany({
      data: [
        {
          student_id: ananya.id,
          amount: 250,
          reason: 'Late return of Database Systems reference textbook (Central Library)',
          status: 'unpaid',
          imposed_by: hodCseUser.id,
        },
        {
          student_id: kabir.id,
          amount: 500,
          reason: 'Lab equipment handling violation in EC-LAB-2',
          status: 'unpaid',
          imposed_by: registrarUser.id,
        },
      ],
    });
  }

  const examFormCount = await prisma.examForm.count();
  if (examFormCount === 0) {
    await prisma.examForm.createMany({
      data: [
        { student_id: ananya.id, semester: 5, academic_year: '2026-27', status: 'pending' },
        { student_id: rohan.id, semester: 5, academic_year: '2026-27', status: 'approved', reviewed_by: hodCseUser.id },
        { student_id: kabir.id, semester: 3, academic_year: '2026-27', status: 'pending' },
      ],
    });
  }

  // 10. Sample Notices
  const noticeCount = await prisma.notice.count();
  if (noticeCount === 0) {
    await prisma.notice.createMany({
      data: [
        {
          title: 'Mid-Semester Examination Schedule Published',
          content:
            'The Odd Semester 2026-27 Sessional Examination begins on 10 December 2026. Students must clear pending exam forms before 5 December.',
          type: 'notice',
          target_scope: 'ALL',
          posted_by: registrarUser.id,
        },
        {
          title: 'CS303 Computer Networks Lab Rescheduled to LAB-104',
          content:
            'Tuesday CS303 practical for B.Tech CSE Year 3 Section A is moved to LAB-104 from 10:00 to 11:30 AM.',
          type: 'reschedule',
          target_scope: 'CSE',
          posted_by: facultyUser.id,
        },
        {
          title: 'Annual Tech Symposium & Hackathon Registration',
          content:
            'Attendance for registered participants at the Main Auditorium will be recorded via rotating QR + GPS verification.',
          type: 'event',
          target_scope: 'ALL',
          posted_by: adminUser.id,
        },
      ],
    });
  }

  // 11. Sample Event (QR + Geofencing)
  const eventCount = await prisma.event.count();
  if (eventCount === 0) {
    const start = new Date(Date.now() - 60 * 60 * 1000);
    const end = new Date(Date.now() + 8 * 60 * 60 * 1000);
    await prisma.event.create({
      data: {
        title: 'CampusOne Annual Tech Symposium 2026',
        venue: 'Main Auditorium, Block A',
        start_time: start,
        end_time: end,
        geofence_lat: 26.4499,
        geofence_lng: 80.3319,
        geofence_radius_m: 150,
        created_by: registrarUser.id,
      },
    });
  }

  // 12. Sample Exam & Results
  const examCount = await prisma.exam.count();
  if (examCount === 0) {
    const exam1 = await prisma.exam.create({
      data: {
        course_id: cs301.id,
        type: 'sessional',
        title: 'DBMS Sessional 1',
        semester: 5,
        max_marks: 50,
      },
    });
    const exam2 = await prisma.exam.create({
      data: {
        course_id: cs302.id,
        type: 'sessional',
        title: 'Operating Systems Sessional 1',
        semester: 5,
        max_marks: 50,
      },
    });
    await prisma.result.createMany({
      data: [
        { student_id: ananya.id, exam_id: exam1.id, marks_obtained: 44, graded_by: facultyUser.id },
        { student_id: ananya.id, exam_id: exam2.id, marks_obtained: 39, graded_by: facultyUser.id },
        { student_id: rohan.id, exam_id: exam1.id, marks_obtained: 41, graded_by: facultyUser.id },
        { student_id: rohan.id, exam_id: exam2.id, marks_obtained: 16, graded_by: facultyUser.id },
        { student_id: meera.id, exam_id: exam1.id, marks_obtained: 47, graded_by: facultyUser.id },
      ],
    });
  }

  // 13. Sample Proctored Online Assessment
  const assessmentCount = await prisma.assessment.count();
  if (assessmentCount === 0) {
    await prisma.assessment.create({
      data: {
        course_id: cs301.id,
        faculty_id: cseFaculty.id,
        title: 'DBMS Normalization & Indexing Quiz',
        duration_min: 20,
        strike_limit: 3,
        randomize: true,
        is_published: true,
        question_bank_json: [
          {
            id: 'q1',
            type: 'mcq',
            prompt: 'Which normal form eliminates transitive dependencies on a candidate key?',
            options: ['1NF', '2NF', '3NF', '0NF'],
            correctOption: '3NF',
            marks: 5,
          },
          {
            id: 'q2',
            type: 'mcq',
            prompt: 'Which data structure is most commonly used for database B-Tree indexes?',
            options: ['Balanced search tree', 'Linked list', 'Stack', 'Hash ring only'],
            correctOption: 'Balanced search tree',
            marks: 5,
          },
          {
            id: 'q3',
            type: 'mcq',
            prompt: 'What does the "I" in ACID database transactions stand for?',
            options: ['Integrity', 'Isolation', 'Indexing', 'Immutability'],
            correctOption: 'Isolation',
            marks: 5,
          },
          {
            id: 'q4',
            type: 'subjective',
            prompt: 'Explain the difference between a clustered index and a non-clustered index in 2–3 sentences.',
            marks: 5,
          },
        ],
      },
    });
  }

  console.log('Seed completed. CampusOne dataset (accounts, classes, timetables, attendance, fees, fines, notices, events, exams, and assessments) is ready.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
