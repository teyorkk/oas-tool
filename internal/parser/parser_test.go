package parser_test

import (
	"os"
	"path/filepath"
	"testing"

	"oas-guardian/internal/domain"
	"oas-guardian/internal/parser"
)

func TestParseValidYAMLAndCanonicalHashEquivalenceWithJSON(t *testing.T) {
	yamlBytes, err := os.ReadFile(filepath.Join("..", "..", "testdata", "petstore_v1.yaml"))
	if err != nil {
		t.Fatalf("read petstore_v1.yaml: %v", err)
	}

	parsedYAML := parser.Parse("petstore_v1.yaml", string(yamlBytes))
	if !parsedYAML.SyntaxValid {
		t.Fatalf("expected valid YAML syntax, got issues: %+v", parsedYAML.Issues)
	}
	if parsedYAML.Format != domain.FormatYAML {
		t.Fatalf("expected FormatYAML, got %q", parsedYAML.Format)
	}
	if parsedYAML.Title != "Petstore Service API" || parsedYAML.Version != "1.0.0" || parsedYAML.OpenAPIVersion != "3.0.3" {
		t.Fatalf("unexpected extracted metadata: title=%q version=%q oas=%q",
			parsedYAML.Title, parsedYAML.Version, parsedYAML.OpenAPIVersion)
	}
	if parsedYAML.CanonicalHash == "" {
		t.Fatal("expected non-empty CanonicalHash")
	}

	// Parse the generated canonical JSON back as a .json input and confirm hashes match identically.
	parsedJSON := parser.Parse("petstore_v1.json", string(parsedYAML.CanonicalJSON))
	if !parsedJSON.SyntaxValid {
		t.Fatalf("expected canonical JSON to parse cleanly, got issues: %+v", parsedJSON.Issues)
	}
	if parsedJSON.Format != domain.FormatJSON {
		t.Fatalf("expected FormatJSON, got %q", parsedJSON.Format)
	}
	if parsedJSON.CanonicalHash != parsedYAML.CanonicalHash {
		t.Fatalf("canonical hash mismatch between YAML (%s) and JSON (%s)",
			parsedYAML.CanonicalHash, parsedJSON.CanonicalHash)
	}
}

func TestParseInvalidYAMLSyntaxReportsLineNumber(t *testing.T) {
	brokenBytes, err := os.ReadFile(filepath.Join("..", "..", "testdata", "invalid_syntax.yaml"))
	if err != nil {
		t.Fatalf("read invalid_syntax.yaml: %v", err)
	}

	res := parser.Parse("invalid_syntax.yaml", string(brokenBytes))
	if res.SyntaxValid {
		t.Fatal("expected SyntaxValid=false for broken YAML")
	}
	if len(res.Issues) == 0 {
		t.Fatal("expected syntax issue to be reported")
	}
	issue := res.Issues[0]
	if issue.Category != domain.CategorySyntax || issue.Severity != domain.SeverityError {
		t.Fatalf("unexpected issue classification: %+v", issue)
	}
	if issue.Line <= 0 {
		t.Fatalf("expected line > 0 on YAML syntax error, got %+v", issue)
	}
}

func TestParseInvalidJSONSyntaxReportsLineAndColumn(t *testing.T) {
	brokenJSON := "{\n  \"openapi\": \"3.1.0\",\n  \"info\": {\n    \"title\": \"Demo\",\n  }\n}"
	res := parser.Parse("broken.json", brokenJSON)

	if res.SyntaxValid {
		t.Fatal("expected SyntaxValid=false for trailing comma JSON")
	}
	if len(res.Issues) == 0 {
		t.Fatal("expected JSON syntax issue")
	}
	if res.Issues[0].Line != 5 {
		t.Fatalf("expected JSON syntax error at line 5, got line %d (%+v)", res.Issues[0].Line, res.Issues[0])
	}
}

func TestParseRejectsEmptyAndScalarDocuments(t *testing.T) {
	emptyRes := parser.Parse("empty.yaml", "   \n  ")
	if emptyRes.SyntaxValid || len(emptyRes.Issues) == 0 {
		t.Fatalf("expected empty file to fail syntax validation: %+v", emptyRes)
	}

	scalarRes := parser.Parse("scalar.yaml", "just-a-plain-string")
	if scalarRes.SyntaxValid || len(scalarRes.Issues) == 0 {
		t.Fatalf("expected top-level scalar YAML to fail syntax validation: %+v", scalarRes)
	}
}
