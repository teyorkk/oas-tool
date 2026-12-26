package app_test

import (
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
