import type { ReactNode } from 'react';

export function AssessmentProgress({
  current,
  total,
  children,
}: {
  current: number;
  total: number;
  children: ReactNode;
}) {
  const currentQuestion = total > 0 ? Math.min(Math.max(current, 0), total) : 0;
  const progress = total > 0 ? (currentQuestion / total) * 100 : 0;

  return (
    <div className="border-b border-slate-200 pb-5">
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
        <p className="text-sm font-semibold text-slate-800">
          Question {currentQuestion} <span className="font-normal text-slate-500">of {total}</span>
        </p>
        <div className="flex flex-wrap items-center gap-4 text-slate-600">{children}</div>
      </div>
      <div
        className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-label="Question progress"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={currentQuestion}
      >
        <div className="h-full rounded-full bg-blue-600 transition-[width] duration-300" style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}
