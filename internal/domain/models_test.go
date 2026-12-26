package domain_test

import (
	"testing"

	"oas-guardian/internal/domain"
)

func TestDefaultSettingsEnablesAllCodegenRules(t *testing.T) {
	s := domain.DefaultSettings()

	if s.Theme != "dark" {
		t.Fatalf("expected default theme 'dark', got %q", s.Theme)
	}
	if !s.AutoSaveHistory {
		t.Fatal("expected AutoSaveHistory to be enabled by default")
	}
	if !s.CodegenRules.RequireOperationID ||
		!s.CodegenRules.NoInlineSchemas ||
		!s.CodegenRules.RequireResponseSchema ||
		!s.CodegenRules.NoUntypedObjects ||
		!s.CodegenRules.NoDuplicateParameters {
		t.Fatalf("expected all 5 codegen rules enabled by default, got %+v", s.CodegenRules)
	}
}

func TestDetectFormatFromFilenameAndContent(t *testing.T) {
	cases := []struct {
		name     string
		fileName string
		content  string
		want     domain.SpecFormat
	}{
		{"json extension", "api.json", `{"openapi":"3.0.3"}`, domain.FormatJSON},
		{"yaml extension", "api.yaml", "openapi: 3.0.3", domain.FormatYAML},
		{"yml extension", "api.yml", "openapi: 3.1.0", domain.FormatYAML},
		{"sniff json without extension", "pasted", `  { "openapi": "3.1.0" }`, domain.FormatJSON},
		{"sniff yaml without extension", "pasted", "openapi: 3.1.0\ninfo:\n  title: Demo", domain.FormatYAML},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got := domain.DetectFormat(tc.fileName, tc.content)
			if got != tc.want {
				t.Fatalf("DetectFormat(%q) = %q, want %q", tc.fileName, got, tc.want)
			}
		})
	}
}
