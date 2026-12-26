package storage_test

import (
	"testing"

	"oas-guardian/internal/domain"
	"oas-guardian/internal/storage"
)

func TestHistoryRepoCRUDAndMetadataList(t *testing.T) {
	store, err := storage.Open(":memory:")
	if err != nil {
		t.Fatalf("storage.Open(:memory:) failed: %v", err)
	}
	defer store.Close()

	history := storage.NewHistoryRepo(store)

	first := domain.SpecSnapshot{
		Summary: domain.SpecSummary{
			ID:             "snap-1",
			Title:          "Orders API",
			Version:        "1.0.0",
			OpenAPIVersion: "3.0.3",
			Format:         domain.FormatYAML,
			FileName:       "orders-v1.yaml",
			CanonicalHash:  "hash-aaa",
			EndpointCount:  3,
			Valid:          true,
			ErrorCount:     0,
			WarningCount:   1,
			InfoCount:      0,
			CreatedAt:      "2026-12-26T10:00:00Z",
		},
		RawContent: "openapi: 3.0.3\ninfo:\n  title: Orders API\n  version: 1.0.0\npaths: {}\n",
		Issues: []domain.Issue{
			{
				Severity: domain.SeverityWarning,
				Category: domain.CategoryCodegen,
				Code:     "CODEGEN_MISSING_OPERATION_ID",
				Message:  "GET /orders is missing operationId",
				Location: "GET /orders",
			},
		},
	}

	second := domain.SpecSnapshot{
		Summary: domain.SpecSummary{
			ID:             "snap-2",
			Title:          "Orders API",
			Version:        "1.1.0",
			OpenAPIVersion: "3.1.0",
			Format:         domain.FormatJSON,
			FileName:       "orders-v1.1.json",
			CanonicalHash:  "hash-bbb",
			EndpointCount:  4,
			Valid:          false,
			ErrorCount:     2,
			WarningCount:   0,
			InfoCount:      1,
			CreatedAt:      "2026-12-26T11:00:00Z",
		},
		RawContent: `{"openapi":"3.1.0","info":{"title":"Orders API","version":"1.1.0"},"paths":{}}`,
		Issues:     nil,
	}

	if err := history.Save(first); err != nil {
		t.Fatalf("Save(first) failed: %v", err)
	}
	if err := history.Save(second); err != nil {
		t.Fatalf("Save(second) failed: %v", err)
	}

	list, err := history.List()
	if err != nil {
		t.Fatalf("List() failed: %v", err)
	}
	if len(list) != 2 {
		t.Fatalf("expected 2 summaries, got %d", len(list))
	}
	if list[0].ID != "snap-2" || list[1].ID != "snap-1" {
		t.Fatalf("expected newest-first order [snap-2, snap-1], got [%s, %s]", list[0].ID, list[1].ID)
	}

	gotFirst, err := history.GetByID("snap-1")
	if err != nil {
		t.Fatalf("GetByID(snap-1) failed: %v", err)
	}
	if gotFirst.RawContent != first.RawContent {
		t.Fatalf("RawContent mismatch: got %q, want %q", gotFirst.RawContent, first.RawContent)
	}
	if len(gotFirst.Issues) != 1 || gotFirst.Issues[0].Code != "CODEGEN_MISSING_OPERATION_ID" {
		t.Fatalf("Issues roundtrip mismatch: got %+v", gotFirst.Issues)
	}

	if err := history.Delete("snap-1"); err != nil {
		t.Fatalf("Delete(snap-1) failed: %v", err)
	}

	afterDelete, err := history.List()
	if err != nil {
		t.Fatalf("List() after delete failed: %v", err)
	}
	if len(afterDelete) != 1 || afterDelete[0].ID != "snap-2" {
		t.Fatalf("expected only snap-2 remaining, got %+v", afterDelete)
	}
}

func TestSettingsRepoDefaultsAndPersistence(t *testing.T) {
	store, err := storage.Open(":memory:")
	if err != nil {
		t.Fatalf("storage.Open(:memory:) failed: %v", err)
	}
	defer store.Close()

	repo := storage.NewSettingsRepo(store)

	initial, err := repo.Get()
	if err != nil {
		t.Fatalf("Get() initial failed: %v", err)
	}
	if initial.Theme != "dark" || !initial.CodegenRules.NoInlineSchemas {
		t.Fatalf("unexpected initial defaults: %+v", initial)
	}

	updated := initial
	updated.Theme = "light"
	updated.CodegenRules.NoInlineSchemas = false
	if err := repo.Save(updated); err != nil {
		t.Fatalf("Save() failed: %v", err)
	}

	reloaded, err := repo.Get()
	if err != nil {
		t.Fatalf("Get() reloaded failed: %v", err)
	}
	if reloaded.Theme != "light" {
		t.Fatalf("expected theme 'light', got %q", reloaded.Theme)
	}
	if reloaded.CodegenRules.NoInlineSchemas {
		t.Fatal("expected NoInlineSchemas=false after save")
	}
	if !reloaded.CodegenRules.RequireOperationID {
		t.Fatal("expected RequireOperationID=true to remain preserved")
	}
}

func TestHistoryRepoClearAllAndStatsPreservesSettings(t *testing.T) {
	store, err := storage.Open(":memory:")
	if err != nil {
		t.Fatalf("storage.Open(:memory:) failed: %v", err)
	}
	defer store.Close()

	history := storage.NewHistoryRepo(store)
	settings := storage.NewSettingsRepo(store)

	s := domain.DefaultSettings()
	s.Theme = "light"
	if err := settings.Save(s); err != nil {
		t.Fatalf("settings.Save failed: %v", err)
	}

	if err := history.Save(domain.SpecSnapshot{
		Summary: domain.SpecSummary{
			ID: "c1", Title: "API", Version: "1.0.0", Format: domain.FormatYAML, FileName: "a.yaml", CreatedAt: "2026-12-27T00:00:00Z",
		},
		RawContent: "openapi: 3.0.3",
	}); err != nil {
		t.Fatalf("Save failed: %v", err)
	}

	statsBefore, err := store.Stats()
	if err != nil || statsBefore.SnapshotCount != 1 {
		t.Fatalf("expected 1 snapshot in stats, got %+v err=%v", statsBefore, err)
	}

	deleted, err := history.ClearAll()
	if err != nil || deleted != 1 {
		t.Fatalf("expected deleted=1, got %d err=%v", deleted, err)
	}

	statsAfter, err := store.Stats()
	if err != nil || statsAfter.SnapshotCount != 0 {
		t.Fatalf("expected 0 snapshots after ClearAll, got %+v err=%v", statsAfter, err)
	}

	afterSettings, err := settings.Get()
	if err != nil || afterSettings.Theme != "light" {
		t.Fatalf("expected settings theme 'light' preserved after ClearAll, got %+v err=%v", afterSettings, err)
	}
}
