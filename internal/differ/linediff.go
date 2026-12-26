package differ

import (
	"strings"

	"oas-guardian/internal/domain"
)

const maxExactLCSMatrixCells = 1_500_000

type rawEditOp struct {
	kind      domain.LineDiffStatus
	leftLine  int
	rightLine int
	leftText  string
	rightText string
}

// ComputeLineDiff produces an aligned side-by-side line diff between baseRaw and targetRaw.
// CRLF line endings are normalized to LF so cross-platform Windows/Linux files compare cleanly.
func ComputeLineDiff(baseRaw, targetRaw string) []domain.LineDiffRow {
	leftLines := splitNormalizedLines(baseRaw)
	rightLines := splitNormalizedLines(targetRaw)

	if len(leftLines) == 0 && len(rightLines) == 0 {
		return []domain.LineDiffRow{}
	}

	ops := diffLineSlices(leftLines, 1, rightLines, 1)
	return pairSideBySideRows(ops)
}

func splitNormalizedLines(s string) []string {
	if s == "" {
		return nil
	}
	normalized := strings.ReplaceAll(s, "\r\n", "\n")
	normalized = strings.TrimSuffix(normalized, "\n")
	if normalized == "" {
		return []string{""}
	}
	return strings.Split(normalized, "\n")
}

func diffLineSlices(a []string, aStartLine int, b []string, bStartLine int) []rawEditOp {
	// 1. Trim common prefix
	prefix := 0
	for prefix < len(a) && prefix < len(b) && a[prefix] == b[prefix] {
		prefix++
	}

	// 2. Trim common suffix
	suffix := 0
	for suffix < (len(a)-prefix) && suffix < (len(b)-prefix) &&
		a[len(a)-1-suffix] == b[len(b)-1-suffix] {
		suffix++
	}

	out := make([]rawEditOp, 0, len(a)+len(b))
	for i := 0; i < prefix; i++ {
		out = append(out, rawEditOp{
			kind:      domain.LineEqual,
			leftLine:  aStartLine + i,
			rightLine: bStartLine + i,
			leftText:  a[i],
			rightText: b[i],
		})
	}

	midA := a[prefix : len(a)-suffix]
	midB := b[prefix : len(b)-suffix]
	midAStart := aStartLine + prefix
	midBStart := bStartLine + prefix

	if len(midA) == 0 {
		for j, line := range midB {
			out = append(out, rawEditOp{
				kind:      domain.LineAdded,
				rightLine: midBStart + j,
				rightText: line,
			})
		}
	} else if len(midB) == 0 {
		for i, line := range midA {
			out = append(out, rawEditOp{
				kind:     domain.LineRemoved,
				leftLine: midAStart + i,
				leftText: line,
			})
		}
	} else if len(midA)*len(midB) <= maxExactLCSMatrixCells {
		out = append(out, computeLCSOps(midA, midAStart, midB, midBStart)...)
	} else {
		out = append(out, diffLargeWithUniqueAnchor(midA, midAStart, midB, midBStart)...)
	}

	aSuffixBase := len(a) - suffix
	bSuffixBase := len(b) - suffix
	for k := 0; k < suffix; k++ {
		out = append(out, rawEditOp{
			kind:      domain.LineEqual,
			leftLine:  aStartLine + aSuffixBase + k,
			rightLine: bStartLine + bSuffixBase + k,
			leftText:  a[aSuffixBase+k],
			rightText: b[bSuffixBase+k],
		})
	}
	return out
}

func computeLCSOps(a []string, aStart int, b []string, bStart int) []rawEditOp {
	n := len(a)
	m := len(b)
	stride := m + 1
	dp := make([]int, (n+1)*stride)

	for i := n - 1; i >= 0; i-- {
		rowOffset := i * stride
		nextRowOffset := (i + 1) * stride
		for j := m - 1; j >= 0; j-- {
			if a[i] == b[j] {
				dp[rowOffset+j] = dp[nextRowOffset+j+1] + 1
			} else {
				down := dp[nextRowOffset+j]
				right := dp[rowOffset+j+1]
				if down >= right {
					dp[rowOffset+j] = down
				} else {
					dp[rowOffset+j] = right
				}
			}
		}
	}

	ops := make([]rawEditOp, 0, n+m)
	i, j := 0, 0
	for i < n && j < m {
		if a[i] == b[j] {
			ops = append(ops, rawEditOp{
				kind:      domain.LineEqual,
				leftLine:  aStart + i,
				rightLine: bStart + j,
				leftText:  a[i],
				rightText: b[j],
			})
			i++
			j++
		} else if dp[(i+1)*stride+j] >= dp[i*stride+j+1] {
			ops = append(ops, rawEditOp{
				kind:     domain.LineRemoved,
				leftLine: aStart + i,
				leftText: a[i],
			})
			i++
		} else {
			ops = append(ops, rawEditOp{
				kind:      domain.LineAdded,
				rightLine: bStart + j,
				rightText: b[j],
			})
			j++
		}
	}
	for ; i < n; i++ {
		ops = append(ops, rawEditOp{
			kind:     domain.LineRemoved,
			leftLine: aStart + i,
			leftText: a[i],
		})
	}
	for ; j < m; j++ {
		ops = append(ops, rawEditOp{
			kind:      domain.LineAdded,
			rightLine: bStart + j,
			rightText: b[j],
		})
	}
	return ops
}

