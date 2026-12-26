package parser

import (
	"bytes"
	"encoding/json"
	"fmt"
	"path/filepath"
	"strings"

	"gopkg.in/yaml.v3"

	"oas-guardian/internal/domain"
)

// ConvertFormat converts a syntactically valid OpenAPI YAML or JSON document into targetFormat
// with clean 2-space indentation and swaps the filename extension (.yaml/.yml <-> .json).
func ConvertFormat(fileName, rawContent string, targetFormat domain.SpecFormat) (string, string, error) {
	if targetFormat != domain.FormatYAML && targetFormat != domain.FormatJSON {
		return "", "", fmt.Errorf("unsupported target format %q (expected 'yaml' or 'json')", targetFormat)
	}

	parsed := Parse(fileName, rawContent)
	if !parsed.SyntaxValid {
		msg := "syntax error"
		if len(parsed.Issues) > 0 {
			msg = parsed.Issues[0].Message
		}
		return "", "", fmt.Errorf("cannot convert invalid %s: %s", strings.ToUpper(string(parsed.Format)), msg)
	}

	newName := swapSpecExtension(fileName, targetFormat)

	var buf bytes.Buffer
	if targetFormat == domain.FormatJSON {
		enc := json.NewEncoder(&buf)
		enc.SetEscapeHTML(false)
		enc.SetIndent("", "  ")
		if err := enc.Encode(parsed.Root); err != nil {
			return "", "", fmt.Errorf("encode JSON: %w", err)
		}
		return newName, buf.String(), nil
	}

	enc := yaml.NewEncoder(&buf)
	enc.SetIndent(2)
	if err := enc.Encode(parsed.Root); err != nil {
		return "", "", fmt.Errorf("encode YAML: %w", err)
	}
	if err := enc.Close(); err != nil {
		return "", "", fmt.Errorf("finalize YAML: %w", err)
	}
	return newName, buf.String(), nil
}

func swapSpecExtension(fileName string, targetFormat domain.SpecFormat) string {
	trimmed := strings.TrimSpace(fileName)
	ext := "." + string(targetFormat)
	if trimmed == "" {
		return "openapi" + ext
	}
	currentExt := strings.ToLower(filepath.Ext(trimmed))
	if currentExt == ".yaml" || currentExt == ".yml" || currentExt == ".json" {
		return strings.TrimSuffix(trimmed, filepath.Ext(trimmed)) + ext
	}
	return trimmed + ext
}
