# Manual browser QA — instructor exam draft (not executed by CI)

Perform in a dev/staging environment. **Do not** treat this list as passed unless you run it.

## Setup

- [ ] Log in as course owner with a **published** course containing an exam.
- [ ] Open course builder → exam lesson (and separately `/dashboard/exams/[id]/edit`).

## Exam settings + refresh

- [ ] Change title, description, time limit, availability; wait for save chip (**Editing** → **Saving** → **Saved**).
- [ ] Hard refresh; confirm **recovery banner** if ops were pending, or server values if fully synced.
- [ ] Restore local draft from banner; confirm meta applies.

## Questions + refresh

- [ ] Edit question title (blur), points, explanation; refresh mid-**Editing**; confirm local recovery or synced server text.
- [ ] Add question, delete question, reorder; refresh; confirm no duplicate questions after sync settles.

## Options + correct answers

- [ ] Add/remove option; change correct single/multi; disconnect below, then confirm sync.

## Offline / reconnect

- [ ] DevTools → Offline; edit question title; status **Offline** (or **Editing** with local persist).
- [ ] Go Online; status **Reconnecting**/**Saving**; ends **Saved** or surfaces **Failed**/**Conflict**.

## Recovery banner

- [ ] With pending local ops, refresh; banner appears.
- [ ] **Restore** vs **Dismiss** behave as labeled.

## Course revision while pending

- [ ] On published course, edit exam locally (or throttle network so ops stay pending).
- [ ] Trigger draft revision (edit published course); exam physical id changes.
- [ ] Confirm sync completes, **Conflict** for unmapped ops, or mapped ops apply to draft exam — not silent wrong target.

## Save status during debounce

- [ ] Type quickly in question title: **Editing** during debounce; not **Saved** until idle + sync.
- [ ] Dashboard exam edit: change title in shell; **Editing** before 600ms enqueue; same after sync.

## Learner isolation (smoke)

- [ ] Start learner exam attempt; confirm attempt autosave still uses learner flow (separate from instructor banner/chip).