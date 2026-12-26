package report_test

import (
	"strings"
	"testing"

	"oas-guardian/internal/domain"
	"oas-guardian/internal/report"
)

func sampleDiffReport() domain.DiffReport {
	return domain.DiffReport{
		ID:          "diff-123",
		GeneratedAt: "2026-12-26T16:00:00Z",
		Base: domain.SpecSummary{
			Title:    "Orders API",
			Version:  "1.0.0",
			Format:   domain.FormatYAML,
			FileName: "orders-v1.yaml",
		},
		Target: domain.SpecSummary{
			Title:    "Orders API <script>alert(1)</script>",
			Version:  "2.0.0",
			Format:   domain.FormatJSON,
			FileName: "orders-v2.json",
		},
		Counts: domain.DiffSummaryCounts{
			AddedEndpoints:    1,
			RemovedEndpoints:  1,
			ModifiedEndpoints: 1,
			BreakingChanges:   2,
			SchemaChanges:     2,
		},
		HasBreaking: true,
		Endpoints: []domain.EndpointDiff{
			{
				Method:          "DELETE",
				Path:            "/orders/{id}",
				OperationID:     "deleteOrder",
				ChangeType:      domain.ChangeRemoved,
				Breaking:        true,
				BreakingReasons: []string{"Endpoint DELETE /orders/{id} was removed."},
			},
			{
				Method:          "POST",
				Path:            "/orders",
				OperationID:     "createOrder",
				ChangeType:      domain.ChangeModified,
				Breaking:        true,
				BreakingReasons: []string{`Added new required request field "body(application/json).currency".`},
				SchemaChanges: []domain.SchemaChange{
					{
						Scope:      "request",
						Target:     "body(application/json).currency",
						ChangeType: domain.ChangeAdded,
						After:      "string (required)",
						Breaking:   true,
						Reason:     `Added new required request field "body(application/json).currency".`,
					},
				},
			},
			{
				Method:      "GET",
				Path:        "/orders/export",
				OperationID: "exportOrders",
				ChangeType:  domain.ChangeAdded,
				Breaking:    false,
			},
		},
	}
}

func TestGenerateMarkdownIncludesSummaryAndBreakingDetails(t *testing.T) {
	md, err := report.GenerateMarkdown(sampleDiffReport())
	if err != nil {
		t.Fatalf("GenerateMarkdown failed: %v", err)
	}

	checks := []string{
		"# OpenAPI Comparison Report",
		"1.0.0",
		"2.0.0",
		"Breaking Changes",
		"DELETE /orders/{id}",
		"POST /orders",
		"GET /orders/export",
		"body(application/json).currency",
	}
	for _, substr := range checks {
		if !strings.Contains(md, substr) {
			t.Errorf("expected Markdown report to contain %q, output:\n%s", substr, md)
		}
	}
}

func TestGenerateHTMLIsSelfContainedAndEscapesUntrustedStrings(t *testing.T) {
	htmlOut, err := report.GenerateHTML(sampleDiffReport())
	if err != nil {
		t.Fatalf("GenerateHTML failed: %v", err)
	}

	if !strings.Contains(strings.ToLower(htmlOut), "<!doctype html>") {
		t.Fatal("expected standalone HTML doctype")
	}
	if strings.Contains(htmlOut, "<script>alert(1)</script>") {
		t.Fatal("XSS vulnerability: unescaped <script> tag found in generated HTML report")
	}
	if !strings.Contains(htmlOut, "&lt;script&gt;alert(1)&lt;/script&gt;") {
		t.Fatal("expected HTML-escaped script tag in generated HTML report")
	}
}

func TestGenerateTeamsAnnouncementHighlightsBreakingAndEndpoints(t *testing.T) {
	msg := report.GenerateTeamsAnnouncement(sampleDiffReport())

	checks := []string{
		"API Update",
		"1.0.0",
		"2.0.0",
		"BREAKING",
		"DELETE /orders/{id}",
		"POST /orders",
		"GET /orders/export",
	}
	for _, substr := range checks {
		if !strings.Contains(msg, substr) {
			t.Errorf("expected Teams announcement to contain %q, got:\n%s", substr, msg)
		}
	}
}
