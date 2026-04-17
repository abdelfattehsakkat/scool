import { PrismaClient, Role, PaymentStatus } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding database...')

  // ── School ──────────────────────────────────────────────────────────────────
  const school = await prisma.school.upsert({
    where: { slug: 'demo-school' },
    update: {},
    create: {
      name: 'École Demo',
      slug: 'demo-school',
    },
  })
  console.log(`School: ${school.name} (${school.id})`)

  // ── Admin ───────────────────────────────────────────────────────────────────
  const adminPassword = await bcrypt.hash('admin123', 10)
  const admin = await prisma.user.upsert({
    where: { email_schoolId: { email: 'admin@demo.com', schoolId: school.id } },
    update: {},
    create: {
      email: 'admin@demo.com',
      password: adminPassword,
      role: Role.SCHOOL_ADMIN,
      firstName: 'Admin',
      lastName: 'Demo',
      schoolId: school.id,
    },
  })
  console.log(`Admin: ${admin.email}`)

  // ── Subjects ────────────────────────────────────────────────────────────────
  const subjectNames = ['Mathématiques', 'Français', 'Histoire-Géo', 'Sciences', 'Anglais']
  const subjects = await Promise.all(
    subjectNames.map((name) =>
      prisma.subject.upsert({
        where: { id: `subject-${name.toLowerCase().replace(/[^a-z]/g, '-')}` },
        update: {},
        create: {
          id: `subject-${name.toLowerCase().replace(/[^a-z]/g, '-')}`,
          name,
          schoolId: school.id,
        },
      })
    )
  )
  console.log(`Subjects: ${subjects.map((s) => s.name).join(', ')}`)

  // ── Teachers ────────────────────────────────────────────────────────────────
  const teacherPassword = await bcrypt.hash('teacher123', 10)
  const teacherData = [
    { email: 'dupont@demo.com', firstName: 'Jean', lastName: 'Dupont' },
    { email: 'martin@demo.com', firstName: 'Marie', lastName: 'Martin' },
  ]
  const teachers = await Promise.all(
    teacherData.map((t) =>
      prisma.user.upsert({
        where: { email_schoolId: { email: t.email, schoolId: school.id } },
        update: {},
        create: {
          email: t.email,
          password: teacherPassword,
          role: Role.TEACHER,
          firstName: t.firstName,
          lastName: t.lastName,
          schoolId: school.id,
        },
      })
    )
  )
  console.log(`Teachers: ${teachers.map((t) => t.email).join(', ')}`)

  // ── Classes ─────────────────────────────────────────────────────────────────
  const classData = [
    { name: '6ème A', level: '6ème' },
    { name: '5ème A', level: '5ème' },
  ]
  const classes = await Promise.all(
    classData.map((c) =>
      prisma.class.upsert({
        where: { id: `class-${c.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}` },
        update: {},
        create: {
          id: `class-${c.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
          name: c.name,
          level: c.level,
          schoolId: school.id,
        },
      })
    )
  )
  console.log(`Classes: ${classes.map((c) => c.name).join(', ')}`)

  // ── ClassTeacher assignments ─────────────────────────────────────────────
  const mathSubject = subjects[0]
  const frenchSubject = subjects[1]
  const teacher1 = teachers[0]
  const teacher2 = teachers[1]
  const class1 = classes[0]
  const class2 = classes[1]

  await prisma.classTeacher.upsert({
    where: { classId_teacherId_subjectId: { classId: class1.id, teacherId: teacher1.id, subjectId: mathSubject.id } },
    update: {},
    create: { classId: class1.id, teacherId: teacher1.id, subjectId: mathSubject.id },
  })
  await prisma.classTeacher.upsert({
    where: { classId_teacherId_subjectId: { classId: class1.id, teacherId: teacher2.id, subjectId: frenchSubject.id } },
    update: {},
    create: { classId: class1.id, teacherId: teacher2.id, subjectId: frenchSubject.id },
  })
  await prisma.classTeacher.upsert({
    where: { classId_teacherId_subjectId: { classId: class2.id, teacherId: teacher1.id, subjectId: mathSubject.id } },
    update: {},
    create: { classId: class2.id, teacherId: teacher1.id, subjectId: mathSubject.id },
  })
  console.log('ClassTeacher assignments created')

  // ── Students & Parents ──────────────────────────────────────────────────────
  const studentPassword = await bcrypt.hash('student123', 10)
  const parentPassword = await bcrypt.hash('parent123', 10)

  const student1 = await prisma.user.upsert({
    where: { email_schoolId: { email: 'alice@demo.com', schoolId: school.id } },
    update: {},
    create: {
      email: 'alice@demo.com',
      password: studentPassword,
      role: Role.STUDENT,
      firstName: 'Alice',
      lastName: 'Dupont',
      schoolId: school.id,
    },
  })

  const parent1 = await prisma.user.upsert({
    where: { email_schoolId: { email: 'parent.dupont@demo.com', schoolId: school.id } },
    update: {},
    create: {
      email: 'parent.dupont@demo.com',
      password: parentPassword,
      role: Role.PARENT,
      firstName: 'Pierre',
      lastName: 'Dupont',
      schoolId: school.id,
    },
  })

  // Enroll student in class
  await prisma.classStudent.upsert({
    where: { classId_studentId: { classId: class1.id, studentId: student1.id } },
    update: {},
    create: { classId: class1.id, studentId: student1.id },
  })

  // Link student ↔ parent
  await prisma.studentParent.upsert({
    where: { parentId_studentId: { parentId: parent1.id, studentId: student1.id } },
    update: {},
    create: { parentId: parent1.id, studentId: student1.id },
  })
  console.log(`Student: ${student1.email}, Parent: ${parent1.email}`)

  // ── Schedule ─────────────────────────────────────────────────────────────────
  await prisma.schedule.upsert({
    where: { id: 'schedule-1' },
    update: {},
    create: {
      id: 'schedule-1',
      classId: class1.id,
      dayOfWeek: 1, // Monday
      startTime: '08:00',
      endTime: '09:00',
      subjectId: mathSubject.id,
      teacherId: teacher1.id,
      room: 'Salle 101',
    },
  })
  await prisma.schedule.upsert({
    where: { id: 'schedule-2' },
    update: {},
    create: {
      id: 'schedule-2',
      classId: class1.id,
      dayOfWeek: 2, // Tuesday
      startTime: '10:00',
      endTime: '11:00',
      subjectId: frenchSubject.id,
      teacherId: teacher2.id,
      room: 'Salle 102',
    },
  })
  console.log('Schedules created')

  // ── Payments ─────────────────────────────────────────────────────────────────
  for (let trimester = 1; trimester <= 3; trimester++) {
    await prisma.payment.upsert({
      where: { studentId_trimester_schoolId: { studentId: student1.id, trimester, schoolId: school.id } },
      update: {},
      create: {
        studentId: student1.id,
        trimester,
        status: trimester === 1 ? PaymentStatus.VALIDATED : PaymentStatus.PENDING,
        amount: 150.0,
        schoolId: school.id,
        paidAt: trimester === 1 ? new Date() : null,
      },
    })
  }
  console.log('Payments created')

  console.log('\nSeed complete!')
  console.log('\nTest credentials:')
  console.log('  Admin:   admin@demo.com / admin123')
  console.log('  Teacher: dupont@demo.com / teacher123')
  console.log('  Student: alice@demo.com / student123')
  console.log('  Parent:  parent.dupont@demo.com / parent123')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
