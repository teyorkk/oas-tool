package differ

import (
	"fmt"

	"oas-guardian/internal/domain"
	"oas-guardian/internal/parser"
)

// CheckEquivalence determines whether two OpenAPI files (e.g., one YAML and one JSON)
// represent the exact same normalized specification.
func CheckEquivalence(baseName, baseRaw, targetName, targetRaw string) (domain.EquivalenceResult, error) {
	baseParsed := parser.Parse(baseName, baseRaw)
	if !baseParsed.SyntaxValid {
		return domain.EquivalenceResult{}, fmt.Errorf("base specification %q has syntax errors: %s", baseName, firstIssueMessage(baseParsed.Issues))
	}

	targetParsed := parser.Parse(targetName, targetRaw)
	if !targetParsed.SyntaxValid {
		return domain.EquivalenceResult{}, fmt.Errorf("target specification %q has syntax errors: %s", targetName, firstIssueMessage(targetParsed.Issues))
	}

	return buildEquivalenceFromParsed(baseParsed, targetParsed), nil
}

func buildEquivalenceFromParsed(baseParsed, targetParsed *parser.ParsedSpec) domain.EquivalenceResult {
	sameHash := baseParsed.CanonicalHash != "" && baseParsed.CanonicalHash == targetParsed.CanonicalHash

	summary := "Specifications differ in structure, metadata, or schema definitions."
	if sameHash {
		if baseParsed.Format != targetParsed.Format {
			summary = fmt.Sprintf(
				"Equivalent: %s and %s files normalize to the exact same OpenAPI specification (sha256:%s).",
				string(baseParsed.Format),
				string(targetParsed.Format),
				shortHash(baseParsed.CanonicalHash),
			)
		} else {
			summary = fmt.Sprintf(
				"Identical specification content after normalization (sha256:%s).",
				shortHash(baseParsed.CanonicalHash),
			)
		}
	}

	return domain.EquivalenceResult{
		Equal:          sameHash,
		ExactHashMatch: sameHash,
		BaseFormat:     baseParsed.Format,
		TargetFormat:   targetParsed.Format,
		BaseHash:       baseParsed.CanonicalHash,
		TargetHash:     targetParsed.CanonicalHash,
		Summary:        summary,
	}
}

func firstIssueMessage(issues []domain.Issue) string {
	if len(issues) == 0 {
		return "unknown syntax error"
	}
	return issues[0].Message
}

func shortHash(h string) string {
	if len(h) > 12 {
		return h[:12]
	}
	return h
}
