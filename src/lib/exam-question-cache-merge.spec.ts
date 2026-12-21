import { QueryClient } from '@tanstack/react-query';
import { QuestionType, type Question } from '@/types/question';
import type { ExamDetail } from '@/types/exam.types';
import {
  mergeQuestionAfterPatchAck,
  mergeQuestionPreservingLocalEdits,
  reconcileOrderedQuestionsAfterIdPromotion,
} from './exam-question-cache-merge';
import {
  promoteExamDetailClientQuestion,
  patchExamDetailQuestion,
} from './assessment-query-cache';
import type { ExamMutationResponse } from '@/types/exam.types';

function baseQuestion(overrides: Partial<Question> = {}): Question {
  return {
    id: 'client-q-1',
    examId: 'exam-1',
    examSectionId: 'section-1',
    type: QuestionType.SINGLE_CHOICE,
    title: 'Typed title before ack',
    instructions: '<p>Instructions</p>',
    explanation: 'Because',
    points: 3,
    order: 2,
    allowPartialCredit: false,
    options: [
      {
        id: 'client-o-1',
        questionId: 'client-q-1',
        text: 'A',
        isCorrect: true,
        order: 1,
      },
    ],
    ...overrides,
  };
}

describe('exam question cache merge (P0)', () => {
  it('merges local instructor fields when promoting client question to server id', () => {
    const local = baseQuestion();
    const server = baseQuestion({
      id: 'server-q-1',
      title: 'Untitled question',
      instructions: null,
      explanation: null,
      points: 1,
      options: [
        {
          id: 'opt-server-1',
          questionId: 'server-q-1',
          text: 'Default',
          isCorrect: false,
          order: 1,
        },
      ],
    });

    const merged = mergeQuestionPreservingLocalEdits(local, server);
    expect(merged.id).toBe('server-q-1');
    expect(merged.title).toBe('Typed title before ack');
    expect(merged.instructions).toBe('<p>Instructions</p>');
    expect(merged.explanation).toBe('Because');
    expect(merged.points).toBe(3);
    expect(merged.order).toBe(2);
    expect(merged.examSectionId).toBe('section-1');
    expect(merged.options).toHaveLength(1);
    expect(merged.options[0]?.text).toBe('A');
    expect(merged.options[0]?.questionId).toBe('server-q-1');
  });

  it('replaces optimistic row in exam detail cache (no duplicate questions)', () => {
    const queryClient = new QueryClient();
    const local = baseQuestion();
    queryClient.setQueryData<ExamMutationResponse>(['exams', 'exam-1'], {
      success: true,
      message: '',
      data: {
        id: 'exam-1',
        questions: [local],
      } as unknown as ExamDetail,
    });

    promoteExamDetailClientQuestion(
      queryClient,
      'exam-1',
      'client-q-1',
      baseQuestion({
        id: 'server-q-1',
        title: 'Untitled question',
        instructions: null,
        explanation: null,
        points: 1,
        options: [],
      }),
    );

    const cached = queryClient.getQueryData<ExamMutationResponse>(['exams', 'exam-1']);
    expect(cached?.data?.questions).toHaveLength(1);
    expect(cached?.data?.questions?.[0]?.id).toBe('server-q-1');
    expect(cached?.data?.questions?.[0]?.title).toBe('Typed title before ack');
  });

  it('reconciles ordered questions after client → server id promotion', () => {
    const previous = [baseQuestion()];
    const serverQuestions = [
      baseQuestion({
        id: 'server-q-1',
        title: 'Untitled question',
        instructions: null,
        points: 1,
        options: [],
      }),
    ];
    const reconciled = reconcileOrderedQuestionsAfterIdPromotion(previous, serverQuestions, {
      'client-q-1': 'server-q-1',
    });
    expect(reconciled).toHaveLength(1);
    expect(reconciled[0]?.id).toBe('server-q-1');
    expect(reconciled[0]?.title).toBe('Typed title before ack');
    expect(reconciled[0]?.examSectionId).toBe('section-1');
  });

  it('does not apply stale patch ack fields when merging after a newer cache edit', () => {
    const cached = baseQuestion({
      id: 'server-q-1',
      title: 'Newer local title',
      points: 5,
    });
    const server = baseQuestion({
      id: 'server-q-1',
      title: 'Older ack title',
      points: 3,
    });
    const merged = mergeQuestionAfterPatchAck(cached, server, { title: 'Older ack title' });
    expect(merged.title).toBe('Older ack title');
    expect(merged.points).toBe(5);
  });

  it('patch exam detail uses merged question without refetch', () => {
    const queryClient = new QueryClient();
    const cached = baseQuestion({ id: 'server-q-1', title: 'Newer local title' });
    queryClient.setQueryData<ExamMutationResponse>(['exams', 'exam-1'], {
      success: true,
      message: '',
      data: { id: 'exam-1', questions: [cached] } as unknown as ExamDetail,
    });
    const server = baseQuestion({ id: 'server-q-1', title: 'Stale ack' });
    patchExamDetailQuestion(
      queryClient,
      'exam-1',
      mergeQuestionAfterPatchAck(cached, server, { title: 'Stale ack' }),
    );
    const next = queryClient.getQueryData<ExamMutationResponse>(['exams', 'exam-1']);
    expect(next?.data?.questions?.[0]?.title).toBe('Stale ack');
  });
});