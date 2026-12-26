package app

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/google/uuid"

	"oas-guardian/internal/domain"
	"oas-guardian/internal/validator"
)

const maxSpecBytes = 25 * 1024 * 1024 // 25 MB safety limit for local specification files

// SelectSpecFile opens the native file picker for YAML/JSON OpenAPI specifications.
func (a *App) SelectSpecFile() (string, error) {
	if a.dialogs == nil {
		return "", fmt.Errorf("native file dialog provider is not configured")
	}
	return a.dialogs.OpenSpecFile(a.Context())
}

// ImportAndValidate reads a local OpenAPI YAML/JSON file, validates it, and persists a snapshot to SQLite.
func (a *App) ImportAndValidate(filePath string) (domain.ValidationResult, error) {
	cleaned := strings.TrimSpace(filePath)
	if cleaned == "" {
		return domain.ValidationResult{}, fmt.Errorf("file path is required")
	}

	info, err := os.Stat(cleaned)
	if err != nil {
		return domain.ValidationResult{}, fmt.Errorf("stat %q: %w", cleaned, err)
	}
	if info.IsDir() {
		return domain.ValidationResult{}, fmt.Errorf("%q is a directory, expected a YAML or JSON file", cleaned)
	}
	if info.Size() > maxSpecBytes {
		return domain.ValidationResult{}, fmt.Errorf("file exceeds 25 MB maximum supported specification size")
	}

	rawBytes, err := os.ReadFile(cleaned)
	if err != nil {
		return domain.ValidationResult{}, fmt.Errorf("read %q: %w", cleaned, err)
	}

	fileName := filepath.Base(cleaned)
	return a.validateAndPersist(fileName, cleaned, string(rawBytes))
}

// ValidateRaw validates dragged-and-dropped or pasted OpenAPI YAML/JSON content and persists a snapshot.
func (a *App) ValidateRaw(fileName, rawContent string) (domain.ValidationResult, error) {
	if len(rawContent) > maxSpecBytes {
		return domain.ValidationResult{}, fmt.Errorf("specification content exceeds 25 MB maximum size")
	}
	name := strings.TrimSpace(fileName)
	if name == "" {
		name = "untitled-spec.yaml"
	}
	return a.validateAndPersist(name, "", rawContent)
}

func (a *App) validateAndPersist(fileName, filePath, rawContent string) (domain.ValidationResult, error) {
	settings, err := a.GetSettings()
	if err != nil {
		settings = domain.DefaultSettings()
	}

	res := validator.Validate(fileName, rawContent, settings.CodegenRules)
	res.Summary.FilePath = filePath
	if res.Issues == nil {
		res.Issues = make([]domain.Issue, 0)
	}

	if a.history != nil && settings.AutoSaveHistory && strings.TrimSpace(rawContent) != "" {
		snapID := uuid.NewString()
		res.SnapshotID = snapID
		res.Summary.ID = snapID

		snap := domain.SpecSnapshot{
			Summary:    res.Summary,
			RawContent: rawContent,
			Issues:     res.Issues,
		}
		if err := a.history.Save(snap); err != nil {
			return res, fmt.Errorf("save snapshot history: %w", err)
		}
	}

	return res, nil
}
