package domain

import (
	"path/filepath"
	"strings"
)

// SpecFormat represents the serialization format of an OpenAPI file.
type SpecFormat string

const (
	FormatYAML SpecFormat = "yaml"
	FormatJSON SpecFormat = "json"
)

// DetectFormat determines whether a specification is JSON or YAML from its filename or leading bytes.
func DetectFormat(fileName, content string) SpecFormat {
	ext := strings.ToLower(filepath.Ext(strings.TrimSpace(fileName)))
	switch ext {
	case ".json":
		return FormatJSON
	case ".yaml", ".yml":
		return FormatYAML
	}

	trimmed := strings.TrimSpace(content)
	if strings.HasPrefix(trimmed, "{") || strings.HasPrefix(trimmed, "[") {
		return FormatJSON
	}
	return FormatYAML
}

// Severity classifies the importance of a diagnostic issue.
type Severity string

const (
	SeverityError   Severity = "error"
	SeverityWarning Severity = "warning"
	SeverityInfo    Severity = "info"
)

// IssueCategory groups issues into UI tabs.
type IssueCategory string

const (
	CategorySyntax  IssueCategory = "syntax"
	CategoryOpenAPI IssueCategory = "openapi"
	CategoryCodegen IssueCategory = "codegen"
)

// Issue describes a syntax error, OpenAPI specification violation, or frontend codegen diagnostic.
type Issue struct {
	Severity   Severity      `json:"severity"`
	Category   IssueCategory `json:"category"`
	Code       string        `json:"code"`
	Message    string        `json:"message"`
	Location   string        `json:"location,omitempty"`
	Line       int           `json:"line,omitempty"`
	Column     int           `json:"column,omitempty"`
	Suggestion string        `json:"suggestion,omitempty"`
}

// SpecSummary contains lightweight metadata for an imported OpenAPI specification.
type SpecSummary struct {
	ID             string     `json:"id"`
	Title          string     `json:"title"`
	Version        string     `json:"version"`
	OpenAPIVersion string     `json:"openApiVersion"`
	Format         SpecFormat `json:"format"`
	FileName       string     `json:"fileName"`
	FilePath       string     `json:"filePath,omitempty"`
	CanonicalHash  string     `json:"canonicalHash"`
	EndpointCount  int        `json:"endpointCount"`
	Valid          bool       `json:"valid"`
	ErrorCount     int        `json:"errorCount"`
	WarningCount   int        `json:"warningCount"`
	InfoCount      int        `json:"infoCount"`
	CreatedAt      string     `json:"createdAt"`
}

// SpecSnapshot represents a persisted specification record in SQLite, including raw content.
type SpecSnapshot struct {
	Summary    SpecSummary `json:"summary"`
	RawContent string      `json:"rawContent"`
	Issues     []Issue     `json:"issues"`
}

// ValidationResult is returned after importing or validating a specification.
type ValidationResult struct {
	SnapshotID   string      `json:"snapshotId,omitempty"`
	Summary      SpecSummary `json:"summary"`
	Valid        bool        `json:"valid"`
	SyntaxValid  bool        `json:"syntaxValid"`
	OpenAPIValid bool        `json:"openApiValid"`
	Issues       []Issue     `json:"issues"`
}

// ChangeType classifies an endpoint or schema modification.
type ChangeType string

const (
	ChangeAdded    ChangeType = "added"
	ChangeRemoved  ChangeType = "removed"
	ChangeModified ChangeType = "modified"
)

// SchemaChange describes a parameter, request body, or response schema diff.
type SchemaChange struct {
	Scope      string     `json:"scope"`
	Target     string     `json:"target"`
	ChangeType ChangeType `json:"changeType"`
	Before     string     `json:"before,omitempty"`
	After      string     `json:"after,omitempty"`
	Breaking   bool       `json:"breaking"`
	Reason     string     `json:"reason,omitempty"`
}

// EndpointDiff describes semantic changes on a single (method, path) operation.
type EndpointDiff struct {
	Method          string         `json:"method"`
	Path            string         `json:"path"`
	OperationID     string         `json:"operationId,omitempty"`
	Summary         string         `json:"summary,omitempty"`
	ChangeType      ChangeType     `json:"changeType"`
	Breaking        bool           `json:"breaking"`
	BreakingReasons []string       `json:"breakingReasons,omitempty"`
	Notes           []string       `json:"notes,omitempty"`
	SchemaChanges   []SchemaChange `json:"schemaChanges,omitempty"`
}

