# Sprint 2 sign-off evidence

## Sprint scope

Sprint 2 covers farm setup, dairy records, inventory records, archive behavior, and the mobile screens needed to demonstrate those workflows.

Sameer's assigned tasks are S2-9 through S2-17.

## Acceptance mapping

| Task | Acceptance evidence | Status |
|---|---|---|
| S2-9 | `sheds` and `animal_groups` tables, farm-scoped APIs, unique names, validation | Complete |
| S2-10 | Mobile shed and group list, create, edit, archive, restore controls | Complete |
| S2-11 | `animals` table, farm-level unique tag validation, shed/group links | Complete |
| S2-12 | Mobile animal list, create, edit, archive, restore controls | Complete |
| S2-13 | Archive and restore APIs; archived records hidden by default and available with `Show archived` | Complete |
| S2-14 | Feeding API and mobile feeding form with feed type, quantity, date, and issue note | Complete |
| S2-15 | Health API and mobile health form with event type, date, notes, and treatment | Complete |
| S2-16 | Stock items and movements for receive, issue, waste, and adjustment | Complete |
| S2-17 | Mobile stock list, edit, archive, restore, receive, issue, waste, and adjustment controls | Complete |

## Backend test evidence

The dedicated test file is `backend/tests/test_sprint2_dairy_inventory.py`.

It covers:

- Shed, group, and animal creation.
- Unique animal tags within a farm.
- Feeding records and health events.
- Archive, restore, and archived-list behavior.
- Farm-to-farm tenant isolation.
- Stock receiving, issuing, waste, and adjustment rules.
- Mandatory reasons for waste and adjustments.
- Worker write protection.

Verification commands:

```text
cd backend
python3 -m compileall -q app alembic tests
pytest -q
```

The local environment without `TEST_DATABASE_URL` reports the existing unit-test result and skips database-backed API tests. For the final Sprint 2 demo, run the same suite with a dedicated PostgreSQL test database so the API cases execute.

## Mobile test evidence

Verification commands:

```text
cd mobile
npx tsc --noEmit
npm test
```

The TypeScript check passed. The mobile test suite passed all 10 existing tests.

## Screenshot evidence to place in the FYP report

Capture these screens from the real Expo app after logging in as a supervisor. Use the same demo farm for every screenshot.

| Screenshot | Required view | Suggested filename |
|---|---|---|
| 1 | Home screen showing Milk recording and Inventory | `S2-01-home-menu.png` |
| 2 | Sheds and groups list with one active shed and group | `S2-02-sheds-groups.png` |
| 3 | Shed edit form with saved values | `S2-03-edit-shed.png` |
| 4 | Archived shed visible after Show archived is enabled | `S2-04-archived-shed.png` |
| 5 | Animal list with tag number and breed | `S2-05-animal-list.png` |
| 6 | Feeding record form with feed issue note | `S2-06-feeding-record.png` |
| 7 | Health event and treatment form | `S2-07-health-event.png` |
| 8 | Stock list showing quantity and low-stock state | `S2-08-stock-list.png` |
| 9 | Stock receive and issue controls | `S2-09-stock-movements.png` |
| 10 | Waste and adjustment controls with reason field | `S2-10-stock-adjustment.png` |

For each screenshot, include the related task ID in the caption. Example:

> **Figure 4.12:** Archived shed list showing that archived records are hidden from the normal list and can be displayed through the archive filter (S2-13).

## Demo sequence

1. Log in as a supervisor.
2. Open Milk recording.
3. Create a shed named `Main Dairy Shed`.
4. Create a group named `Milking Cows`.
5. Create an animal with tag `A-001` and breed `Sahiwal`.
6. Edit the animal and save the change.
7. Archive the shed and show it through the archived filter.
8. Restore the shed.
9. Add a feeding record with an issue note.
10. Add a health event with a treatment note.
11. Open Inventory and create `Cattle Feed` with an opening quantity of 100 kg.
12. Receive 25 kg and issue 10 kg.
13. Record waste with a reason.
14. Record an adjustment with a reason.
15. Show the final stock quantity and the movement history in Swagger or the database.

## Sign-off statement

The Sprint 2 implementation for S2-9 through S2-17 is complete in the source code. The backend migration, APIs, validation, tenant isolation, mobile screens, archive controls, stock movement controls, and dedicated test cases are included in this increment. The final report requires the runtime screenshots listed above as presentation evidence from the team's physical test device.
