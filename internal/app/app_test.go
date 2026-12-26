package app_test

import (
	"path/filepath"
	"testing"

	"oas-guardian/internal/app"
	"oas-guardian/internal/storage"
)

func TestAppSettingsRoundTrip(t *testing.T) {
	store, err := storage.Open(":memory:")
	if err != nil {
		t.Fatalf("open memory store: %v", err)
	}
	defer store.Close()

	application := app.NewApp(store, nil)

	info := application.GetAppInfo()
	if info["name"] != "OAS Guardian" {
		t.Fatalf("unexpected app name: %q", info["name"])
	}

	initial, err := application.GetSettings()
	if err != nil {
		t.Fatalf("GetSettings failed: %v", err)
	}
	if initial.Theme != "dark" {
		t.Fatalf("expected default dark theme, got %q", initial.Theme)
	}

	initial.Theme = "light"
	saved, err := application.SaveSettings(initial)
	if err != nil {
		t.Fatalf("SaveSettings failed: %v", err)
	}
	if saved.Theme != "light" {
		t.Fatalf("expected saved theme 'light', got %q", saved.Theme)
	}
}

func TestAppImportAndValidatePersistsSnapshot(t *testing.T) {
	store, err := storage.Open(":memory:")
	if err != nil {
		t.Fatalf("open memory store: %v", err)
	}
	defer store.Close()

	application := app.NewApp(store, nil)

	specPath := filepath.Join("..", "..", "testdata", "petstore_v1.yaml")
	res, err := application.ImportAndValidate(specPath)
	if err != nil {
		t.Fatalf("ImportAndValidate failed: %v", err)
	}
	if !res.Valid || res.SnapshotID == "" {
		t.Fatalf("expected valid result with SnapshotID, got %+v", res)
	}

	rawRes, err := application.ValidateRaw("inline.yaml", "openapi: 3.0.3\ninfo:\n  title: Inline\n  version: 1.0.0\npaths: {}\n")
	if err != nil {
		t.Fatalf("ValidateRaw failed: %v", err)
	}
	if !rawRes.Valid || rawRes.SnapshotID == "" {
		t.Fatalf("expected valid raw result with SnapshotID, got %+v", rawRes)
	}

	history := storage.NewHistoryRepo(store)
	items, err := history.List()
	if err != nil {
		t.Fatalf("history.List failed: %v", err)
	}
	if len(items) != 2 {
		t.Fatalf("expected 2 saved snapshots in history, got %d", len(items))
	}
}
