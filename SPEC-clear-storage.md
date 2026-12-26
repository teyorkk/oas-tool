# Spec: Clear Local Storage in Settings

## Assumptions
1. **"Clear storage" clears Version History snapshots (`spec_snapshots`)**, and optionally reclaims SQLite disk space via `VACUUM`, while **preserving user preferences** (theme, codegen rule toggles) unless the user explicitly chooses to reset everything.
2. **In-app confirmation step required:** Clicking **Clear History** reveals an explicit inline confirmation step (`Confirm Clear` / `Cancel`) so users never accidentally wipe all stored specs with one stray click (no native `window.confirm`).
3. **Zero schema changes & offline-only:** Uses the existing SQLite `spec_snapshots` table and `app_settings` table.
4. **Live UI feedback:** Displays current snapshot count and approximate SQLite database size in Settings before and after clearing, plus clears any stale `lastValidation` / preset compare snapshot IDs held in memory in `App.tsx`.

---

## 1. Objective
Give users an easy, safe way inside **Settings** to inspect how much local SQLite storage OAS Guardian is using and clear all saved **Version History** snapshots (and reclaim disk space with `VACUUM`).

### User Stories
- As a user, I want to see how many snapshots are stored and the SQLite database file size in **Settings**.
- As a user, I want to click **Clear Version History**, confirm the action, and have all stored OpenAPI snapshots deleted and disk space reclaimed (`VACUUM`).
- As a user, I want my theme and codegen diagnostic preferences to stay intact after clearing history (unless I click **Reset Defaults**).

---

## 2. Backend & Frontend Contracts

### Backend (`internal/storage` & `internal/app`)
- **`storage.HistoryRepo.ClearAll() (int64, error)`**: Deletes all rows from `spec_snapshots`, runs `VACUUM` to reclaim disk space, and returns the number of deleted rows.
- **`storage.Store.Stats() (domain.StorageStats, error)`**: Returns `{ snapshotCount, databasePath, sizeBytes }`.
- **`app.App.GetStorageStats() (domain.StorageStats, error)`**: Exposes storage usage to Settings.
- **`app.App.ClearHistoryStorage() (int64, error)`**: Deletes all history snapshots and vacuums SQLite, returning the count removed.

### Frontend (`frontend/src`)
- **`frontend/src/types/domain.ts`**: Add `StorageStats`.
- **`frontend/src/lib/backend.ts`**: Add `getStorageStats()` and `clearHistoryStorage()`.
- **`frontend/src/pages/Settings.tsx`**: Show snapshot count + formatted DB size under **Local SQLite Storage**, plus a destructive **Clear Version History** button with inline **Confirm Delete** / **Cancel** confirmation.
- **`frontend/src/App.tsx`**: Optional `onStorageCleared` callback to clear any in-memory `compareBaseId`, `compareTargetId`, and `lastValidation` references pointing to deleted snapshot IDs.

---

## 3. Commands

```bash
# Go unit tests (race detector + coverage)
go test ./internal/... -race -cover

# Frontend typecheck & production build
cd frontend && npm run build

# Native Linux build
~/go/bin/wails build -tags webkit2_41
```

---

## 4. Project Structure

```
internal/
├── domain/models.go              # Add StorageStats DTO
├── storage/history_repo.go       # Add ClearAll() + Store.Stats()
├── storage/storage_test.go       # Unit tests for ClearAll & Stats
├── app/history_handlers.go       # Add GetStorageStats & ClearHistoryStorage RPCs
└── app/app_test.go               # Test clear storage RPC preserves settings
frontend/src/
├── types/domain.ts               # Add StorageStats interface
├── lib/backend.ts                # Wire getStorageStats & clearHistoryStorage
├── pages/Settings.tsx            # Storage stats + Clear Version History confirmation UI
└── App.tsx                       # Clear stale in-memory snapshot IDs after clear
```

---

## 5. Code Style

```go
// ClearAll removes all persisted specification snapshots and reclaims SQLite space.
func (r *HistoryRepo) ClearAll() (int64, error) {
	res, err := r.store.db.Exec(`DELETE FROM spec_snapshots;`)
	if err != nil {
		return 0, fmt.Errorf("clear snapshot history: %w", err)
	}
	deleted, _ := res.RowsAffected()
	_, _ = r.store.db.Exec(`VACUUM;`)
	return deleted, nil
}
```

---

## 6. Testing Strategy
- **Go unit tests:**
  - `storage.ClearAll()` deletes all snapshots, leaves `app_settings` untouched, and reports exact deleted row count.
  - `storage.Stats()` returns accurate `snapshotCount` and non-negative `sizeBytes` (including `:memory:`).
  - `app.ClearHistoryStorage()` removes all snapshots while preserving theme/codegen settings.
- **Frontend verification:** `cd frontend && npm run build` passes cleanly with strict TypeScript.

---

## 7. Boundaries
- **Always:** Confirm destructively in-UI before clearing, run `go test ./internal/... -race` and `cd frontend && npm run build`, use a short-lived `feat/clear-storage` branch.
- **Ask first:** Changing the SQLite schema or deleting the physical `.db` file itself.
- **Never:** Wipe `app_settings` when clearing history, delete without user confirmation, or commit secrets/build artifacts.

---

## 8. Success Criteria
- **Settings** displays current SQLite snapshot count, DB file path, and approximate file size.
- Clicking **Clear Version History** requires explicit inline confirmation (**Confirm** / **Cancel**).
- Confirming deletes all snapshots, runs `VACUUM`, updates the displayed count to `0`, preserves user theme/codegen preferences, and clears any stale snapshot references in memory.
- All Go tests (`-race`) and `cd frontend && npm run build` pass cleanly.

## Open Questions (Resolved)
1. **Provide both options:**
   - **Clear File History:** Deletes all saved `spec_snapshots` (clearing **Version History** and the **Compare Specifications** dropdown combo boxes) and runs `VACUUM`, preserving theme & codegen preferences.
   - **Clear Everything & Reset Settings:** Deletes all saved `spec_snapshots`, resets `app_settings` to defaults, clears `localStorage` UI preferences, runs `VACUUM`, and resets in-memory app state.
