package app_test

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"oas-guardian/internal/app"
	"oas-guardian/internal/domain"
	"oas-guardian/internal/storage"
)

type stubDialogs struct {
	openPath string
	savePath string
}

func (s stubDialogs) OpenSpecFile(_ context.Context) (string, error) {
	return s.openPath, nil
}

func (s stubDialogs) SaveReportFile(_ context.Context, _, _ string) (string, error) {
	return s.savePath, nil
}

func (s stubDialogs) SaveSpecFile(_ context.Context, _, _ string) (string, error) {
	return s.savePath, nil
}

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

func TestAppCompareSpecsAndCheckEquivalence(t *testing.T) {
	store, err := storage.Open(":memory:")
	if err != nil {
		t.Fatalf("open memory store: %v", err)
	}
	defer store.Close()

	application := app.NewApp(store, nil)

	v1YAMLPath := filepath.Join("..", "..", "testdata", "petstore_v1.yaml")
	v1JSONPath := filepath.Join("..", "..", "testdata", "petstore_v1.json")
	v2YAMLPath := filepath.Join("..", "..", "testdata", "petstore_v2_breaking.yaml")

	eq, err := application.CheckEquivalence(domain.CompareRequest{
		Base:   domain.SpecSourceInput{FilePath: v1YAMLPath},
		Target: domain.SpecSourceInput{FilePath: v1JSONPath},
	})
	if err != nil {
		t.Fatalf("CheckEquivalence failed: %v", err)
	}
	if !eq.Equal {
		t.Fatalf("expected YAML and JSON files to be equivalent, got %+v", eq)
	}

	// Import v1 into history and compare from SnapshotID -> FilePath.
	imported, err := application.ImportAndValidate(v1YAMLPath)
	if err != nil {
		t.Fatalf("ImportAndValidate failed: %v", err)
	}

	diff, err := application.CompareSpecs(domain.CompareRequest{
		Base:   domain.SpecSourceInput{SnapshotID: imported.SnapshotID},
		Target: domain.SpecSourceInput{FilePath: v2YAMLPath},
	})
	if err != nil {
		t.Fatalf("CompareSpecs failed: %v", err)
	}
	if !diff.HasBreaking || len(diff.Endpoints) == 0 {
		t.Fatalf("expected breaking endpoint diffs, got %+v", diff)
	}
}

func TestAppExportReportAndGenerateTeamsAnnouncement(t *testing.T) {
	store, err := storage.Open(":memory:")
	if err != nil {
		t.Fatalf("open memory store: %v", err)
	}
	defer store.Close()

	outFile := filepath.Join(t.TempDir(), "diff-report.html")
	application := app.NewApp(store, stubDialogs{savePath: outFile})

	req := domain.CompareRequest{
		Base:   domain.SpecSourceInput{FilePath: filepath.Join("..", "..", "testdata", "petstore_v1.yaml")},
		Target: domain.SpecSourceInput{FilePath: filepath.Join("..", "..", "testdata", "petstore_v2_breaking.yaml")},
	}

	savedPath, err := application.ExportReport(req, "html")
	if err != nil {
		t.Fatalf("ExportReport(html) failed: %v", err)
	}
	if savedPath != outFile {
		t.Fatalf("expected savedPath %q, got %q", outFile, savedPath)
	}
	written, err := os.ReadFile(outFile)
	if err != nil || !strings.Contains(strings.ToLower(string(written)), "<!doctype html>") {
		t.Fatalf("expected valid HTML file written, err=%v", err)
	}

	teamsMsg, err := application.GenerateTeamsAnnouncement(req)
	if err != nil {
		t.Fatalf("GenerateTeamsAnnouncement failed: %v", err)
	}
	if !strings.Contains(teamsMsg, "BREAKING") {
		t.Fatalf("expected Teams announcement to highlight BREAKING changes, got:\n%s", teamsMsg)
	}
}