// EquivalenceResult indicates whether two files represent the exact same OpenAPI specification.
type EquivalenceResult struct {
	Equal          bool       `json:"equal"`
	ExactHashMatch bool       `json:"exactHashMatch"`
	BaseFormat     SpecFormat `json:"baseFormat"`
	TargetFormat   SpecFormat `json:"targetFormat"`
	BaseHash       string     `json:"baseHash"`
	TargetHash     string     `json:"targetHash"`
	Summary        string     `json:"summary"`
}

// DiffSummaryCounts provides top-level counters for a DiffReport.
type DiffSummaryCounts struct {
	AddedEndpoints    int `json:"addedEndpoints"`
	RemovedEndpoints  int `json:"removedEndpoints"`
	ModifiedEndpoints int `json:"modifiedEndpoints"`
	BreakingChanges   int `json:"breakingChanges"`
	SchemaChanges     int `json:"schemaChanges"`
}

// DiffReport contains the full semantic comparison between Base (old) and Target (new) specifications.
type DiffReport struct {
	ID          string            `json:"id"`
	GeneratedAt string            `json:"generatedAt"`
	Base        SpecSummary       `json:"base"`
	Target      SpecSummary       `json:"target"`
	Equivalence EquivalenceResult `json:"equivalence"`
	Counts      DiffSummaryCounts `json:"counts"`
	HasBreaking bool              `json:"hasBreaking"`
	Endpoints   []EndpointDiff    `json:"endpoints"`
}

// SpecSourceInput identifies a specification from history, disk path, or inline/dropped content.
type SpecSourceInput struct {
	SnapshotID string `json:"snapshotId,omitempty"`
	FilePath   string `json:"filePath,omitempty"`
	FileName   string `json:"fileName,omitempty"`
	RawContent string `json:"rawContent,omitempty"`
}

// CompareRequest pairs a base and target specification for comparison or report generation.
type CompareRequest struct {
	Base   SpecSourceInput `json:"base"`
	Target SpecSourceInput `json:"target"`
}

// SpecContent holds resolved raw text and metadata for viewing or editing in the source editor.
type SpecContent struct {
	SnapshotID string     `json:"snapshotId,omitempty"`
	FileName   string     `json:"fileName"`
	FilePath   string     `json:"filePath,omitempty"`
	Format     SpecFormat `json:"format"`
	RawContent string     `json:"rawContent"`
}

// LineDiffStatus classifies a single row in a side-by-side raw text diff.
type LineDiffStatus string

const (
	LineEqual    LineDiffStatus = "equal"
	LineAdded    LineDiffStatus = "added"
	LineRemoved  LineDiffStatus = "removed"
	LineModified LineDiffStatus = "modified"
)

// LineDiffRow aligns one horizontal row of a side-by-side raw source comparison.
type LineDiffRow struct {
	LeftLine  int            `json:"leftLine,omitempty"`
	RightLine int            `json:"rightLine,omitempty"`
	LeftText  string         `json:"leftText"`
	RightText string         `json:"rightText"`
	Status    LineDiffStatus `json:"status"`
}

// StorageStats reports local SQLite storage usage for the Settings view.
type StorageStats struct {
	SnapshotCount int    `json:"snapshotCount"`
	DatabasePath  string `json:"databasePath"`
	SizeBytes     int64  `json:"sizeBytes"`
}

// CodegenRuleSettings controls individual frontend code-generation diagnostic checks.
type CodegenRuleSettings struct {
	RequireOperationID    bool `json:"requireOperationId"`
	NoInlineSchemas       bool `json:"noInlineSchemas"`
	RequireResponseSchema bool `json:"requireResponseSchema"`
	NoUntypedObjects      bool `json:"noUntypedObjects"`
	NoDuplicateParameters bool `json:"noDuplicateParameters"`
}

// Settings holds persisted user preferences.
type Settings struct {
	Theme           string              `json:"theme"`
	AutoSaveHistory bool                `json:"autoSaveHistory"`
	CodegenRules    CodegenRuleSettings `json:"codegenRules"`
	DatabasePath    string              `json:"databasePath,omitempty"`
}

// DefaultSettings returns conservative, developer-friendly defaults.
func DefaultSettings() Settings {
	return Settings{
		Theme:           "dark",
		AutoSaveHistory: true,
		CodegenRules: CodegenRuleSettings{
			RequireOperationID:    true,
			NoInlineSchemas:       true,
			RequireResponseSchema: true,
			NoUntypedObjects:      true,
			NoDuplicateParameters: true,
		},
	}
}
