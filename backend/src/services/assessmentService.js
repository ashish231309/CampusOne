import crypto from 'node:crypto';
import { prisma as defaultPrisma } from '../config/prisma.js';
import { emitToRoom, emitToUser } from '../config/socket.js';
import { writeAuditLog } from './auditLogService.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../constants/roles.js';

/**
 * Deterministic Fisher-Yates shuffle driven by a SHA-256 seed string.
 * Pure & directly unit-testable in Jest.
 */
export const seededShuffle = (items = [], seed = 'default') => {
  const arr = [...items];
  let hash = crypto.createHash('sha256').update(String(seed)).digest();
  let cursor = 0;

  const nextUint32 = () => {
    if (cursor + 4 > hash.length) {
      hash = crypto.createHash('sha256').update(hash).digest();
      cursor = 0;
    }
    const val = hash.readUInt32BE(cursor);
    cursor += 4;
    return val;
  };

  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = nextUint32() % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

/**
 * Pure objective auto-grader. Computes objective marks and checks whether
 * manual subjective grading is required. Directly unit-testable in Jest.
 */
export const gradeObjectiveAnswers = (questionBank = [], answers = {}) => {
  let objectiveScore = 0;
  let maxObjectiveScore = 0;
  let maxSubjectiveScore = 0;
  let hasSubjective = false;

  for (const q of questionBank) {
    const marks = Number(q.marks || 0);
    if (q.type === 'mcq') {
      maxObjectiveScore += marks;
      const submitted = answers?.[q.id];
      if (
        typeof submitted === 'string' &&
        typeof q.correctOption === 'string' &&
        submitted.trim() === q.correctOption.trim()
      ) {
        objectiveScore += marks;
      }
    } else {
      hasSubjective = true;
      maxSubjectiveScore += marks;
    }
  }

  return {
    objectiveScore,
    maxObjectiveScore,
    maxSubjectiveScore,
    maxTotalScore: maxObjectiveScore + maxSubjectiveScore,
    hasSubjective,
  };
};

const sanitizeQuestionsForStudent = (questionBank = [], seed, randomize = true) => {
  const ordered = randomize ? seededShuffle(questionBank, seed) : [...questionBank];
  return ordered.map((q) => {
    const base = {
      id: q.id,
      type: q.type,
      prompt: q.prompt,
      marks: q.marks,
    };
    if (q.type === 'mcq' && Array.isArray(q.options)) {
      base.options = randomize ? seededShuffle(q.options, `${seed}:${q.id}`) : [...q.options];
    }
    return base;
  });
};

export const createAssessmentService = ({ db = defaultPrisma, audit = writeAuditLog } = {}) => {
  const list = async (actor) => {
    const where = {};
    let ownStudent = null;

    if (actor.role === ROLES.STUDENT) {
      ownStudent = await db.student.findUnique({ where: { user_id: actor.id } });
      if (!ownStudent) return [];
      where.is_published = true;
      where.course = {
        department: { code: { equals: ownStudent.department, mode: 'insensitive' } },
      };
    } else if (actor.role === ROLES.FACULTY) {
      const fac = await db.faculty.findUnique({ where: { user_id: actor.id } });
      if (fac) where.faculty_id = fac.id;
    } else if (
      actor.role === ROLES.AUTHORITY &&
      actor.department_scope &&
      actor.department_scope !== 'ALL'
    ) {
      where.course = {
        department: { code: { equals: actor.department_scope, mode: 'insensitive' } },
      };
    }

    const assessments = await db.assessment.findMany({
      where,
      include: {
        course: { select: { id: true, code: true, name: true } },
        faculty: { include: { user: { select: { id: true, name: true } } } },
        _count: { select: { attempts: true } },
        ...(ownStudent
          ? { attempts: { where: { student_id: ownStudent.id } } }
          : {}),
      },
      orderBy: { created_at: 'desc' },
    });

    return assessments.map((a) => {
      const bank = Array.isArray(a.question_bank_json) ? a.question_bank_json : [];
      const totalMarks = bank.reduce((sum, q) => sum + Number(q.marks || 0), 0);
      const myAttempt = ownStudent ? (a.attempts?.[0] ?? null) : null;
      return {
        id: a.id,
        course_id: a.course_id,
        course: a.course,
        faculty: a.faculty,
        title: a.title,
        duration_min: a.duration_min,
        strike_limit: a.strike_limit,
        randomize: a.randomize,
        is_published: a.is_published,
        created_at: a.created_at,
        question_count: bank.length,
        total_marks: totalMarks,
        attempt_count: a._count.attempts,
        ...(ownStudent ? { my_attempt: myAttempt } : { question_bank_json: bank }),
      };
    });
  };

  const create = async (payload, actor) => {
    const course = await db.course.findUnique({ where: { id: payload.course_id } });
    if (!course) throw ApiError.notFound('Course not found.');

    let faculty = await db.faculty.findUnique({ where: { user_id: actor.id } });
    if (!faculty && actor.role === ROLES.ADMIN) {
      faculty = await db.faculty.findFirst();
    }
    if (!faculty) throw ApiError.forbidden('A faculty profile is required to create assessments.');

    return db.$transaction(async (tx) => {
      const created = await tx.assessment.create({
        data: {
          course_id: course.id,
          faculty_id: faculty.id,
          title: payload.title,
          duration_min: payload.duration_min,
          strike_limit: payload.strike_limit,
          randomize: payload.randomize,
          is_published: payload.is_published,
          question_bank_json: payload.question_bank_json,
        },
        include: {
          course: { select: { id: true, code: true, name: true } },
        },
      });

      await audit({
        actorUserId: actor.id,
        action: 'RESOURCE_CREATE',
        targetType: 'Assessment',
        targetId: created.id,
        details: { title: created.title, course_code: course.code, questions: payload.question_bank_json.length },
        tx,
      });

      return created;
    });
  };

  const startAttempt = async (assessmentId, actor) => {
    const student = await db.student.findUnique({ where: { user_id: actor.id } });
    if (!student) throw ApiError.forbidden('Only enrolled students can start assessments.');

    const assessment = await db.assessment.findUnique({
      where: { id: assessmentId },
      include: { course: { select: { id: true, code: true, name: true } } },
    });
    if (!assessment || !assessment.is_published) {
      throw ApiError.notFound('Assessment not found or not published.');
    }

    let attempt = await db.assessmentAttempt.findUnique({
      where: { assessment_id_student_id: { assessment_id: assessment.id, student_id: student.id } },
    });

    if (attempt && attempt.status !== 'in_progress') {
      throw ApiError.conflict(`You have already completed this assessment (${attempt.status}).`);
    }

    const now = new Date();
    if (!attempt) {
      const seed = crypto.randomBytes(12).toString('hex');
      const expiresAt = new Date(now.getTime() + assessment.duration_min * 60 * 1000);
      attempt = await db.assessmentAttempt.create({
        data: {
          assessment_id: assessment.id,
          student_id: student.id,
          seed,
          status: 'in_progress',
          started_at: now,
          expires_at: expiresAt,
          flagged_events_json: [],
        },
      });
    }

    const bank = Array.isArray(assessment.question_bank_json) ? assessment.question_bank_json : [];
    const questions = sanitizeQuestionsForStudent(bank, attempt.seed, assessment.randomize);

    return {
      assessment: {
        id: assessment.id,
        title: assessment.title,
        course: assessment.course,
        duration_min: assessment.duration_min,
        strike_limit: assessment.strike_limit,
      },
      attempt: {
        id: attempt.id,
        status: attempt.status,
        strikes: attempt.strikes,
        started_at: attempt.started_at,
        expires_at: attempt.expires_at,
        answers_json: attempt.answers_json ?? {},
      },
      server_now: now.toISOString(),
      questions,
    };
  };

  const flagEvent = async (assessmentId, payload, actor) => {
    const student = await db.student.findUnique({ where: { user_id: actor.id } });
    if (!student) throw ApiError.forbidden('Student profile required.');

    const assessment = await db.assessment.findUnique({
      where: { id: assessmentId },
      include: { faculty: { select: { user_id: true } } },
    });
    if (!assessment) throw ApiError.notFound('Assessment not found.');

    const attempt = await db.assessmentAttempt.findUnique({
      where: { assessment_id_student_id: { assessment_id: assessment.id, student_id: student.id } },
    });
    if (!attempt) throw ApiError.notFound('Active attempt not found.');
    if (attempt.status !== 'in_progress') {
      return { attempt, auto_submitted: attempt.auto_submitted };
    }

    const existingFlags = Array.isArray(attempt.flagged_events_json) ? attempt.flagged_events_json : [];
    const newFlag = {
      type: payload.type,
      details: payload.details || null,
      timestamp: new Date().toISOString(),
    };
    const nextFlags = [...existingFlags, newFlag];
    const nextStrikes = attempt.strikes + 1;
    const hitLimit = nextStrikes >= assessment.strike_limit;

    const mergedAnswers = payload.answers ?? attempt.answers_json ?? {};
    const bank = Array.isArray(assessment.question_bank_json) ? assessment.question_bank_json : [];

    const updateData = {
      strikes: nextStrikes,
      flagged_events_json: nextFlags,
      ...(payload.answers ? { answers_json: mergedAnswers } : {}),
    };

    if (hitLimit) {
      const graded = gradeObjectiveAnswers(bank, mergedAnswers);
      updateData.auto_submitted = true;
      updateData.status = 'auto_submitted';
      updateData.score = graded.objectiveScore;
      updateData.submitted_at = new Date();
    }

    const updated = await db.$transaction(async (tx) => {
      const saved = await tx.assessmentAttempt.update({
        where: { id: attempt.id },
        data: updateData,
      });

      await audit({
        actorUserId: actor.id,
        action: hitLimit ? 'ASSESSMENT_AUTO_SUBMIT' : 'PROCTOR_FLAG',
        targetType: 'AssessmentAttempt',
        targetId: saved.id,
        details: {
          assessment_id: assessment.id,
          flag_type: payload.type,
          strikes: nextStrikes,
          strike_limit: assessment.strike_limit,
          auto_submitted: hitLimit,
        },
        tx,
      });

      return saved;
    });

    const proctorPayload = {
      attempt_id: updated.id,
      assessment_id: assessment.id,
      assessment_title: assessment.title,
      student_name: student.name,
      roll_no: student.roll_no,
      flag_type: payload.type,
      strikes: updated.strikes,
      strike_limit: assessment.strike_limit,
      auto_submitted: hitLimit,
      timestamp: newFlag.timestamp,
    };

    if (assessment.faculty?.user_id) {
      emitToUser(assessment.faculty.user_id, 'proctor:flag', proctorPayload);
    }
    emitToRoom('role:admin', 'proctor:flag', proctorPayload);

    return {
      attempt: updated,
      strikes: updated.strikes,
      strike_limit: assessment.strike_limit,
      auto_submitted: hitLimit,
    };
  };

  const submitAttempt = async (assessmentId, payload, actor) => {
    const student = await db.student.findUnique({ where: { user_id: actor.id } });
    if (!student) throw ApiError.forbidden('Student profile required.');

    const assessment = await db.assessment.findUnique({ where: { id: assessmentId } });
    if (!assessment) throw ApiError.notFound('Assessment not found.');

    const attempt = await db.assessmentAttempt.findUnique({
      where: { assessment_id_student_id: { assessment_id: assessment.id, student_id: student.id } },
    });
    if (!attempt) throw ApiError.notFound('Attempt not found. Start the assessment first.');
    if (attempt.status !== 'in_progress') {
      throw ApiError.conflict(`Assessment already finalized (${attempt.status}).`);
    }

    const now = new Date();
    const expired = attempt.expires_at && now.getTime() > new Date(attempt.expires_at).getTime() + 15000;
    const bank = Array.isArray(assessment.question_bank_json) ? assessment.question_bank_json : [];
    const graded = gradeObjectiveAnswers(bank, payload.answers);

    const status = graded.hasSubjective ? 'pending_review' : 'graded';

    const updated = await db.$transaction(async (tx) => {
      const saved = await tx.assessmentAttempt.update({
        where: { id: attempt.id },
        data: {
          answers_json: payload.answers,
          score: graded.objectiveScore,
          status,
          auto_submitted: Boolean(expired),
          submitted_at: now,
        },
      });

      await audit({
        actorUserId: actor.id,
        action: 'RESOURCE_UPDATE',
        targetType: 'AssessmentAttempt',
        targetId: saved.id,
        details: {
          assessment_id: assessment.id,
          objective_score: graded.objectiveScore,
          status,
          expired: Boolean(expired),
        },
        tx,
      });

      return saved;
    });

    return { attempt: updated, grading: graded };
  };

  const listAttempts = async (assessmentId) => {
    const assessment = await db.assessment.findUnique({
      where: { id: assessmentId },
      include: { course: { select: { id: true, code: true, name: true } } },
    });
    if (!assessment) throw ApiError.notFound('Assessment not found.');

    const attempts = await db.assessmentAttempt.findMany({
      where: { assessment_id: assessment.id },
      include: {
        student: { select: { id: true, roll_no: true, name: true, department: true, section: true } },
      },
      orderBy: { started_at: 'desc' },
    });

    return { assessment, attempts };
  };

  const gradeSubjective = async (attemptId, payload, actor) => {
    const attempt = await db.assessmentAttempt.findUnique({
      where: { id: attemptId },
      include: { assessment: true, student: true },
    });
    if (!attempt) throw ApiError.notFound('Attempt not found.');

    const bank = Array.isArray(attempt.assessment.question_bank_json)
      ? attempt.assessment.question_bank_json
      : [];
    const graded = gradeObjectiveAnswers(bank, attempt.answers_json ?? {});
    if (payload.subjective_score > graded.maxSubjectiveScore) {
      throw ApiError.badRequest(
        `Subjective score (${payload.subjective_score}) exceeds max subjective marks (${graded.maxSubjectiveScore}).`,
      );
    }

    const finalScore = graded.objectiveScore + payload.subjective_score;

    const updated = await db.$transaction(async (tx) => {
      const saved = await tx.assessmentAttempt.update({
        where: { id: attempt.id },
        data: {
          subjective_score: payload.subjective_score,
          score: finalScore,
          status: 'graded',
          graded_by: actor.id,
        },
      });

      await audit({
        actorUserId: actor.id,
        action: 'RESOURCE_UPDATE',
        targetType: 'AssessmentGrade',
        targetId: saved.id,
        details: { subjective_score: payload.subjective_score, final_score: finalScore },
        tx,
      });

      return saved;
    });

    return updated;
  };

  return {
    list,
    create,
    startAttempt,
    flagEvent,
    submitAttempt,
    listAttempts,
    gradeSubjective,
  };
};

export const assessmentService = createAssessmentService();
