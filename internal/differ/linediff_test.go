package differ_test

import (
	"fmt"
	"strings"
	"testing"

	"oas-guardian/internal/differ"
	"oas-guardian/internal/domain"
)

func TestComputeLineDiffIdenticalInputs(t *testing.T) {
	src := "openapi: 3.0.3\ninfo:\n  title: Demo\n  version: 1.0.0"
	rows := differ.ComputeLineDiff(src, src)

	if len(rows) != 4 {
		t.Fatalf("expected 4 rows, got %d", len(rows))
	}
	for i, r := range rows {
		if r.Status != domain.LineEqual {
			t.Fatalf("row %d expected status %q, got %q", i, domain.LineEqual, r.Status)
		}
		if r.LeftLine != i+1 || r.RightLine != i+1 {
			t.Fatalf("row %d unexpected line numbers: left=%d right=%d", i, r.LeftLine, r.RightLine)
		}
	}
}

func TestComputeLineDiffDetectsModifiedAddedAndRemovedLines(t *testing.T) {
	base := strings.Join([]string{
		"openapi: 3.0.3",
		"info:",
		"  title: Demo API",
		"  version: 1.0.0",
		"  description: Old line to remove",
		"paths:",
		"  /legacy:",
		"    get: {}",
	}, "\n")

	target := strings.Join([]string{
		"openapi: 3.1.0",
		"info:",
		"  title: Demo API",
		"  version: 2.0.0",
		"paths:",
		"  /legacy:",
		"    get: {}",
		"  /health:",
		"    get: {}",
	}, "\n")

	rows := differ.ComputeLineDiff(base, target)
	if len(rows) == 0 {
		t.Fatal("expected non-empty diff rows")
	}

	// Row 0: openapi: 3.0.3 -> openapi: 3.1.0 should pair as modified
	if rows[0].Status != domain.LineModified || rows[0].LeftLine != 1 || rows[0].RightLine != 1 {
		t.Fatalf("expected row 0 to be paired modified (1,1), got %+v", rows[0])
	}

	hasRemoved := false
	hasAdded := false
	hasEqual := false
	for _, r := range rows {
		switch r.Status {
		case domain.LineRemoved:
			hasRemoved = true
			if r.RightLine != 0 || r.LeftLine == 0 {
				t.Fatalf("removed row must have LeftLine>0 and RightLine==0, got %+v", r)
			}
		case domain.LineAdded:
			hasAdded = true
			if r.LeftLine != 0 || r.RightLine == 0 {
				t.Fatalf("added row must have LeftLine==0 and RightLine>0, got %+v", r)
			}
		case domain.LineEqual:
			hasEqual = true
		}
	}

	if !hasRemoved || !hasAdded || !hasEqual {
		t.Fatalf("expected equal, added, and removed rows; got equal=%v added=%v removed=%v rows=%+v",
			hasEqual, hasAdded, hasRemoved, rows)
	}
}

func TestComputeLineDiffHandlesLargeFilesEfficiently(t *testing.T) {
	var b1, b2 strings.Builder
	for i := 1; i <= 2200; i++ {
		fmt.Fprintf(&b1, "line_%d: value_%d\n", i, i)
		if i == 1100 {
			fmt.Fprintf(&b2, "line_%d: updated_value_%d\n", i, i)
		} else {
			fmt.Fprintf(&b2, "line_%d: value_%d\n", i, i)
		}
	}

	rows := differ.ComputeLineDiff(b1.String(), b2.String())
	if len(rows) < 2200 {
		t.Fatalf("expected >= 2200 aligned rows, got %d", len(rows))
	}

	modCount := 0
	for _, r := range rows {
		if r.Status == domain.LineModified {
			modCount++
		}
	}
	if modCount != 1 {
		t.Fatalf("expected exactly 1 modified row in 2200-line file, got %d", modCount)
	}
}
