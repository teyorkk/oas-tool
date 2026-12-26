package parser

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"regexp"
	"strconv"
	"strings"

	"gopkg.in/yaml.v3"

	"oas-guardian/internal/domain"
)

var yamlLineRegex = regexp.MustCompile(`line\s+(\d+)`)

var httpMethods = map[string]bool{
	"get":     true,
	"put":     true,
	"post":    true,
	"delete":  true,
	"options": true,
	"head":    true,
	"patch":   true,
	"trace":   true,
}

// ParsedSpec holds the syntax validation result, normalized JSON representation, and extracted metadata.
type ParsedSpec struct {
	FileName       string
	Format         domain.SpecFormat
	SyntaxValid    bool
	CanonicalJSON  []byte
	CanonicalHash  string
	Root           map[string]any
	Title          string
	Version        string
	OpenAPIVersion string
	SwaggerVersion string
	EndpointCount  int
	Issues         []domain.Issue
}

// Parse validates YAML or JSON syntax, normalizes the document to canonical JSON, and computes its SHA-256 hash.
func Parse(fileName, rawContent string) *ParsedSpec {
	format := domain.DetectFormat(fileName, rawContent)
	res := &ParsedSpec{
		FileName: fileName,
		Format:   format,
		Issues:   make([]domain.Issue, 0),
	}

	if strings.TrimSpace(rawContent) == "" {
		res.Issues = append(res.Issues, domain.Issue{
			Severity:   domain.SeverityError,
			Category:   domain.CategorySyntax,
			Code:       "SYNTAX_EMPTY",
			Message:    "Specification file is empty.",
			Location:   "line 1",
			Line:       1,
			Column:     1,
			Suggestion: "Provide a valid OpenAPI 3.0 or 3.1 YAML/JSON object.",
		})
		return res
	}

	var decoded any
	var err error
	if format == domain.FormatJSON {
		decoded, err = parseJSONStrict(rawContent)
		if err != nil {
			line, col := extractJSONErrorPosition(rawContent, err)
			loc := fmt.Sprintf("line %d, col %d", line, col)
			res.Issues = append(res.Issues, domain.Issue{
				Severity:   domain.SeverityError,
				Category:   domain.CategorySyntax,
				Code:       "SYNTAX_JSON",
				Message:    fmt.Sprintf("Invalid JSON syntax: %v", err),
				Location:   loc,
				Line:       line,
				Column:     col,
				Suggestion: "Check for trailing commas, unquoted keys, or mismatched braces.",
			})
			return res
		}
	} else {
		decoded, err = parseYAMLStrict(rawContent)
		if err != nil {
			line := extractYAMLLine(err.Error())
			loc := "document root"
			if line > 0 {
				loc = fmt.Sprintf("line %d", line)
			}
			res.Issues = append(res.Issues, domain.Issue{
				Severity:   domain.SeverityError,
				Category:   domain.CategorySyntax,
				Code:       "SYNTAX_YAML",
				Message:    fmt.Sprintf("Invalid YAML syntax: %v", err),
				Location:   loc,
				Line:       line,
				Suggestion: "Verify YAML indentation (spaces, not tabs), colons, and matching brackets.",
			})
			return res
		}
	}

	normalized, err := normalizeValue(decoded)
	if err != nil {
		res.Issues = append(res.Issues, domain.Issue{
			Severity: domain.SeverityError,
			Category: domain.CategorySyntax,
			Code:     "SYNTAX_NORMALIZE",
			Message:  err.Error(),
			Line:     1,
		})
		return res
	}

	rootMap, ok := normalized.(map[string]any)
	if !ok {
		res.Issues = append(res.Issues, domain.Issue{
			Severity:   domain.SeverityError,
			Category:   domain.CategorySyntax,
			Code:       "SYNTAX_ROOT_TYPE",
			Message:    "Top-level OpenAPI document must be a key-value object/mapping.",
			Location:   "line 1",
			Line:       1,
			Suggestion: "Ensure the document starts with an OpenAPI root object containing 'openapi', 'info', and 'paths'.",
		})
		return res
	}

	// encoding/json sorts all map keys lexicographically at every nesting depth,
	// producing deterministic canonical JSON bytes.
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(rootMap); err != nil {
		res.Issues = append(res.Issues, domain.Issue{
			Severity: domain.SeverityError,
			Category: domain.CategorySyntax,
			Code:     "SYNTAX_CANONICALIZE",
			Message:  fmt.Sprintf("Failed to canonicalize specification: %v", err),
		})
		return res
	}

	canonical := bytes.TrimSpace(buf.Bytes())
	sum := sha256.Sum256(canonical)

	res.SyntaxValid = true
	res.Root = rootMap
	res.CanonicalJSON = canonical
	res.CanonicalHash = hex.EncodeToString(sum[:])
	res.extractMetadata()
	return res
}

