package parser_test

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"oas-guardian/internal/domain"
	"oas-guardian/internal/parser"
)

func TestConvertYAMLToJSONAndBackPreservesCanonicalHash(t *testing.T) {
	yamlBytes, err := os.ReadFile(filepath.Join("..", "..", "testdata", "petstore_v1.yaml"))
	if err != nil {
		t.Fatalf("read petstore_v1.yaml: %v", err)
	}
	origParsed := parser.Parse("petstore_v1.yaml", string(yamlBytes))
	if !origParsed.SyntaxValid {
		t.Fatalf("expected valid source YAML")
	}

	jsonName, jsonContent, err := parser.ConvertFormat("petstore_v1.yaml", string(yamlBytes), domain.FormatJSON)
	if err != nil {
		t.Fatalf("ConvertFormat(YAML->JSON) failed: %v", err)
	}
	if jsonName != "petstore_v1.json" {
		t.Fatalf("expected converted name 'petstore_v1.json', got %q", jsonName)
	}
	if !strings.HasPrefix(strings.TrimSpace(jsonContent), "{") {
		t.Fatalf("expected JSON output starting with '{', got: %q", jsonContent[:min(30, len(jsonContent))])
	}

	jsonParsed := parser.Parse(jsonName, jsonContent)
	if !jsonParsed.SyntaxValid || jsonParsed.CanonicalHash != origParsed.CanonicalHash {
		t.Fatalf("hash mismatch after YAML->JSON: orig=%s json=%s", origParsed.CanonicalHash, jsonParsed.CanonicalHash)
	}

	yamlName, yamlOut, err := parser.ConvertFormat(jsonName, jsonContent, domain.FormatYAML)
	if err != nil {
		t.Fatalf("ConvertFormat(JSON->YAML) failed: %v", err)
	}
	if yamlName != "petstore_v1.yaml" {
		t.Fatalf("expected converted name 'petstore_v1.yaml', got %q", yamlName)
	}

	roundTripParsed := parser.Parse(yamlName, yamlOut)
	if !roundTripParsed.SyntaxValid || roundTripParsed.CanonicalHash != origParsed.CanonicalHash {
		t.Fatalf("hash mismatch after YAML->JSON->YAML round-trip")
	}
}

func TestConvertRejectsInvalidSyntax(t *testing.T) {
	brokenBytes, err := os.ReadFile(filepath.Join("..", "..", "testdata", "invalid_syntax.yaml"))
	if err != nil {
		t.Fatalf("read invalid_syntax.yaml: %v", err)
	}

	_, _, err = parser.ConvertFormat("invalid_syntax.yaml", string(brokenBytes), domain.FormatJSON)
	if err == nil {
		t.Fatal("expected error when converting invalid YAML syntax to JSON")
	}
}

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}
