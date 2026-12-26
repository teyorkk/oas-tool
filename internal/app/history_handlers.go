package app

import (
	"fmt"
	"strings"

	"oas-guardian/internal/domain"
	"oas-guardian/internal/validator"
)

// ListHistory returns all locally persisted OpenAPI specification summaries ordered newest-first.
func (a *App) ListHistory() ([]domain.SpecSummary, error) {
	if a.history == nil {
		return []domain.SpecSummary{}, nil
	}
	return a.history.List()
}

// GetHistorySnapshot loads a single persisted snapshot including its full raw YAML/JSON content.
func (a *App) GetHistorySnapshot(id string) (domain.SpecSnapshot, error) {
	if a.history == nil {
		return domain.SpecSnapshot{}, fmt.Errorf("history repository is not initialized")
	}
	cleaned := strings.TrimSpace(id)
	if cleaned == "" {
		return domain.SpecSnapshot{}, fmt.Errorf("snapshot ID is required")
	}
	return a.history.GetByID(cleaned)
}

// InspectHistorySnapshot re-validates a stored snapshot against the user's active codegen settings
// without inserting a duplicate snapshot row.
func (a *App) InspectHistorySnapshot(id string) (domain.ValidationResult, error) {
	snap, err := a.GetHistorySnapshot(id)
	if err != nil {
		return domain.ValidationResult{}, err
	}
	settings, err := a.GetSettings()
	if err != nil {
		settings = domain.DefaultSettings()
	}

	res := validator.Validate(snap.Summary.FileName, snap.RawContent, settings.CodegenRules)
	res.SnapshotID = snap.Summary.ID
	res.Summary.ID = snap.Summary.ID
	res.Summary.CreatedAt = snap.Summary.CreatedAt
	res.Summary.FilePath = snap.Summary.FilePath
	return res, nil
}

// DeleteHistoryItem removes a saved specification snapshot from local SQLite storage.
func (a *App) DeleteHistoryItem(id string) error {
	if a.history == nil {
		return fmt.Errorf("history repository is not initialized")
	}
	cleaned := strings.TrimSpace(id)
	if cleaned == "" {
		return fmt.Errorf("snapshot ID is required")
	}
	return a.history.Delete(cleaned)
}

// GetStorageStats returns the current snapshot count, database path, and approximate SQLite file size.
func (a *App) GetStorageStats() (domain.StorageStats, error) {
	if a.store == nil {
		return domain.StorageStats{}, fmt.Errorf("storage is not initialized")
	}
	return a.store.Stats()
}

// ClearHistoryStorage removes all saved specification snapshots (clearing Version History and Compare
// dropdowns) and runs VACUUM while preserving user settings.
func (a *App) ClearHistoryStorage() (int64, error) {
	if a.history == nil {
		return 0, fmt.Errorf("history repository is not initialized")
	}
	return a.history.ClearAll()
}

// ClearAllStorageAndReset removes all saved specification snapshots, resets preferences to defaults,
// runs VACUUM, and returns the reset Settings record.
func (a *App) ClearAllStorageAndReset() (domain.Settings, error) {
	if a.history == nil || a.settings == nil {
		return domain.DefaultSettings(), fmt.Errorf("storage repositories are not initialized")
	}
	if _, err := a.history.ClearAll(); err != nil {
		return domain.Settings{}, err
	}
	defaults := domain.DefaultSettings()
	return a.SaveSettings(defaults)
}
