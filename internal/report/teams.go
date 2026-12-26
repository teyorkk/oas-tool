package report

import (
	"fmt"
	"strings"

	"oas-guardian/internal/domain"
)

// GenerateTeamsAnnouncement creates a concise, copy-ready Markdown message formatted for Microsoft Teams channels.
func GenerateTeamsAnnouncement(diff domain.DiffReport) string {
	var b strings.Builder

	apiName := strings.TrimSpace(diff.Target.Title)
	if apiName == "" {
		apiName = diff.Base.Title
	}

	statusHeader := "**API Update:**"
	if diff.HasBreaking {
		statusHeader = "**[BREAKING] API Update:**"
	}

	b.WriteString(fmt.Sprintf("%s %s (%s -> %s)\n\n",
		statusHeader,
		apiName,
		formatVer(diff.Base.Version),
		formatVer(diff.Target.Version),
	))

	b.WriteString(fmt.Sprintf("**Summary:** %d Breaking | +%d Added | ~%d Modified | -%d Removed\n\n",
		diff.Counts.BreakingChanges,
		diff.Counts.AddedEndpoints,
		diff.Counts.ModifiedEndpoints,
		diff.Counts.RemovedEndpoints,
	))

	if diff.HasBreaking {
		b.WriteString("**Action Required — Breaking Changes:**\n")
		for _, ep := range diff.Endpoints {
			if !ep.Breaking {
				continue
			}
			for _, reason := range ep.BreakingReasons {
				b.WriteString(fmt.Sprintf("- `%s %s`: %s\n", ep.Method, ep.Path, reason))
			}
		}
		b.WriteString("\n")
	}

	var added, modified, removed []string
	for _, ep := range diff.Endpoints {
		ref := fmt.Sprintf("`%s %s`", ep.Method, ep.Path)
		switch ep.ChangeType {
		case domain.ChangeAdded:
			added = append(added, ref)
		case domain.ChangeModified:
			modified = append(modified, ref)
		case domain.ChangeRemoved:
			removed = append(removed, ref)
		}
	}

	if len(added) > 0 {
		b.WriteString(fmt.Sprintf("**Added Endpoints:** %s\n", strings.Join(added, ", ")))
	}
	if len(modified) > 0 {
		b.WriteString(fmt.Sprintf("**Modified Endpoints:** %s\n", strings.Join(modified, ", ")))
	}
	if len(removed) > 0 {
		b.WriteString(fmt.Sprintf("**Removed Endpoints:** %s\n", strings.Join(removed, ", ")))
	}

	if !diff.HasBreaking && len(diff.Endpoints) == 0 {
		b.WriteString("_No endpoint or schema contract changes detected between these versions._\n")
	} else {
		b.WriteString("\n_Please regenerate frontend TypeScript API clients if your service consumes the affected endpoints._")
	}

	return strings.TrimSpace(b.String()) + "\n"
}
