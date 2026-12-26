package app

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"oas-guardian/internal/differ"
	"oas-guardian/internal/domain"
)

// CompareSpecs performs a semantic comparison between Base and Target specifications.
func (a *App) CompareSpecs(req domain.CompareRequest) (domain.DiffReport, error) {
	baseName, baseRaw, err := a.resolveSpecSource("base", req.Base)
	if err != nil {
		return domain.DiffReport{}, err
	}
	targetName, targetRaw, err := a.resolveSpecSource("target", req.Target)
	if err != nil {
		return domain.DiffReport{}, err
	}

	report, err := differ.Compare(baseName, baseRaw, targetName, targetRaw)
	if err != nil {
		return domain.DiffReport{}, err
	}
	if report.Endpoints == nil {
		report.Endpoints = make([]domain.EndpointDiff, 0)
	}
	return report, nil
}

// CheckEquivalence checks whether two specifications (e.g. YAML and JSON) normalize to the exact same OpenAPI contract.
func (a *App) CheckEquivalence(req domain.CompareRequest) (domain.EquivalenceResult, error) {
	baseName, baseRaw, err := a.resolveSpecSource("base", req.Base)
	if err != nil {
		return domain.EquivalenceResult{}, err
	}
	targetName, targetRaw, err := a.resolveSpecSource("target", req.Target)
	if err != nil {
		return domain.EquivalenceResult{}, err
	}
	return differ.CheckEquivalence(baseName, baseRaw, targetName, targetRaw)
}

func (a *App) resolveSpecSource(label string, src domain.SpecSourceInput) (fileName string, rawContent string, err error) {
	if id := strings.TrimSpace(src.SnapshotID); id != "" {
		if a.history == nil {
			return "", "", fmt.Errorf("history storage is not initialized")
		}
		snap, err := a.history.GetByID(id)
		if err != nil {
			return "", "", fmt.Errorf("load %s snapshot %q: %w", label, id, err)
		}
		return snap.Summary.FileName, snap.RawContent, nil
	}

	if path := strings.TrimSpace(src.FilePath); path != "" {
		info, err := os.Stat(path)
		if err != nil {
			return "", "", fmt.Errorf("stat %s file %q: %w", label, path, err)
		}
		if info.IsDir() {
			return "", "", fmt.Errorf("%s path %q is a directory", label, path)
		}
		if info.Size() > maxSpecBytes {
			return "", "", fmt.Errorf("%s file %q exceeds 25 MB limit", label, path)
		}
		data, err := os.ReadFile(path)
		if err != nil {
			return "", "", fmt.Errorf("read %s file %q: %w", label, path, err)
		}
		return filepath.Base(path), string(data), nil
	}

	if strings.TrimSpace(src.RawContent) != "" {
		if len(src.RawContent) > maxSpecBytes {
			return "", "", fmt.Errorf("%s specification exceeds 25 MB limit", label)
		}
		name := strings.TrimSpace(src.FileName)
		if name == "" {
			name = label + "-spec.yaml"
		}
		return name, src.RawContent, nil
	}

	return "", "", fmt.Errorf("%s specification is required (select a file or history version)", label)
}
