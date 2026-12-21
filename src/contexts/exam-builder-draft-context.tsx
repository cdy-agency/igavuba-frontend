'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { ExamBuilderDraftApi } from '@/hooks/use-exam-builder-draft';

const ExamBuilderDraftContext = createContext<ExamBuilderDraftApi | null>(null);

export function ExamBuilderDraftProvider({
  value,
  children,
}: {
  value: ExamBuilderDraftApi | null;
  children: ReactNode;
}) {
  return (
    <ExamBuilderDraftContext.Provider value={value}>{children}</ExamBuilderDraftContext.Provider>
  );
}

export function useExamBuilderDraftContext(): ExamBuilderDraftApi | null {
  return useContext(ExamBuilderDraftContext);
}