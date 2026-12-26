package differ

import (
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/getkin/kin-openapi/openapi3"
	"github.com/google/uuid"

	"oas-guardian/internal/domain"
	"oas-guardian/internal/validator"
)

type endpointKey struct {
	Path   string
	Method string
}

type operationEntry struct {
	key      endpointKey
	pathItem *openapi3.PathItem
	op       *openapi3.Operation
}

var methodOrder = map[string]int{
	"GET":     1,
	"POST":    2,
	"PUT":     3,
	"PATCH":   4,
	"DELETE":  5,
	"OPTIONS": 6,
	"HEAD":    7,
	"TRACE":   8,
}

// Compare semantically diffs two OpenAPI 3.0/3.1 specifications and classifies breaking changes.
func Compare(baseName, baseRaw, targetName, targetRaw string) (domain.DiffReport, error) {
	rules := domain.DefaultSettings().CodegenRules

	baseLoaded := validator.ValidateAndLoad(baseName, baseRaw, rules)
	if !baseLoaded.Parsed.SyntaxValid || baseLoaded.Doc == nil {
		return domain.DiffReport{}, fmt.Errorf("cannot load base specification %q: %s", baseName, firstIssueMessage(baseLoaded.Result.Issues))
	}

	targetLoaded := validator.ValidateAndLoad(targetName, targetRaw, rules)
	if !targetLoaded.Parsed.SyntaxValid || targetLoaded.Doc == nil {
		return domain.DiffReport{}, fmt.Errorf("cannot load target specification %q: %s", targetName, firstIssueMessage(targetLoaded.Result.Issues))
	}

	eq := buildEquivalenceFromParsed(baseLoaded.Parsed, targetLoaded.Parsed)

	baseOps := indexOperations(baseLoaded.Doc)
	targetOps := indexOperations(targetLoaded.Doc)

	allKeysMap := make(map[endpointKey]bool, len(baseOps)+len(targetOps))
	for k := range baseOps {
		allKeysMap[k] = true
	}
	for k := range targetOps {
		allKeysMap[k] = true
	}

	keys := make([]endpointKey, 0, len(allKeysMap))
	for k := range allKeysMap {
		keys = append(keys, k)
	}
	sort.Slice(keys, func(i, j int) bool {
		if keys[i].Path != keys[j].Path {
			return keys[i].Path < keys[j].Path
		}
		return methodOrder[keys[i].Method] < methodOrder[keys[j].Method]
	})

	endpoints := make([]domain.EndpointDiff, 0)
	var counts domain.DiffSummaryCounts

	for _, key := range keys {
		bEntry, inBase := baseOps[key]
		tEntry, inTarget := targetOps[key]

		switch {
		case !inBase && inTarget:
			ep := domain.EndpointDiff{
				Method:      key.Method,
				Path:        key.Path,
				OperationID: tEntry.op.OperationID,
				Summary:     tEntry.op.Summary,
				ChangeType:  domain.ChangeAdded,
				Breaking:    false,
				Notes:       []string{"New endpoint added"},
			}
			endpoints = append(endpoints, ep)
			counts.AddedEndpoints++

		case inBase && !inTarget:
			ep := domain.EndpointDiff{
				Method:          key.Method,
				Path:            key.Path,
				OperationID:     bEntry.op.OperationID,
				Summary:         bEntry.op.Summary,
				ChangeType:      domain.ChangeRemoved,
				Breaking:        true,
				BreakingReasons: []string{fmt.Sprintf("Endpoint %s %s was removed.", key.Method, key.Path)},
				Notes:           []string{"Existing clients calling this endpoint will fail"},
			}
			endpoints = append(endpoints, ep)
			counts.RemovedEndpoints++
			counts.BreakingChanges++

		case inBase && inTarget:
			ep, modified := diffOperation(key, bEntry, tEntry)
			if modified {
				endpoints = append(endpoints, ep)
				counts.ModifiedEndpoints++
				counts.SchemaChanges += len(ep.SchemaChanges)
				if ep.Breaking {
					counts.BreakingChanges += len(ep.BreakingReasons)
				}
			}
		}
	}

	// If metadata/components changed while paths stayed identical, Equivalence reflects whether canonical hashes match.
	if len(endpoints) > 0 && eq.Equal {
		eq.Equal = false
		eq.Summary = "Endpoint definitions differ."
	}

	return domain.DiffReport{
		ID:          uuid.NewString(),
		GeneratedAt: time.Now().UTC().Format(time.RFC3339),
		Base:        baseLoaded.Result.Summary,
		Target:      targetLoaded.Result.Summary,
		Equivalence: eq,
		Counts:      counts,
		HasBreaking: counts.BreakingChanges > 0,
		Endpoints:   endpoints,
	}, nil
}