func parseJSONStrict(raw string) (any, error) {
	dec := json.NewDecoder(strings.NewReader(raw))
	var v any
	if err := dec.Decode(&v); err != nil {
		return nil, err
	}
	var trailing any
	if err := dec.Decode(&trailing); !errors.Is(err, io.EOF) {
		if err == nil {
			return nil, fmt.Errorf("unexpected trailing JSON content at byte offset %d", dec.InputOffset())
		}
		return nil, err
	}
	return v, nil
}

func parseYAMLStrict(raw string) (any, error) {
	dec := yaml.NewDecoder(strings.NewReader(raw))
	var v any
	if err := dec.Decode(&v); err != nil {
		if errors.Is(err, io.EOF) {
			return nil, fmt.Errorf("empty YAML document")
		}
		return nil, err
	}
	return v, nil
}

func normalizeValue(v any) (any, error) {
	switch val := v.(type) {
	case map[string]any:
		out := make(map[string]any, len(val))
		for k, child := range val {
			normChild, err := normalizeValue(child)
			if err != nil {
				return nil, err
			}
			out[k] = normChild
		}
		return out, nil
	case map[any]any:
		out := make(map[string]any, len(val))
		for k, child := range val {
			normChild, err := normalizeValue(child)
			if err != nil {
				return nil, err
			}
			out[fmt.Sprint(k)] = normChild
		}
		return out, nil
	case []any:
		out := make([]any, len(val))
		for i, item := range val {
			normItem, err := normalizeValue(item)
			if err != nil {
				return nil, err
			}
			out[i] = normItem
		}
		return out, nil
	default:
		return val, nil
	}
}

func (p *ParsedSpec) extractMetadata() {
	if oas, ok := p.Root["openapi"].(string); ok {
		p.OpenAPIVersion = strings.TrimSpace(oas)
	}
	if sw, ok := p.Root["swagger"].(string); ok {
		p.SwaggerVersion = strings.TrimSpace(sw)
	}
	if info, ok := p.Root["info"].(map[string]any); ok {
		if t, ok := info["title"].(string); ok {
			p.Title = strings.TrimSpace(t)
		}
		if v, ok := info["version"].(string); ok {
			p.Version = strings.TrimSpace(v)
		} else if info["version"] != nil {
			p.Version = fmt.Sprint(info["version"])
		}
	}
	if p.Title == "" {
		p.Title = p.FileName
	}
	if paths, ok := p.Root["paths"].(map[string]any); ok {
		count := 0
		for _, pathItemRaw := range paths {
			pathItem, ok := pathItemRaw.(map[string]any)
			if !ok {
				continue
			}
			for method := range pathItem {
				if httpMethods[strings.ToLower(method)] {
					count++
				}
			}
		}
		p.EndpointCount = count
	}
}

func extractJSONErrorPosition(raw string, err error) (line, col int) {
	var syntaxErr *json.SyntaxError
	var typeErr *json.UnmarshalTypeError

	var offset int64 = -1
	switch {
	case errors.As(err, &syntaxErr):
		offset = syntaxErr.Offset
	case errors.As(err, &typeErr):
		offset = typeErr.Offset
	}
	if offset <= 0 {
		return 1, 1
	}
	if int(offset) > len(raw) {
		offset = int64(len(raw))
	}

	line = 1
	col = 1
	for i := 0; i < int(offset)-1; i++ {
		if raw[i] == '\n' {
			line++
			col = 1
		} else {
			col++
		}
	}
	return line, col
}

func extractYAMLLine(msg string) int {
	matches := yamlLineRegex.FindStringSubmatch(msg)
	if len(matches) == 2 {
		if n, err := strconv.Atoi(matches[1]); err == nil {
			return n
		}
	}
	return 0
}
