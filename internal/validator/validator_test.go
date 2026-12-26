package validator_test

import (
	"os"
	"path/filepath"
	"testing"

	"oas-guardian/internal/domain"
	"oas-guardian/internal/validator"
)

func TestValidateValidOpenAPI30And31Specs(t *testing.T) {
	v30Bytes, err := os.ReadFile(filepath.Join("..", "..", "testdata", "petstore_v1.yaml"))
	if err != nil {
		t.Fatalf("read petstore_v1.yaml: %v", err)
	}

	res30 := validator.Validate("petstore_v1.yaml", string(v30Bytes), domain.DefaultSettings().CodegenRules)
	if !res30.Valid || !res30.SyntaxValid || !res30.OpenAPIValid {
		t.Fatalf("expected petstore_v1.yaml to be completely valid, got issues: %+v", res30.Issues)
	}
	if res30.Summary.WarningCount != 0 || res30.Summary.ErrorCount != 0 {
		t.Fatalf("expected 0 errors and 0 warnings on clean spec, got %+v", res30.Issues)
	}

	v31YAML := `openapi: 3.1.0
info:
  title: Users 3.1 API
  version: 2.0.0
paths:
  /users:
    get:
      operationId: listUsers
      responses:
        '200':
          description: OK
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/User'
components:
  schemas:
    User:
      type: object
      required: [id]
      properties:
        id:
          type: string
        nickname:
          type: ["string", "null"]
`
	res31 := validator.Validate("users_v31.yaml", v31YAML, domain.DefaultSettings().CodegenRules)
	if !res31.Valid || !res31.OpenAPIValid {
		t.Fatalf("expected OpenAPI 3.1 spec with type array to validate cleanly, got: %+v", res31.Issues)
	}
}

func TestValidateRejectsSwagger20AndBrokenOpenAPI(t *testing.T) {
	swagger2 := `swagger: "2.0"
info:
  title: Legacy API
  version: "1.0"
paths: {}
`
	swRes := validator.Validate("legacy.yaml", swagger2, domain.DefaultSettings().CodegenRules)
	if swRes.Valid || swRes.OpenAPIValid {
		t.Fatalf("expected Swagger 2.0 to be rejected in MVP, got valid result")
	}
	foundUnsupported := false
	for _, iss := range swRes.Issues {
		if iss.Code == "OAS_UNSUPPORTED_VERSION" {
			foundUnsupported = true
		}
	}
	if !foundUnsupported {
		t.Fatalf("expected OAS_UNSUPPORTED_VERSION issue, got %+v", swRes.Issues)
	}

	brokenOAS := `openapi: 3.0.3
info:
  title: Broken Ref API
  version: 1.0.0
paths:
  /things/{missingParam}:
    get:
      operationId: getThing
      responses:
        '200':
          description: OK
`
	brokenRes := validator.Validate("broken_oas.yaml", brokenOAS, domain.DefaultSettings().CodegenRules)
	if brokenRes.Valid || brokenRes.OpenAPIValid {
		t.Fatalf("expected undeclared path parameter {missingParam} to fail OpenAPI validation")
	}
}

func TestCodegenDiagnosticsDetectsAllFiveRulesAndRespectsToggles(t *testing.T) {
	raw, err := os.ReadFile(filepath.Join("..", "..", "testdata", "codegen_issues.yaml"))
	if err != nil {
		t.Fatalf("read codegen_issues.yaml: %v", err)
	}

	res := validator.Validate("codegen_issues.yaml", string(raw), domain.DefaultSettings().CodegenRules)
	if !res.SyntaxValid || !res.OpenAPIValid {
		t.Fatalf("expected codegen_issues.yaml to be valid OpenAPI, got errors: %+v", res.Issues)
	}

	codes := map[string]bool{}
	for _, iss := range res.Issues {
		codes[iss.Code] = true
	}

	expectedCodes := []string{
		"CODEGEN_MISSING_OPERATION_ID",
		"CODEGEN_DUPLICATE_OPERATION_ID",
		"CODEGEN_INLINE_SCHEMA",
		"CODEGEN_MISSING_2XX_SCHEMA",
		"CODEGEN_UNTYPED_OBJECT",
		"CODEGEN_DUPLICATE_PARAMETER",
	}
	for _, code := range expectedCodes {
		if !codes[code] {
			t.Errorf("expected diagnostic code %q to be reported, got issues: %+v", code, res.Issues)
		}
	}

	// Disable all codegen rules and confirm 0 codegen diagnostics are emitted.
	disabled := domain.CodegenRuleSettings{}
	quietRes := validator.Validate("codegen_issues.yaml", string(raw), disabled)
	if len(quietRes.Issues) != 0 {
		t.Fatalf("expected 0 issues when all codegen rules disabled, got: %+v", quietRes.Issues)
	}
}
