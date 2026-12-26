package app

import (
	"fmt"
	"os"
	"strings"

	"oas-guardian/internal/domain"
	"oas-guardian/internal/report"
)

// ExportReport generates an HTML or Markdown comparison report and saves it via a native desktop dialog.
// Returns an empty string without error when the user cancels the save dialog.
func (a *App) ExportReport(req domain.CompareRequest, format string) (string, error) {
	if a.dialogs == nil {
		return "", fmt.Errorf("native file dialog provider is not configured")
	}

	normFormat := strings.ToLower(strings.TrimSpace(format))
	if normFormat != "md" && normFormat != "html" {
		return "", fmt.Errorf("unsupported export format %q (expected 'md' or 'html')", format)
	}

	diff, err := a.CompareSpecs(req)
	if err != nil {
		return "", err
	}

	var rendered string
	defaultName := "openapi-comparison-report.md"
	if normFormat == "html" {
		defaultName = "openapi-comparison-report.html"
		rendered, err = report.GenerateHTML(diff)
	} else {
		rendered, err = report.GenerateMarkdown(diff)
	}
	if err != nil {
		return "", fmt.Errorf("generate %s report: %w", normFormat, err)
	}

	savePath, err := a.dialogs.SaveReportFile(a.Context(), defaultName, normFormat)
	if err != nil {
		return "", fmt.Errorf("open save dialog: %w", err)
	}
	if strings.TrimSpace(savePath) == "" {
		return "", nil // User cancelled dialog
	}

	if err := os.WriteFile(savePath, []byte(rendered), 0o644); err != nil {
		return "", fmt.Errorf("write report file %q: %w", savePath, err)
	}
	return savePath, nil
}

// GenerateTeamsAnnouncement builds a copy-ready Microsoft Teams change announcement from a comparison request.
func (a *App) GenerateTeamsAnnouncement(req domain.CompareRequest) (string, error) {
	diff, err := a.CompareSpecs(req)
	if err != nil {
		return "", err
	}
	return report.GenerateTeamsAnnouncement(diff), nil
}