func TestAppHistoryHandlersWorkEvenAfterOriginalFileRemoved(t *testing.T) {
	store, err := storage.Open(":memory:")
	if err != nil {
		t.Fatalf("open memory store: %v", err)
	}
	defer store.Close()

	application := app.NewApp(store, nil)

	tmpSpec := filepath.Join(t.TempDir(), "ephemeral.yaml")
	content := "openapi: 3.0.3\ninfo:\n  title: Ephemeral API\n  version: 1.0.0\npaths: {}\n"
	if err := os.WriteFile(tmpSpec, []byte(content), 0o644); err != nil {
		t.Fatalf("write ephemeral spec: %v", err)
	}

	imported, err := application.ImportAndValidate(tmpSpec)
	if err != nil {
		t.Fatalf("ImportAndValidate failed: %v", err)
	}

	// Remove the original file on disk to prove SQLite full-content snapshot independence.
	if err := os.Remove(tmpSpec); err != nil {
		t.Fatalf("remove ephemeral spec: %v", err)
	}

	items, err := application.ListHistory()
	if err != nil || len(items) != 1 {
		t.Fatalf("expected 1 history item, got len=%d err=%v", len(items), err)
	}

	snap, err := application.GetHistorySnapshot(imported.SnapshotID)
	if err != nil {
		t.Fatalf("GetHistorySnapshot failed: %v", err)
	}
	if snap.RawContent != content {
		t.Fatalf("expected stored raw content to survive file deletion")
	}

	if err := application.DeleteHistoryItem(imported.SnapshotID); err != nil {
		t.Fatalf("DeleteHistoryItem failed: %v", err)
	}

	after, err := application.ListHistory()
	if err != nil || len(after) != 0 {
		t.Fatalf("expected 0 history items after delete, got len=%d err=%v", len(after), err)
	}
}

func TestAppSettingsCodegenToggleAndReset(t *testing.T) {
	store, err := storage.Open(":memory:")
	if err != nil {
		t.Fatalf("open memory store: %v", err)
	}
	defer store.Close()

	application := app.NewApp(store, nil)

	s, err := application.GetSettings()
	if err != nil {
		t.Fatalf("GetSettings failed: %v", err)
	}
	s.CodegenRules.RequireOperationID = false
	if _, err := application.SaveSettings(s); err != nil {
		t.Fatalf("SaveSettings failed: %v", err)
	}

	// Validate a spec missing operationId and confirm the disabled rule is suppressed.
	spec := "openapi: 3.0.3\ninfo:\n  title: Toggle Test\n  version: 1.0.0\npaths:\n  /ping:\n    get:\n      responses:\n        '204':\n          description: No Content\n"
	res, err := application.ValidateRaw("toggle.yaml", spec)
	if err != nil {
		t.Fatalf("ValidateRaw failed: %v", err)
	}
	if len(res.Issues) != 0 {
		t.Fatalf("expected 0 warnings with RequireOperationID disabled, got %+v", res.Issues)
	}

	reset, err := application.ResetSettings()
	if err != nil || !reset.CodegenRules.RequireOperationID {
		t.Fatalf("expected ResetSettings to re-enable RequireOperationID, got err=%v settings=%+v", err, reset)
	}
}

func TestAppClearHistoryStorageAndClearAllStorageAndReset(t *testing.T) {
	store, err := storage.Open(":memory:")
	if err != nil {
		t.Fatalf("open memory store: %v", err)
	}
	defer store.Close()

	application := app.NewApp(store, nil)

	s, _ := application.GetSettings()
	s.Theme = "light"
	s.CodegenRules.NoUntypedObjects = false
	if _, err := application.SaveSettings(s); err != nil {
		t.Fatalf("SaveSettings failed: %v", err)
	}

	if _, err := application.ValidateRaw("one.yaml", "openapi: 3.0.3\ninfo:\n  title: One\n  version: 1.0.0\npaths: {}\n"); err != nil {
		t.Fatalf("ValidateRaw failed: %v", err)
	}

	stats, err := application.GetStorageStats()
	if err != nil || stats.SnapshotCount != 1 {
		t.Fatalf("expected 1 snapshot before clear, got %+v err=%v", stats, err)
	}

	deleted, err := application.ClearHistoryStorage()
	if err != nil || deleted != 1 {
		t.Fatalf("expected 1 deleted snapshot, got %d err=%v", deleted, err)
	}

	preserved, _ := application.GetSettings()
	if preserved.Theme != "light" || preserved.CodegenRules.NoUntypedObjects {
		t.Fatalf("expected ClearHistoryStorage to preserve settings, got %+v", preserved)
	}

	// Re-add one snapshot then clear everything & reset settings.
	if _, err := application.ValidateRaw("two.yaml", "openapi: 3.0.3\ninfo:\n  title: Two\n  version: 1.0.0\npaths: {}\n"); err != nil {
		t.Fatalf("ValidateRaw failed: %v", err)
	}
	resetSettings, err := application.ClearAllStorageAndReset()
	if err != nil {
		t.Fatalf("ClearAllStorageAndReset failed: %v", err)
	}
	if resetSettings.Theme != "dark" || !resetSettings.CodegenRules.NoUntypedObjects {
		t.Fatalf("expected default settings after ClearAllStorageAndReset, got %+v", resetSettings)
	}
	afterStats, _ := application.GetStorageStats()
	if afterStats.SnapshotCount != 0 {
		t.Fatalf("expected 0 snapshots after ClearAllStorageAndReset, got %+v", afterStats)
	}
}
