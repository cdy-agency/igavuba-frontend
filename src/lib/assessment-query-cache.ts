import type { QueryClient } from '@tanstack/react-query';

const quizDetailQueryKey = (quizId: string) => ['quizzes', 'detail', quizId] as const;
const examDetailQueryKey = (examId: string) => ['exams', examId] as const;
import type { ExamDetail } from '@/types/exam.types';
import type { Question, QuestionOption } from '@/types/question';
import { mergeQuestionPreservingLocalEdits } from '@/lib/exam-question-cache-merge';
import type { QuizMutationResponse } from '@/types/quiz';
import type { ExamMutationResponse } from '@/types/exam.types';

function replaceQuestionInList(questions: Question[], next: Question): Question[] {
  const index = questions.findIndex((question) => question.id === next.id);
  if (index === -1) return [...questions, next];
  const current = questions[index];
  if (current === next) return questions;
  const copy = questions.slice();
  copy[index] = next;
  return copy;
}

function mapQuestionOptions(
  questions: Question[],
  questionId: string,
  mapOptions: (options: QuestionOption[]) => QuestionOption[],
): Question[] {
  const index = questions.findIndex((question) => question.id === questionId);
  if (index === -1) return questions;
  const current = questions[index];
  const nextOptions = mapOptions(current.options);
  if (nextOptions === current.options) return questions;
  const copy = questions.slice();
  copy[index] = { ...current, options: nextOptions };
  return copy;
}

export function preserveQuizQuestionsForMetaSave(
  previous: QuizMutationResponse | undefined,
  incoming: QuizMutationResponse,
): QuizMutationResponse {
  const prevQuestions = previous?.data?.questions;
  const nextQuestions = incoming.data?.questions;
  if (!prevQuestions?.length || !nextQuestions?.length) {
    return incoming;
  }
  return {
    ...incoming,
    data: {
      ...incoming.data,
      questions: prevQuestions,
    },
  };
}

export function patchQuizDetailQuestion(
  queryClient: QueryClient,
  quizId: string,
  question: Question,
) {
  queryClient.setQueryData<QuizMutationResponse>(quizDetailQueryKey(quizId), (previous: QuizMutationResponse | undefined) => {
    if (!previous?.data) return previous;
    const questions = replaceQuestionInList(previous.data.questions, question);
    if (questions === previous.data.questions) return previous;
    return {
      ...previous,
      data: {
        ...previous.data,
        questions,
      },
    };
  });
}

export function appendQuizDetailQuestion(
  queryClient: QueryClient,
  quizId: string,
  question: Question,
) {
  queryClient.setQueryData<QuizMutationResponse>(quizDetailQueryKey(quizId), (previous: QuizMutationResponse | undefined) => {
    if (!previous?.data) return previous;
    if (previous.data.questions.some((item) => item.id === question.id)) {
      return previous;
    }
    return {
      ...previous,
      data: {
        ...previous.data,
        questions: [...previous.data.questions, question],
      },
    };
  });
}

export function removeQuizDetailQuestion(queryClient: QueryClient, quizId: string, questionId: string) {
  queryClient.setQueryData<QuizMutationResponse>(quizDetailQueryKey(quizId), (previous: QuizMutationResponse | undefined) => {
    if (!previous?.data) return previous;
    const questions = previous.data.questions.filter((question) => question.id !== questionId);
    if (questions.length === previous.data.questions.length) return previous;
    return {
      ...previous,
      data: {
        ...previous.data,
        questions,
      },
    };
  });
}

export function patchQuizQuestionOption(
  queryClient: QueryClient,
  quizId: string,
  questionId: string,
  option: QuestionOption,
) {
  queryClient.setQueryData<QuizMutationResponse>(quizDetailQueryKey(quizId), (previous: QuizMutationResponse | undefined) => {
    if (!previous?.data) return previous;
    const questions = mapQuestionOptions(previous.data.questions, questionId, (options) => {
      const index = options.findIndex((item) => item.id === option.id);
      if (index === -1) return [...options, option];
      const copy = options.slice();
      copy[index] = option;
      return copy;
    });
    if (questions === previous.data.questions) return previous;
    return { ...previous, data: { ...previous.data, questions } };
  });
}

export function removeQuizQuestionOption(
  queryClient: QueryClient,
  quizId: string,
  questionId: string,
  optionId: string,
) {
  queryClient.setQueryData<QuizMutationResponse>(quizDetailQueryKey(quizId), (previous: QuizMutationResponse | undefined) => {
    if (!previous?.data) return previous;
    const questions = mapQuestionOptions(previous.data.questions, questionId, (options) =>
      options.filter((item) => item.id !== optionId),
    );
    if (questions === previous.data.questions) return previous;
    return { ...previous, data: { ...previous.data, questions } };
  });
}

