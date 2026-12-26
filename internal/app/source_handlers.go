package app

import (
	"fmt"
	"os"
	"strings"

	"oas-guardian/internal/differ"
	"oas-guardian/internal/domain"
	"oas-guardian/internal/parser"
	"oas-guardian/internal/validator"
)

// LoadSpecContent resolves raw YAML/JSON text and metadata from a history snapshot, disk file, or inline buffer.
func (a *App) LoadSpecContent(src domain.SpecSourceInput) (domain.SpecContent, error) {
	if id := strings.TrimSpace(src.SnapshotID); id != "" {
		if a.history == nil {
			return domain.SpecContent{}, fmt.Errorf("history storage is not initialized")
		}
		snap, err := a.history.GetByID(id)
		if err != nil {
			return domain.SpecContent{}, fmt.Errorf("load snapshot %q: %w", id, err)
		}
		return domain.SpecContent{
			SnapshotID: snap.Summary.ID,
			FileName:   snap.Summary.FileName,
			FilePath:   snap.Summary.FilePath,
			Format:     snap.Summary.Format,
			RawContent: snap.RawContent,
		}, nil
	}

	fileName, rawContent, err := a.resolveSpecSource("source", src)
	if err != nil {
		return domain.SpecContent{}, err
	}
	return domain.SpecContent{
		FileName:   fileName,
		FilePath:   strings.TrimSpace(src.FilePath),
		Format:     domain.DetectFormat(fileName, rawContent),
		RawContent: rawContent,
	}, nil
}

// ComputeLineDiff computes aligned side-by-side line diff rows between baseRaw and targetRaw.
func (a *App) ComputeLineDiff(baseRaw, targetRaw string) ([]domain.LineDiffRow, error) {
	if len(baseRaw) > maxSpecBytes || len(targetRaw) > maxSpecBytes {
		return nil, fmt.Errorf("specification content exceeds 25 MB limit")
	}
	rows := differ.ComputeLineDiff(baseRaw, targetRaw)
	if rows == nil {
		rows = []domain.LineDiffRow{}
	}
	return rows, nil
}

// SaveSpecFile prompts the user with a native Save As dialog and writes the edited OpenAPI specification to disk.
// Never silently overwrites an existing file without user confirmation in the OS Save As dialog.
// Returns an empty string without error when the user cancels the dialog.
func (a *App) SaveSpecFile(suggestedFileName, rawContent string) (string, error) {
	if a.dialogs == nil {
		return "", fmt.Errorf("native file dialog provider is not configured")
	}
	if len(rawContent) > maxSpecBytes {
		return "", fmt.Errorf("specification content exceeds 25 MB limit")
	}

	defaultName := strings.TrimSpace(suggestedFileName)
	if defaultName == "" {
		defaultName = "openapi-spec.yaml"
	}
	format := domain.DetectFormat(defaultName, rawContent)

	savePath, err := a.dialogs.SaveSpecFile(a.Context(), defaultName, string(format))
	if err != nil {
		return "", fmt.Errorf("open Save As dialog: %w", err)
	}
	if strings.TrimSpace(savePath) == "" {
		return "", nil
	}

	if err := os.WriteFile(savePath, []byte(rawContent), 0o644); err != nil {
		return "", fmt.Errorf("write specification to %q: %w", savePath, err)
	}
	return savePath, nil
}

// ConvertSpecFormat converts valid OpenAPI YAML to pretty JSON or JSON to 2-space indented YAML
// and automatically swaps the filename extension (.yaml/.yml <-> .json).
func (a *App) ConvertSpecFormat(fileName, rawContent, targetFormat string) (domain.SpecContent, error) {
	if len(rawContent) > maxSpecBytes {
		return domain.SpecContent{}, fmt.Errorf("specification content exceeds 25 MB limit")
	}

	target := domain.SpecFormat(strings.ToLower(strings.TrimSpace(targetFormat)))
	convertedName, convertedBody, err := parser.ConvertFormat(fileName, rawContent, target)
	if err != nil {
		return domain.SpecContent{}, err
	}
	return domain.SpecContent{
		FileName:   convertedName,
		Format:     target,
		RawContent: convertedBody,
	}, nil
}

// ValidatePreview validates YAML/JSON syntax, OpenAPI 3.0/3.1 compliance, and codegen diagnostics
// WITHOUT saving a snapshot to SQLite Version History. Ideal for live editor feedback in Compare.
func (a *App) ValidatePreview(fileName, rawContent string) (domain.ValidationResult, error) {
	if len(rawContent) > maxSpecBytes {
		return domain.ValidationResult{}, fmt.Errorf("specification content exceeds 25 MB limit")
	}
	name := strings.TrimSpace(fileName)
	if name == "" {
		name = "untitled-spec.yaml"
	}

	settings, err := a.GetSettings()
	if err != nil {
		settings = domain.DefaultSettings()
	}

	res := validator.Validate(name, rawContent, settings.CodegenRules)
	if res.Issues == nil {
		res.Issues = make([]domain.Issue, 0)
	}
	return res, nil
}
