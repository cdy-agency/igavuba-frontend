# Final audit: question clone mapping (Phase 2 provisional)

## How pairing works

### Clone (`cloneContentRecord`)

- Iterates `source.assessment.exam.questions` in **query order** (loaded `orderBy: { order: 'asc' }`).
- Creates each draft question with the **same `order` value**; new server `id`s; no `clonedFromQuestionId`.

### Map build (`buildExamCloneMappingForContentPair` → `buildExamCloneMapsFromCloneIdentity`)

- Reads `clonedFromQuestionId` / `clonedFromOptionId` on draft rows (set at clone time).
- **No array-index pairing** for instructor API maps.
- `identityComplete: false` when legacy draft rows lack lineage (no guessing).

### Replay (`remapOperationEntityId`)

- Looks up **`sourceQuestionId` / `sourceOptionId`** in the **stored** `bySourceQuestionId` / `bySourceOptionId` records.
- Does **not** read `order` or array position at replay time.
- Unknown id → **conflict** (no API call).

## What is *not* used

- No `clonedFromQuestionId` or other stable per-question clone key in the database.
- Replay does not use order/index alone (`remapByOrderOnly` always conflicts).

## Correctness limitation (important)

**The API map is a positional snapshot, not proof of semantic identity.**

`buildQuestionAndOptionIdMaps` assumes the two sorted arrays are **aligned at clone time**. That holds for the current clone implementation (sequential copy preserving `order`). If live and draft arrays were ever misaligned when the map is built (different lengths, sort drift, manual data repair), index pairing could associate **wrong** live/draft ids. The resulting JSON map would still look “explicit” but would be **incorrect**.

After clone, **reorder on the draft** does not change ids; pending ops should use those ids, not the map. Pending ops that still reference **live** ids depend on the clone map being correct at build time.

## Frontend safety when map is wrong or incomplete

- Unmapped live id → **conflict**, not a neighbor question.
- Reorder payloads remap only listed ids; missing entry → **conflict**.