export function setQuizQuestionOptions(
  queryClient: QueryClient,
  quizId: string,
  questionId: string,
  options: QuestionOption[],
) {
  queryClient.setQueryData<QuizMutationResponse>(quizDetailQueryKey(quizId), (previous: QuizMutationResponse | undefined) => {
    if (!previous?.data) return previous;
    const index = previous.data.questions.findIndex((question) => question.id === questionId);
    if (index === -1) return previous;
    const current = previous.data.questions[index];
    const questions = previous.data.questions.slice();
    questions[index] = { ...current, options };
    return { ...previous, data: { ...previous.data, questions } };
  });
}

export function preserveExamQuestionsForMetaSave(
  previous: ExamMutationResponse | undefined,
  incoming: ExamMutationResponse,
): ExamMutationResponse {
  const prevQuestions = previous?.data?.questions;
  const nextQuestions = incoming.data?.questions;
  if (!prevQuestions?.length || !nextQuestions?.length) {
    return incoming;
  }
  return {
    ...incoming,
    data: {
      ...incoming.data,
      questions: prevQuestions,
    },
  };
}

export function patchExamDetailQuestion(
  queryClient: QueryClient,
  examId: string,
  question: Question,
) {
  queryClient.setQueryData<ExamMutationResponse>(examDetailQueryKey(examId), (previous: ExamMutationResponse | undefined) => {
    if (!previous?.data) return previous;
    const questions = replaceQuestionInList(previous.data.questions as Question[], question);
    if (questions === previous.data.questions) return previous;
    return {
      ...previous,
      data: {
        ...previous.data,
        questions,
      } as ExamDetail,
    };
  });
}

export function appendExamDetailQuestion(
  queryClient: QueryClient,
  examId: string,
  question: Question,
) {
  queryClient.setQueryData<ExamMutationResponse>(examDetailQueryKey(examId), (previous: ExamMutationResponse | undefined) => {
    if (!previous?.data) return previous;
    const list = previous.data.questions as Question[];
    if (list.some((item) => item.id === question.id)) return previous;
    return {
      ...previous,
      data: {
        ...previous.data,
        questions: [...list, question],
      },
    };
  });
}

/** Replaces the optimistic client question row with the server-created question (single row). */
export function promoteExamDetailClientQuestion(
  queryClient: QueryClient,
  examId: string,
  clientQuestionId: string,
  serverQuestion: Question,
) {
  queryClient.setQueryData<ExamMutationResponse>(examDetailQueryKey(examId), (previous: ExamMutationResponse | undefined) => {
    if (!previous?.data) return previous;
    const list = previous.data.questions as Question[];
    if (list.some((item) => item.id === serverQuestion.id && item.id !== clientQuestionId)) {
      const withoutClient = list.filter((item) => item.id !== clientQuestionId);
      if (withoutClient.length === list.length) return previous;
      return {
        ...previous,
        data: {
          ...previous.data,
          questions: withoutClient,
        },
      };
    }
    const index = list.findIndex((item) => item.id === clientQuestionId);
    if (index === -1) {
      if (list.some((item) => item.id === serverQuestion.id)) return previous;
      return {
        ...previous,
        data: {
          ...previous.data,
          questions: [...list, serverQuestion],
        },
      };
    }
    const local = list[index];
    const promoted = mergeQuestionPreservingLocalEdits(local, serverQuestion);
    const copy = list.slice();
    copy[index] = promoted;
    return {
      ...previous,
      data: {
        ...previous.data,
        questions: copy,
      },
    };
  });
}

/** Promotes only the question id when the server row was already created (idempotent replay). */
export function promoteExamDetailClientQuestionIdOnly(
  queryClient: QueryClient,
  examId: string,
  clientQuestionId: string,
  serverQuestionId: string,
) {
  queryClient.setQueryData<ExamMutationResponse>(examDetailQueryKey(examId), (previous: ExamMutationResponse | undefined) => {
    if (!previous?.data) return previous;
    const list = previous.data.questions as Question[];
    const index = list.findIndex((item) => item.id === clientQuestionId);
    if (index === -1) return previous;
    const local = list[index];
    const copy = list.slice();
    copy[index] = { ...local, id: serverQuestionId };
    return {
      ...previous,
      data: {
        ...previous.data,
        questions: copy,
      },
    };
  });
}