// diffLargeWithUniqueAnchor splits oversized changed regions on a unique line occurring once in both sides,
// falling back to linear hunk pairing when no unique anchor exists.
func diffLargeWithUniqueAnchor(a []string, aStart int, b []string, bStart int) []rawEditOp {
	countA := make(map[string]int, len(a))
	posA := make(map[string]int, len(a))
	for i, line := range a {
		trimmed := strings.TrimSpace(line)
		if trimmed == "" || trimmed == "{" || trimmed == "}" {
			continue
		}
		countA[line]++
		posA[line] = i
	}

	countB := make(map[string]int, len(b))
	posB := make(map[string]int, len(b))
	for j, line := range b {
		if countA[line] == 1 {
			countB[line]++
			posB[line] = j
		}
	}

	// Pick unique anchor closest to the middle of slice a for balanced recursion.
	bestA, bestB := -1, -1
	midTarget := len(a) / 2
	bestDist := len(a) + 1
	for line, c := range countB {
		if c == 1 {
			ia := posA[line]
			dist := ia - midTarget
			if dist < 0 {
				dist = -dist
			}
			if dist < bestDist {
				bestDist = dist
				bestA = ia
				bestB = posB[line]
			}
		}
	}

	if bestA >= 0 && bestB >= 0 {
		leftPart := diffLineSlices(a[:bestA], aStart, b[:bestB], bStart)
		anchor := rawEditOp{
			kind:      domain.LineEqual,
			leftLine:  aStart + bestA,
			rightLine: bStart + bestB,
			leftText:  a[bestA],
			rightText: b[bestB],
		}
		rightPart := diffLineSlices(a[bestA+1:], aStart+bestA+1, b[bestB+1:], bStart+bestB+1)
		res := make([]rawEditOp, 0, len(leftPart)+1+len(rightPart))
		res = append(res, leftPart...)
		res = append(res, anchor)
		res = append(res, rightPart...)
		return res
	}

	ops := make([]rawEditOp, 0, len(a)+len(b))
	for i, line := range a {
		ops = append(ops, rawEditOp{kind: domain.LineRemoved, leftLine: aStart + i, leftText: line})
	}
	for j, line := range b {
		ops = append(ops, rawEditOp{kind: domain.LineAdded, rightLine: bStart + j, rightText: line})
	}
	return ops
}

// pairSideBySideRows merges adjacent removed + added blocks into side-by-side modified rows.
func pairSideBySideRows(ops []rawEditOp) []domain.LineDiffRow {
	rows := make([]domain.LineDiffRow, 0, len(ops))
	i := 0
	for i < len(ops) {
		if ops[i].kind == domain.LineEqual {
			rows = append(rows, domain.LineDiffRow{
				LeftLine:  ops[i].leftLine,
				RightLine: ops[i].rightLine,
				LeftText:  ops[i].leftText,
				RightText: ops[i].rightText,
				Status:    domain.LineEqual,
			})
			i++
			continue
		}

		var removed []rawEditOp
		for i < len(ops) && ops[i].kind == domain.LineRemoved {
			removed = append(removed, ops[i])
			i++
		}
		var added []rawEditOp
		for i < len(ops) && ops[i].kind == domain.LineAdded {
			added = append(added, ops[i])
			i++
		}

		paired := len(removed)
		if len(added) < paired {
			paired = len(added)
		}
		for k := 0; k < paired; k++ {
			rows = append(rows, domain.LineDiffRow{
				LeftLine:  removed[k].leftLine,
				RightLine: added[k].rightLine,
				LeftText:  removed[k].leftText,
				RightText: added[k].rightText,
				Status:    domain.LineModified,
			})
		}
		for k := paired; k < len(removed); k++ {
			rows = append(rows, domain.LineDiffRow{
				LeftLine: removed[k].leftLine,
				LeftText: removed[k].leftText,
				Status:   domain.LineRemoved,
			})
		}
		for k := paired; k < len(added); k++ {
			rows = append(rows, domain.LineDiffRow{
				RightLine: added[k].rightLine,
				RightText: added[k].rightText,
				Status:    domain.LineAdded,
			})
		}
	}
	return rows
}
