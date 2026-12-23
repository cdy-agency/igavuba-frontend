import { Skeleton } from '@/components/ui/skeleton';

export function LearnerContentSkeleton() {
  return (
    <div role="status" aria-label="Loading lesson" className="space-y-6 py-2">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-7 w-3/4 max-w-md" />
      <div className="space-y-3">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
      <span className="sr-only">Loading lesson</span>
    </div>
  );
}

export function CurriculumSkeleton() {
  return (
    <div role="status" aria-label="Loading curriculum" className="space-y-4 p-4">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="flex items-center gap-3"><Skeleton className="h-9 w-9 shrink-0 rounded-md" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-3 w-1/3" /></div></div>
      ))}
      <span className="sr-only">Loading curriculum</span>
    </div>
  );
}

export function LearningPageSkeleton() {
  return (
    <div role="status" aria-label="Loading course" className="flex h-screen flex-col bg-background">
      <div className="flex h-16 items-center gap-4 border-b border-border px-5"><Skeleton className="h-8 w-8" /><Skeleton className="h-5 w-52 max-w-[60%]" /></div>
      <div className="flex min-h-0 flex-1">
        <div className="hidden w-96 shrink-0 border-r border-border md:block"><CurriculumSkeleton /></div>
        <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6"><Skeleton className="h-8 w-3/4 max-w-lg" /><Skeleton className="mt-3 h-4 w-36" /><div className="mt-10"><LearnerContentSkeleton /></div></div>
      </div>
      <span className="sr-only">Loading course</span>
    </div>
  );
}
