# Exam draft question remap — backend verification (Phase 1)

**Task:** Verify whether pending operation replay can map cloned questions safely.  
**Scope:** Read-only inspection of `igavuba-bn` course revision cloning. No backend changes in this task.

## Findings

### `clientQuestionId` does not survive cloning

- Prisma `Question` has **no** `clientId` / `clientQuestionId` field.
- Revision clone (`course-revision-clone.util.ts` → `cloneContentRecord`) creates questions with **new** server `id` values via `tx.question.create`.
- Cloned fields: `title`, `type`, `order`, `points`, `config` (JSON), options with **new** option ids.
- `config` JSON is copied as-is (e.g. matching `pairs[].id` inside config may duplicate **config-local** ids, but those are **not** server `questions.id` values).

### Frontend managed exam builder

- `ExamManagedQuestionBuilder` keys edits on **`question.id`** from the API after load.
- `clientId` exists only on **draft** quiz/exam create flows (`quiz-utils` / `QuizQuestionBuilder`), not on persisted managed questions.

**Conclusion:** `ExamQuestionOperationIdentity.clientQuestionId` is **not** available today for course revision clones of saved exams unless Phase 2 adds client ids to persisted metadata or the API.

### Server-side mapping that exists today (not exposed for instructor draft replay)

On **revision publish**, attempt migration uses `buildQuestionAndOptionIdMaps(liveQuestions, draftQuestions)`:

- Pairs questions by **array index** after both lists are sorted by `order`.
- Pairs options by **index** within each question’s options array.

That is sufficient for **migrating learner attempts** when live and draft were cloned from each other with stable ordering, but it is:

- **Not returned** to the frontend for instructor draft replay.
- **Unsafe** as the sole key for pending instructor operations (reorder, insert, or delete questions between clone and replay breaks index pairing).

### Phase 2 backend (implemented)

- `POST /api/courses/:courseId/start-revision` → `data.examCloneMappings[]` (`questionIdMap`, `optionIdMap`, physical exam ids).
- `GET /api/courses/:courseId/revision/exam-clone-mappings` when a workspace already exists.

Maps are captured **at clone time** (paired from the clone transaction), not inferred by order at replay.

### Future / alternate dependencies

1. **Schema:** `clonedFromQuestionId` on `Question` if maps must survive out-of-band edits, or
2. **API:** Stable `clonedFromQuestionId` on `Question` (schema change — out of scope here), or
3. **Replay:** Refetch draft exam after transition and match pending ops only when `sourceQuestionId` + **unchanged `order`** + type/title hash agree — still weaker than explicit map; conflicts otherwise.

Until (1) or (2) exists, replay must **not** remap by order alone; operations stay **`conflict`** per `exam-draft-question-identity.ts`.