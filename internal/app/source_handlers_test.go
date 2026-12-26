package app_test

import (
	"os"
	"path/filepath"
	"testing"

	"oas-guardian/internal/app"
	"oas-guardian/internal/domain"
	"oas-guardian/internal/storage"
)

func TestAppLoadSpecContentComputeLineDiffAndSaveAs(t *testing.T) {
	store, err := storage.Open(":memory:")
	if err != nil {
		t.Fatalf("open memory store: %v", err)
	}
	defer store.Close()

	saveTarget := filepath.Join(t.TempDir(), "edited-petstore.yaml")
	application := app.NewApp(store, stubDialogs{savePath: saveTarget})

	// Import a file into SQLite, then remove the original file to ensure LoadSpecContent works offline from SnapshotID.
	origFile := filepath.Join(t.TempDir(), "orig.yaml")
	origBody := "openapi: 3.0.3\ninfo:\n  title: Orig\n  version: 1.0.0\npaths: {}\n"
	if err := os.WriteFile(origFile, []byte(origBody), 0o644); err != nil {
		t.Fatalf("write origFile: %v", err)
	}
	imported, err := application.ImportAndValidate(origFile)
	if err != nil {
		t.Fatalf("ImportAndValidate failed: %v", err)
	}
	_ = os.Remove(origFile)

	loaded, err := application.LoadSpecContent(domain.SpecSourceInput{SnapshotID: imported.SnapshotID})
	if err != nil {
		t.Fatalf("LoadSpecContent(SnapshotID) failed: %v", err)
	}
	if loaded.RawContent != origBody || loaded.Format != domain.FormatYAML || loaded.FileName != "orig.yaml" {
		t.Fatalf("unexpected loaded content: %+v", loaded)
	}

	editedBody := "openapi: 3.1.0\ninfo:\n  title: Orig Edited\n  version: 1.1.0\npaths: {}\n"
	rows, err := application.ComputeLineDiff(loaded.RawContent, editedBody)
	if err != nil || len(rows) == 0 {
		t.Fatalf("ComputeLineDiff failed: len=%d err=%v", len(rows), err)
	}

	// SaveSpecFile must always use Save As dialog (saveTarget) without touching origFile.
	savedPath, err := application.SaveSpecFile("orig-edited.yaml", editedBody)
	if err != nil {
		t.Fatalf("SaveSpecFile failed: %v", err)
	}
	if savedPath != saveTarget {
		t.Fatalf("expected Save As target %q, got %q", saveTarget, savedPath)
	}
	diskBytes, err := os.ReadFile(saveTarget)
	if err != nil || string(diskBytes) != editedBody {
		t.Fatalf("saved file content mismatch: err=%v body=%q", err, string(diskBytes))
	}

	// Cancelled Save As dialog returns "" cleanly without error.
	cancelApp := app.NewApp(store, stubDialogs{savePath: ""})
	cancelledPath, err := cancelApp.SaveSpecFile("orig.yaml", editedBody)
	if err != nil || cancelledPath != "" {
		t.Fatalf("expected empty path and nil error on cancel, got path=%q err=%v", cancelledPath, err)
	}
}
