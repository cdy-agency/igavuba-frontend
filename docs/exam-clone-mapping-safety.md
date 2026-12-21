# Exam clone mapping safety (Phase 2 review)

## What `examCloneMappings` contains

At **revision clone time**, the backend walks each live/draft exam pair and records:

- `questionIdMap`: `{ [liveQuestionId]: draftQuestionId }`
- `optionIdMap`: `{ [liveOptionId]: draftOptionId }`

Entries exist only for rows that were **physically cloned** in that transaction. Maps are **not** recomputed at replay from sort order.

## Reordered, deleted, or new questions after clone

| Scenario | Map contains? | Pending op replay |
|----------|---------------|-------------------|
| Cloned question (pre-clone id) | Yes | Remap via `sourceQuestionId` / `bySourceQuestionId` |
| Reordered on draft after clone | Ids unchanged | Ops use **current server ids** from UI — no remap needed |
| Deleted on live before clone | Not in draft | No draft row — N/A |
| Deleted on draft after clone | Still in map | Delete targets remapped draft id |
| Created on draft after clone | **Not** in map | Ops use new server id from API (or `clientQuestionId` after first ack) |
| Pending op still references live id after transition | Map entry | Explicit remap; **no** order fallback |

## Map build uses array index (limitation)

`buildQuestionAndOptionIdMaps` pairs `liveQuestions[i]` with `draftQuestions[i]` after both are sorted by `order`. That is **positional**, not a stable clone fingerprint. See `exam-clone-mapping-audit.md`. The JSON map must not be read as proof that two ids are the same *question* in a semantic sense—only that they were aligned at map build time.

## Why replay does not pick a random neighbor

1. **Replay never uses `order` / list index** (`remapByOrderOnly` is rejected).
2. **Patches/deletes** resolve only through:
   - `bySourceQuestionId` / `bySourceOptionId` from clone maps, or
   - `clientQuestionId` / `clientOptionId` recorded when the op was enqueued and acked once, or
   - unchanged server id when no revision map applies (standalone / same physical exam).
3. If none of the above resolve, replay returns **`conflict`** and does **not** call the API.
4. **Reorder / section move** remaps id **lists** through the same maps; an unknown id → **conflict**, not a best-guess neighbor.

Pairing at clone uses sorted `order` only to **build** the initial map at clone time (when lists are identical by construction). Client replay does not re-pair by position.