export function reorderExamDetailQuestions(
  queryClient: QueryClient,
  examId: string,
  questionIds: string[],
) {
  queryClient.setQueryData<ExamMutationResponse>(examDetailQueryKey(examId), (previous: ExamMutationResponse | undefined) => {
    if (!previous?.data) return previous;
    const list = previous.data.questions as Question[];
    const byId = new Map(list.map((question) => [question.id, question]));
    const idSet = new Set(questionIds);
    const reordered: Question[] = [];
    questionIds.forEach((id, index) => {
      const question = byId.get(id);
      if (question) {
        reordered.push({ ...question, order: index + 1 });
      }
    });
    const rest = list
      .filter((question) => !idSet.has(question.id))
      .map((question, index) => ({ ...question, order: reordered.length + index + 1 }));
    const questions = [...reordered, ...rest];
    if (questions.length === list.length && questions.every((item, index) => item === list[index])) {
      return previous;
    }
    return {
      ...previous,
      data: {
        ...previous.data,
        questions,
      },
    };
  });
}

export function removeExamDetailQuestion(queryClient: QueryClient, examId: string, questionId: string) {
  queryClient.setQueryData<ExamMutationResponse>(examDetailQueryKey(examId), (previous: ExamMutationResponse | undefined) => {
    if (!previous?.data) return previous;
    const list = previous.data.questions as Question[];
    const questions = list.filter((question) => question.id !== questionId);
    if (questions.length === list.length) return previous;
    return {
      ...previous,
      data: {
        ...previous.data,
        questions,
      },
    };
  });
}

export function applyExamQuestionOptionCorrectFlags(
  queryClient: QueryClient,
  examId: string,
  questionId: string,
  flags: Record<string, boolean>,
) {
  queryClient.setQueryData<ExamMutationResponse>(examDetailQueryKey(examId), (previous: ExamMutationResponse | undefined) => {
    if (!previous?.data) return previous;
    const questions = mapQuestionOptions(previous.data.questions as Question[], questionId, (options) => {
      let changed = false;
      const next = options.map((option) => {
        if (!(option.id in flags)) return option;
        const isCorrect = flags[option.id]!;
        if (option.isCorrect === isCorrect) return option;
        changed = true;
        return { ...option, isCorrect };
      });
      return changed ? next : options;
    });
    if (questions === previous.data.questions) return previous;
    return { ...previous, data: { ...previous.data, questions } };
  });
}

export function patchExamQuestionOption(
  queryClient: QueryClient,
  examId: string,
  questionId: string,
  option: QuestionOption,
) {
  queryClient.setQueryData<ExamMutationResponse>(examDetailQueryKey(examId), (previous: ExamMutationResponse | undefined) => {
    if (!previous?.data) return previous;
    const questions = mapQuestionOptions(previous.data.questions as Question[], questionId, (options) => {
      const index = options.findIndex((item) => item.id === option.id);
      if (index === -1) return [...options, option];
      const copy = options.slice();
      copy[index] = option;
      return copy;
    });
    if (questions === previous.data.questions) return previous;
    return { ...previous, data: { ...previous.data, questions } };
  });
}

export function removeExamQuestionOption(
  queryClient: QueryClient,
  examId: string,
  questionId: string,
  optionId: string,
) {
  queryClient.setQueryData<ExamMutationResponse>(examDetailQueryKey(examId), (previous: ExamMutationResponse | undefined) => {
    if (!previous?.data) return previous;
    const questions = mapQuestionOptions(previous.data.questions as Question[], questionId, (options) =>
      options.filter((item) => item.id !== optionId),
    );
    if (questions === previous.data.questions) return previous;
    return { ...previous, data: { ...previous.data, questions } };
  });
}

export function findQuizQuestionIdByOptionId(
  queryClient: QueryClient,
  quizId: string,
  optionId: string,
): string | null {
  const cached = queryClient.getQueryData<QuizMutationResponse>(quizDetailQueryKey(quizId));
  for (const question of cached?.data?.questions ?? []) {
    if (question.options.some((option) => option.id === optionId)) {
      return question.id;
    }
  }
  return null;
}

export function findExamQuestionIdByOptionId(
  queryClient: QueryClient,
  examId: string,
  optionId: string,
): string | null {
  const cached = queryClient.getQueryData<ExamMutationResponse>(examDetailQueryKey(examId));
  for (const question of (cached?.data?.questions as Question[] | undefined) ?? []) {
    if (question.options.some((option) => option.id === optionId)) {
      return question.id;
    }
  }
  return null;
}

export function setExamQuestionOptions(
  queryClient: QueryClient,
  examId: string,
  questionId: string,
  options: QuestionOption[],
) {
  queryClient.setQueryData<ExamMutationResponse>(examDetailQueryKey(examId), (previous: ExamMutationResponse | undefined) => {
    if (!previous?.data) return previous;
    const list = previous.data.questions as Question[];
    const index = list.findIndex((question) => question.id === questionId);
    if (index === -1) return previous;
    const current = list[index];
    const questions = list.slice();
    questions[index] = { ...current, options };
    return { ...previous, data: { ...previous.data, questions } };
  });
}