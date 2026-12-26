package validator

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/getkin/kin-openapi/openapi3"

	"oas-guardian/internal/domain"
	"oas-guardian/internal/parser"
)

// LoadedSpec bundles the parsed document and the loaded kin-openapi model when available.
type LoadedSpec struct {
	Parsed *parser.ParsedSpec
	Doc    *openapi3.T
	Result domain.ValidationResult
}

// Validate runs syntax validation, OpenAPI 3.0/3.1 structural validation, and frontend codegen diagnostics.
func Validate(fileName, rawContent string, rules domain.CodegenRuleSettings) domain.ValidationResult {
	return ValidateAndLoad(fileName, rawContent, rules).Result
}

// ValidateAndLoad performs full validation and returns both the kin-openapi document and structured result.
func ValidateAndLoad(fileName, rawContent string, rules domain.CodegenRuleSettings) *LoadedSpec {
	parsed := parser.Parse(fileName, rawContent)
	now := time.Now().UTC().Format(time.RFC3339)

	summary := domain.SpecSummary{
		Title:          parsed.Title,
		Version:        parsed.Version,
		OpenAPIVersion: parsed.OpenAPIVersion,
		Format:         parsed.Format,
		FileName:       fileName,
		CanonicalHash:  parsed.CanonicalHash,
		EndpointCount:  parsed.EndpointCount,
		CreatedAt:      now,
	}
	if summary.Title == "" {
		summary.Title = fileName
	}

	out := &LoadedSpec{
		Parsed: parsed,
		Result: domain.ValidationResult{
			Summary:      summary,
			SyntaxValid:  parsed.SyntaxValid,
			OpenAPIValid: false,
			Valid:        false,
			Issues:       append([]domain.Issue{}, parsed.Issues...),
		},
	}

	if !parsed.SyntaxValid {
		recountIssues(&out.Result)
		return out
	}

	// Enforce MVP scope: OpenAPI 3.0.x and 3.1.x only.
	if parsed.SwaggerVersion != "" {
		out.Result.Issues = append(out.Result.Issues, domain.Issue{
			Severity:   domain.SeverityError,
			Category:   domain.CategoryOpenAPI,
			Code:       "OAS_UNSUPPORTED_VERSION",
			Message:    fmt.Sprintf("Swagger / OpenAPI %s detected. OAS Guardian supports OpenAPI 3.0.x and 3.1.x.", parsed.SwaggerVersion),
			Location:   "swagger",
			Suggestion: "Convert the specification to OpenAPI 3.0.3 or 3.1.0 before importing.",
		})
		recountIssues(&out.Result)
		return out
	}

	if parsed.OpenAPIVersion == "" {
		out.Result.Issues = append(out.Result.Issues, domain.Issue{
			Severity:   domain.SeverityError,
			Category:   domain.CategoryOpenAPI,
			Code:       "OAS_MISSING_VERSION",
			Message:    "Missing required root 'openapi' version string (expected 3.0.x or 3.1.x).",
			Location:   "openapi",
			Suggestion: "Add `openapi: 3.0.3` or `openapi: 3.1.0` at the top of the document.",
		})
		recountIssues(&out.Result)
		return out
	}

	if !strings.HasPrefix(parsed.OpenAPIVersion, "3.0.") &&
		parsed.OpenAPIVersion != "3.0" &&
		!strings.HasPrefix(parsed.OpenAPIVersion, "3.1.") &&
		parsed.OpenAPIVersion != "3.1" {
		out.Result.Issues = append(out.Result.Issues, domain.Issue{
			Severity:   domain.SeverityError,
			Category:   domain.CategoryOpenAPI,
			Code:       "OAS_UNSUPPORTED_VERSION",
			Message:    fmt.Sprintf("Unsupported OpenAPI version %q. Expected 3.0.x or 3.1.x.", parsed.OpenAPIVersion),
			Location:   "openapi",
			Suggestion: "Use an OpenAPI 3.0.x or 3.1.x version identifier.",
		})
		recountIssues(&out.Result)
		return out
	}

	loader := openapi3.NewLoader()
	loader.IsExternalRefsAllowed = false

	doc, err := loader.LoadFromData(parsed.CanonicalJSON)
	if err != nil {
		appendOpenAPIErrors(&out.Result, err)
		recountIssues(&out.Result)
		return out
	}
	out.Doc = doc

	if err := doc.Validate(context.Background()); err != nil {
		appendOpenAPIErrors(&out.Result, err)
	}

	// OpenAPIValid is true only when no syntax or OpenAPI-category errors exist.
	hasOASError := false
	for _, iss := range out.Result.Issues {
		if iss.Severity == domain.SeverityError {
			hasOASError = true
			break
		}
	}
	out.Result.OpenAPIValid = !hasOASError

	// Run generator-agnostic frontend codegen diagnostics whenever the document loaded.
	codegenIssues := runCodegenDiagnostics(doc, rules)
	out.Result.Issues = append(out.Result.Issues, codegenIssues...)

	recountIssues(&out.Result)
	return out
}

func appendOpenAPIErrors(res *domain.ValidationResult, err error) {
	if err == nil {
		return
	}
	var multi openapi3.MultiError
	if errors.As(err, &multi) {
		for _, sub := range multi {
			appendOpenAPIErrors(res, sub)
		}
		return
	}

	msg := strings.TrimSpace(err.Error())
	res.Issues = append(res.Issues, domain.Issue{
		Severity: domain.SeverityError,
		Category: domain.CategoryOpenAPI,
		Code:     "OAS_VALIDATION",
		Message:  msg,
	})
}

func recountIssues(res *domain.ValidationResult) {
	errs, warns, infos := 0, 0, 0
	for _, iss := range res.Issues {
		switch iss.Severity {
		case domain.SeverityError:
			errs++
		case domain.SeverityWarning:
			warns++
		case domain.SeverityInfo:
			infos++
		}
	}
	res.Summary.ErrorCount = errs
	res.Summary.WarningCount = warns
	res.Summary.InfoCount = infos
	res.Valid = res.SyntaxValid && res.OpenAPIValid && errs == 0
	res.Summary.Valid = res.Valid
}
