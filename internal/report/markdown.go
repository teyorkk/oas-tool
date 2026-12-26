package report

import (
	"fmt"
	"strings"

	"oas-guardian/internal/domain"
)

// GenerateMarkdown renders a readable Markdown comparison report from a DiffReport.
func GenerateMarkdown(diff domain.DiffReport) (string, error) {
	var b strings.Builder
	b.WriteString("# OpenAPI Comparison Report\n\n")
	b.WriteString(fmt.Sprintf("- **Base Specification:** %s (%s) — `%s`\n",
		diff.Base.Title, formatVer(diff.Base.Version), diff.Base.FileName))
	b.WriteString(fmt.Sprintf("- **Target Specification:** %s (%s) — `%s`\n",
		diff.Target.Title, formatVer(diff.Target.Version), diff.Target.FileName))
	b.WriteString(fmt.Sprintf("- **Generated At:** %s\n", diff.GeneratedAt))
	if diff.Equivalence.Summary != "" {
		b.WriteString(fmt.Sprintf("- **Equivalence:** %s\n", diff.Equivalence.Summary))
	}
	b.WriteString("\n## Summary\n\n")
	b.WriteString("| Metric | Count |\n|---|---|\n")
	b.WriteString(fmt.Sprintf("| Breaking Changes | **%d** |\n", diff.Counts.BreakingChanges))
	b.WriteString(fmt.Sprintf("| Added Endpoints | %d |\n", diff.Counts.AddedEndpoints))
	b.WriteString(fmt.Sprintf("| Modified Endpoints | %d |\n", diff.Counts.ModifiedEndpoints))
	b.WriteString(fmt.Sprintf("| Removed Endpoints | %d |\n", diff.Counts.RemovedEndpoints))
	b.WriteString(fmt.Sprintf("| Schema Changes | %d |\n", diff.Counts.SchemaChanges))

	if diff.HasBreaking {
		b.WriteString("\n## Breaking Changes\n\n")
		for _, ep := range diff.Endpoints {
			if !ep.Breaking {
				continue
			}
			for _, reason := range ep.BreakingReasons {
				b.WriteString(fmt.Sprintf("- **`%s %s`** — %s\n", ep.Method, ep.Path, reason))
			}
		}
	}

	b.WriteString("\n## Endpoint Details\n")
	if len(diff.Endpoints) == 0 {
		b.WriteString("\n_No endpoint or schema differences detected._\n")
		return b.String(), nil
	}

	for _, ep := range diff.Endpoints {
		tag := strings.ToUpper(string(ep.ChangeType))
		if ep.Breaking {
			tag += " / BREAKING"
		}
		opSuffix := ""
		if ep.OperationID != "" {
			opSuffix = fmt.Sprintf(" (`%s`)", ep.OperationID)
		}
		b.WriteString(fmt.Sprintf("\n### [%s] `%s %s`%s\n\n", tag, ep.Method, ep.Path, opSuffix))

		for _, reason := range ep.BreakingReasons {
			b.WriteString(fmt.Sprintf("- **Breaking:** %s\n", reason))
		}
		for _, note := range ep.Notes {
			b.WriteString(fmt.Sprintf("- %s\n", note))
		}

		if len(ep.SchemaChanges) > 0 {
			b.WriteString("\n| Scope | Target | Base (Before) | Target (After) | Breaking | Details |\n")
			b.WriteString("|---|---|---|---|---|---|\n")
			for _, sc := range ep.SchemaChanges {
				brk := "No"
				if sc.Breaking {
					brk = "**Yes**"
				}
				b.WriteString(fmt.Sprintf("| %s | `%s` | %s | %s | %s | %s |\n",
					escapePipe(sc.Scope),
					escapePipe(sc.Target),
					escapePipe(orDash(sc.Before)),
					escapePipe(orDash(sc.After)),
					brk,
					escapePipe(sc.Reason),
				))
			}
		}
	}

	return b.String(), nil
}

func formatVer(v string) string {
	if strings.TrimSpace(v) == "" {
		return "unversioned"
	}
	return "v" + v
}

func orDash(s string) string {
	if strings.TrimSpace(s) == "" {
		return "—"
	}
	return s
}

func escapePipe(s string) string {
	return strings.ReplaceAll(s, "|", "\\|")
}