func indexOperations(doc *openapi3.T) map[endpointKey]operationEntry {
	out := make(map[endpointKey]operationEntry)
	if doc == nil || doc.Paths == nil {
		return out
	}
	for path, item := range doc.Paths.Map() {
		if item == nil {
			continue
		}
		pairs := []struct {
			method string
			op     *openapi3.Operation
		}{
			{"GET", item.Get},
			{"POST", item.Post},
			{"PUT", item.Put},
			{"PATCH", item.Patch},
			{"DELETE", item.Delete},
			{"OPTIONS", item.Options},
			{"HEAD", item.Head},
			{"TRACE", item.Trace},
		}
		for _, p := range pairs {
			if p.op != nil {
				k := endpointKey{Path: path, Method: p.method}
				out[k] = operationEntry{key: k, pathItem: item, op: p.op}
			}
		}
	}
	return out
}

func diffOperation(key endpointKey, baseEntry, targetEntry operationEntry) (domain.EndpointDiff, bool) {
	bOp := baseEntry.op
	tOp := targetEntry.op

	ep := domain.EndpointDiff{
		Method:        key.Method,
		Path:          key.Path,
		OperationID:   firstNonEmpty(tOp.OperationID, bOp.OperationID),
		Summary:       firstNonEmpty(tOp.Summary, bOp.Summary),
		ChangeType:    domain.ChangeModified,
		Notes:         make([]string, 0),
		SchemaChanges: make([]domain.SchemaChange, 0),
	}

	if strings.TrimSpace(bOp.OperationID) != strings.TrimSpace(tOp.OperationID) {
		ep.Notes = append(ep.Notes, fmt.Sprintf("operationId changed: %q -> %q", bOp.OperationID, tOp.OperationID))
	}
	if strings.TrimSpace(bOp.Summary) != strings.TrimSpace(tOp.Summary) {
		ep.Notes = append(ep.Notes, fmt.Sprintf("Summary updated: %q -> %q", bOp.Summary, tOp.Summary))
	}
	if !bOp.Deprecated && tOp.Deprecated {
		ep.Notes = append(ep.Notes, "Endpoint marked as deprecated")
	} else if bOp.Deprecated && !tOp.Deprecated {
		ep.Notes = append(ep.Notes, "Endpoint deprecation removed")
	}

	schemaChanges := diffOperationContracts(baseEntry, targetEntry)
	ep.SchemaChanges = append(ep.SchemaChanges, schemaChanges...)
	evaluateEndpointBreaking(&ep, bOp, tOp)

	modified := len(ep.Notes) > 0 || len(ep.SchemaChanges) > 0 || ep.Breaking
	return ep, modified
}

var (
	operationContractDiffer = func(_ operationEntry, _ operationEntry) []domain.SchemaChange { return nil }
	endpointBreakingChecker = func(_ *domain.EndpointDiff, _, _ *openapi3.Operation) {}
)

func diffOperationContracts(baseEntry, targetEntry operationEntry) []domain.SchemaChange {
	return operationContractDiffer(baseEntry, targetEntry)
}

func evaluateEndpointBreaking(ep *domain.EndpointDiff, bOp, tOp *openapi3.Operation) {
	endpointBreakingChecker(ep, bOp, tOp)
}

func firstNonEmpty(a, b string) string {
	if strings.TrimSpace(a) != "" {
		return a
	}
	return b
}
