import { describe, expect, test } from '@jest/globals';

import { gradeObjectiveAnswers, seededShuffle } from '../src/services/assessmentService.js';

describe('Anti-Cheat Assessment Randomizer & Auto-Grader', () => {
  test('seededShuffle is deterministic per seed, produces distinct orderings for different seeds, and does not mutate input', () => {
    const input = ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'Q8'];
    const copy = [...input];

    const runA1 = seededShuffle(input, 'student-ananya-seed');
    const runA2 = seededShuffle(input, 'student-ananya-seed');
    const runB = seededShuffle(input, 'student-rohan-seed');

    expect(input).toEqual(copy);
    expect(runA1).toEqual(runA2);
    expect([...runA1].sort()).toEqual([...input].sort());
    expect(runA1).not.toEqual(runB);
  });

  test('gradeObjectiveAnswers grades MCQs accurately and separates subjective questions', () => {
    const bank = [
      { id: 'q1', type: 'mcq', prompt: 'SQL PK?', options: ['A', 'B'], correctOption: 'A', marks: 4 },
      { id: 'q2', type: 'mcq', prompt: 'ACID?', options: ['Yes', 'No'], correctOption: 'Yes', marks: 6 },
      { id: 'q3', type: 'subjective', prompt: 'Explain B-Tree.', marks: 10 },
    ];

    const res = gradeObjectiveAnswers(bank, { q1: 'A', q2: 'No', q3: 'Balanced tree index.' });
    expect(res.objectiveScore).toBe(4);
    expect(res.maxObjectiveScore).toBe(10);
    expect(res.maxSubjectiveScore).toBe(10);
    expect(res.maxTotalScore).toBe(20);
    expect(res.hasSubjective).toBe(true);
  });

  test('gradeObjectiveAnswers sets hasSubjective=false for pure objective quizzes', () => {
    const bank = [
      { id: 'q1', type: 'mcq', prompt: '1+1?', options: ['2', '3'], correctOption: '2', marks: 5 },
    ];
    const res = gradeObjectiveAnswers(bank, { q1: ' 2 ' });
    expect(res.objectiveScore).toBe(5);
    expect(res.hasSubjective).toBe(false);
  });
});
