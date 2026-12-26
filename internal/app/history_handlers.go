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
