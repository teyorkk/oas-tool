package differ

import (
	"fmt"
	"strings"

	"github.com/getkin/kin-openapi/openapi3"

	"oas-guardian/internal/domain"
)

// isTypeChangeBreaking applies contravariant request rules and covariant response rules
// across both OpenAPI 3.0 and OpenAPI 3.1 normalized types.
func isTypeChangeBreaking(baseRef, targetRef *openapi3.SchemaRef, dir schemaDirection) bool {
	if baseRef == nil || baseRef.Value == nil || targetRef == nil || targetRef.Value == nil {
		return true
	}
	bTypes, bNull := extractNormalizedTypes(baseRef.Value)
	tTypes, tNull := extractNormalizedTypes(targetRef.Value)

	bPrimary := strings.Join(bTypes, "|")
	tPrimary := strings.Join(tTypes, "|")

	// Core primitive/structural type changed (e.g., string -> integer, object -> array).
	if bPrimary != tPrimary {
		// Widening integer -> number in requests is safe; narrowing or changing primitives is breaking.
		if dir == dirRequest && bPrimary == "integer" && tPrimary == "number" {
			return bNull && !tNull
		}
		return true
	}

	// Nullability variance:
	// - Request: removing nullability (nullable -> non-null) breaks clients sending null.
	// - Response: adding nullability (non-null -> nullable) breaks strict typed clients expecting non-null.
	if dir == dirRequest && bNull && !tNull {
		return true
	}
	if dir == dirResponse && !bNull && tNull {
		return true
	}

	return false
}

func buildTypeChangeReason(path, before, after string, dir schemaDirection, breaking bool) string {
	kind := "Compatible"
	if breaking {
		kind = "Incompatible"
	}
	surface := "request"
	if dir == dirResponse {
		surface = "response"
	}
	return fmt.Sprintf("%s %s type change at %q: %s -> %s.", kind, surface, path, before, after)
}

func classifyEndpointBreaking(ep *domain.EndpointDiff, _, _ *openapi3.Operation) {
	reasons := make([]string, 0)
	for _, sc := range ep.SchemaChanges {
		if sc.Breaking {
			reason := sc.Reason
			if reason == "" {
				reason = fmt.Sprintf("Breaking %s change on %s", sc.Scope, sc.Target)
			}
			reasons = append(reasons, reason)
		}
	}
	if len(reasons) > 0 {
		ep.Breaking = true
		ep.BreakingReasons = reasons
	}
}
