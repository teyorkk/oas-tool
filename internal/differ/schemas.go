package differ

import (
	"fmt"
	"sort"
	"strings"

	"github.com/getkin/kin-openapi/openapi3"

	"oas-guardian/internal/domain"
)

type schemaDirection int

const (
	dirRequest schemaDirection = iota
	dirResponse
)

func diffOperationSchemas(baseEntry, targetEntry operationEntry) []domain.SchemaChange {
	changes := make([]domain.SchemaChange, 0)
	changes = append(changes, diffParameters(baseEntry, targetEntry)...)
	changes = append(changes, diffRequestBody(baseEntry.op.RequestBody, targetEntry.op.RequestBody)...)
	changes = append(changes, diffResponses(baseEntry.op.Responses, targetEntry.op.Responses)...)
	return changes
}

func diffParameters(baseEntry, targetEntry operationEntry) []domain.SchemaChange {
	bMap := collectParams(baseEntry.pathItem.Parameters, baseEntry.op.Parameters)
	tMap := collectParams(targetEntry.pathItem.Parameters, targetEntry.op.Parameters)

	keys := unionSortedKeys(bMap, tMap)
	out := make([]domain.SchemaChange, 0)

	for _, key := range keys {
		bParam, inBase := bMap[key]
		tParam, inTarget := tMap[key]

		switch {
		case !inBase && inTarget:
			breaking := tParam.Required
			reason := fmt.Sprintf("Optional %s parameter %q added.", tParam.In, tParam.Name)
			if breaking {
				reason = fmt.Sprintf("New required %s parameter %q added.", tParam.In, tParam.Name)
			}
			out = append(out, domain.SchemaChange{
				Scope:      "parameter",
				Target:     key,
				ChangeType: domain.ChangeAdded,
				After:      describeParam(tParam),
				Breaking:   breaking,
				Reason:     reason,
			})

		case inBase && !inTarget:
			breaking := bParam.In == "path"
			reason := fmt.Sprintf("Parameter %q (%s) removed.", bParam.Name, bParam.In)
			out = append(out, domain.SchemaChange{
				Scope:      "parameter",
				Target:     key,
				ChangeType: domain.ChangeRemoved,
				Before:     describeParam(bParam),
				Breaking:   breaking,
				Reason:     reason,
			})

		case inBase && inTarget:
			bType := describeSchemaRef(bParam.Schema)
			tType := describeSchemaRef(tParam.Schema)

			if !bParam.Required && tParam.Required {
				out = append(out, domain.SchemaChange{
					Scope:      "parameter",
					Target:     key,
					ChangeType: domain.ChangeModified,
					Before:     describeParam(bParam),
					After:      describeParam(tParam),
					Breaking:   true,
					Reason:     fmt.Sprintf("Parameter %q changed from optional to required.", tParam.Name),
				})
			} else if bParam.Required && !tParam.Required {
				out = append(out, domain.SchemaChange{
					Scope:      "parameter",
					Target:     key,
					ChangeType: domain.ChangeModified,
					Before:     describeParam(bParam),
					After:      describeParam(tParam),
					Breaking:   false,
					Reason:     fmt.Sprintf("Parameter %q changed from required to optional.", tParam.Name),
				})
			}

			if bType != tType {
				breaking := isTypeChangeBreaking(bParam.Schema, tParam.Schema, dirRequest)
				out = append(out, domain.SchemaChange{
					Scope:      "parameter",
					Target:     key,
					ChangeType: domain.ChangeModified,
					Before:     bType,
					After:      tType,
					Breaking:   breaking,
					Reason:     fmt.Sprintf("Parameter %q type changed from %s to %s.", tParam.Name, bType, tType),
				})
			}
		}
	}
	return out
}

func diffRequestBody(baseRB, targetRB *openapi3.RequestBodyRef) []domain.SchemaChange {
	var bVal, tVal *openapi3.RequestBody
	if baseRB != nil {
		bVal = baseRB.Value
	}
	if targetRB != nil {
		tVal = targetRB.Value
	}

	out := make([]domain.SchemaChange, 0)
	switch {
	case bVal == nil && tVal == nil:
		return nil
	case bVal == nil && tVal != nil:
		out = append(out, domain.SchemaChange{
			Scope:      "request",
			Target:     "requestBody",
			ChangeType: domain.ChangeAdded,
			After:      fmt.Sprintf("required=%t", tVal.Required),
			Breaking:   tVal.Required,
			Reason:     ternary(tVal.Required, "New required request body added.", "New optional request body added."),
		})
		return out
	case bVal != nil && tVal == nil:
		out = append(out, domain.SchemaChange{
			Scope:      "request",
			Target:     "requestBody",
			ChangeType: domain.ChangeRemoved,
			Before:     fmt.Sprintf("required=%t", bVal.Required),
			Breaking:   true,
			Reason:     "Request body was removed from endpoint.",
		})
		return out
	}

	if !bVal.Required && tVal.Required {
		out = append(out, domain.SchemaChange{
			Scope:      "request",
			Target:     "requestBody.required",
			ChangeType: domain.ChangeModified,
			Before:     "false",
			After:      "true",
			Breaking:   true,
			Reason:     "Request body changed from optional to required.",
		})
	}

	mediaKeys := unionSortedMediaKeys(bVal.Content, tVal.Content)
	for _, mt := range mediaKeys {
		bMedia, inBase := bVal.Content[mt]
		tMedia, inTarget := tVal.Content[mt]
		prefix := fmt.Sprintf("body(%s)", mt)

		switch {
		case !inBase && inTarget:
			out = append(out, domain.SchemaChange{
				Scope:      "request",
				Target:     prefix,
				ChangeType: domain.ChangeAdded,
				After:      describeSchemaRef(tMedia.Schema),
				Breaking:   false,
				Reason:     fmt.Sprintf("Added accepted request media type %q.", mt),
			})
		case inBase && !inTarget:
			out = append(out, domain.SchemaChange{
				Scope:      "request",
				Target:     prefix,
				ChangeType: domain.ChangeRemoved,
				Before:     describeSchemaRef(bMedia.Schema),
				Breaking:   true,
				Reason:     fmt.Sprintf("Removed accepted request media type %q.", mt),
			})
		case inBase && inTarget:
			out = append(out, diffSchemaTree("request", prefix, bMedia.Schema, tMedia.Schema, dirRequest, map[string]bool{})...)
		}
	}
	return out
}

func diffResponses(baseResp, targetResp *openapi3.Responses) []domain.SchemaChange {
	bMap := map[string]*openapi3.ResponseRef{}
	tMap := map[string]*openapi3.ResponseRef{}
	if baseResp != nil {
		bMap = baseResp.Map()
	}
	if targetResp != nil {
		tMap = targetResp.Map()
	}

	codes := unionSortedKeys(bMap, tMap)
	out := make([]domain.SchemaChange, 0)

	for _, code := range codes {
		bRef, inBase := bMap[code]
		tRef, inTarget := tMap[code]
		isSuccess := strings.HasPrefix(code, "2")

		switch {
		case !inBase && inTarget:
			out = append(out, domain.SchemaChange{
				Scope:      "response",
				Target:     fmt.Sprintf("status.%s", code),
				ChangeType: domain.ChangeAdded,
				After:      responseSummary(tRef),
				Breaking:   false,
				Reason:     fmt.Sprintf("Added response status %s.", code),
			})
		case inBase && !inTarget:
			out = append(out, domain.SchemaChange{
				Scope:      "response",
				Target:     fmt.Sprintf("status.%s", code),
				ChangeType: domain.ChangeRemoved,
				Before:     responseSummary(bRef),
				Breaking:   isSuccess,
				Reason:     fmt.Sprintf("Removed response status %s.", code),
			})
		case inBase && inTarget:
			if bRef == nil || bRef.Value == nil || tRef == nil || tRef.Value == nil {
				continue
			}
			mediaKeys := unionSortedMediaKeys(bRef.Value.Content, tRef.Value.Content)
			for _, mt := range mediaKeys {
				bMedia, mInBase := bRef.Value.Content[mt]
				tMedia, mInTarget := tRef.Value.Content[mt]
				prefix := fmt.Sprintf("%s(%s)", code, mt)

				switch {
				case !mInBase && mInTarget:
					out = append(out, domain.SchemaChange{
						Scope:      "response",
						Target:     prefix,
						ChangeType: domain.ChangeAdded,
						After:      describeSchemaRef(tMedia.Schema),
						Breaking:   false,
						Reason:     fmt.Sprintf("Added response media type %q for status %s.", mt, code),
					})
				case mInBase && !mInTarget:
					out = append(out, domain.SchemaChange{
						Scope:      "response",
						Target:     prefix,
						ChangeType: domain.ChangeRemoved,
						Before:     describeSchemaRef(bMedia.Schema),
						Breaking:   isSuccess,
						Reason:     fmt.Sprintf("Removed response media type %q for status %s.", mt, code),
					})
				case mInBase && mInTarget:
					out = append(out, diffSchemaTree("response", prefix, bMedia.Schema, tMedia.Schema, dirResponse, map[string]bool{})...)
				}
			}
		}
	}
	return out
}

func diffSchemaTree(
	scope string,
	path string,
	baseRef, targetRef *openapi3.SchemaRef,
	dir schemaDirection,
	visited map[string]bool,
) []domain.SchemaChange {
	if baseRef == nil && targetRef == nil {
		return nil
	}
	if baseRef == nil && targetRef != nil {
		return []domain.SchemaChange{{
			Scope:      scope,
			Target:     path,
			ChangeType: domain.ChangeAdded,
			After:      describeSchemaRef(targetRef),
			Breaking:   false,
			Reason:     fmt.Sprintf("Added schema at %s.", path),
		}}
	}
	if baseRef != nil && targetRef == nil {
		return []domain.SchemaChange{{
			Scope:      scope,
			Target:     path,
			ChangeType: domain.ChangeRemoved,
			Before:     describeSchemaRef(baseRef),
			Breaking:   true,
			Reason:     fmt.Sprintf("Removed schema at %s.", path),
		}}
	}

	bSchema := baseRef.Value
	tSchema := targetRef.Value
	if bSchema == nil || tSchema == nil {
		return nil
	}

	pairKey := fmt.Sprintf("%p|%p", bSchema, tSchema)
	if visited[pairKey] {
		return nil
	}
	visited[pairKey] = true
	defer delete(visited, pairKey)

	out := make([]domain.SchemaChange, 0)

	bType := describeSchemaSignature(bSchema)
	tType := describeSchemaSignature(tSchema)
	if bType != tType {
		breaking := isTypeChangeBreaking(baseRef, targetRef, dir)
		out = append(out, domain.SchemaChange{
			Scope:      scope,
			Target:     path,
			ChangeType: domain.ChangeModified,
			Before:     bType,
			After:      tType,
			Breaking:   breaking,
			Reason:     buildTypeChangeReason(path, bType, tType, dir, breaking),
		})
	}

	// Compare array item schemas recursively when both are arrays.
	if bSchema.Items != nil && tSchema.Items != nil {
		out = append(out, diffSchemaTree(scope, path+"[]", bSchema.Items, tSchema.Items, dir, visited)...)
	}

	// Compare object properties and required sets.
	bReq := toSet(bSchema.Required)
	tReq := toSet(tSchema.Required)
	propNames := unionSortedKeys(bSchema.Properties, tSchema.Properties)

	for _, prop := range propNames {
		bProp, inBase := bSchema.Properties[prop]
		tProp, inTarget := tSchema.Properties[prop]
		propPath := fmt.Sprintf("%s.%s", path, prop)

		switch {
		case !inBase && inTarget:
			reqNow := tReq[prop]
			breaking := dir == dirRequest && reqNow
			reason := fmt.Sprintf("Added optional field %q.", propPath)
			if dir == dirRequest && reqNow {
				reason = fmt.Sprintf("Added new required request field %q.", propPath)
			} else if dir == dirResponse {
				reason = fmt.Sprintf("Added response field %q.", propPath)
			}
			out = append(out, domain.SchemaChange{
				Scope:      scope,
				Target:     propPath,
				ChangeType: domain.ChangeAdded,
				After:      describeProp(tProp, reqNow),
				Breaking:   breaking,
				Reason:     reason,
			})

		case inBase && !inTarget:
			breaking := true // Removing a response field breaks readers; removing a request field breaks generated client payloads.
			reason := fmt.Sprintf("Removed field %q.", propPath)
			if dir == dirResponse {
				reason = fmt.Sprintf("Removed response field %q; clients reading this property will break.", propPath)
			} else {
				reason = fmt.Sprintf("Removed request field %q; clients sending this property may break.", propPath)
			}
			out = append(out, domain.SchemaChange{
				Scope:      scope,
				Target:     propPath,
				ChangeType: domain.ChangeRemoved,
				Before:     describeProp(bProp, bReq[prop]),
				Breaking:   breaking,
				Reason:     reason,
			})

		case inBase && inTarget:
			wasReq := bReq[prop]
			nowReq := tReq[prop]
			if wasReq != nowReq {
				breaking := (dir == dirRequest && !wasReq && nowReq) || (dir == dirResponse && wasReq && !nowReq)
				var reason string
				switch {
				case dir == dirRequest && nowReq:
					reason = fmt.Sprintf("Request field %q changed from optional to required.", propPath)
				case dir == dirRequest && !nowReq:
					reason = fmt.Sprintf("Request field %q changed from required to optional.", propPath)
				case dir == dirResponse && !nowReq:
					reason = fmt.Sprintf("Response field %q is no longer guaranteed (changed from required to optional).", propPath)
				default:
					reason = fmt.Sprintf("Response field %q is now always required.", propPath)
				}
				out = append(out, domain.SchemaChange{
					Scope:      scope,
					Target:     propPath,
					ChangeType: domain.ChangeModified,
					Before:     ternary(wasReq, "required", "optional"),
					After:      ternary(nowReq, "required", "optional"),
					Breaking:   breaking,
					Reason:     reason,
				})
			}

			out = append(out, diffSchemaTree(scope, propPath, bProp, tProp, dir, visited)...)
		}
	}

	return out
}

func collectParams(pathParams, opParams openapi3.Parameters) map[string]*openapi3.Parameter {
	out := make(map[string]*openapi3.Parameter)
	add := func(list openapi3.Parameters) {
		for _, p := range list {
			if p == nil || p.Value == nil {
				continue
			}
			key := fmt.Sprintf("%s.%s", p.Value.In, p.Value.Name)
			out[key] = p.Value
		}
	}
	add(pathParams)
	add(opParams)
	return out
}

func describeParam(p *openapi3.Parameter) string {
	req := "optional"
	if p.Required {
		req = "required"
	}
	return fmt.Sprintf("%s (%s)", describeSchemaRef(p.Schema), req)
}

func describeProp(ref *openapi3.SchemaRef, required bool) string {
	req := "optional"
	if required {
		req = "required"
	}
	return fmt.Sprintf("%s (%s)", describeSchemaRef(ref), req)
}

func describeSchemaRef(ref *openapi3.SchemaRef) string {
	if ref == nil || ref.Value == nil {
		return "untyped"
	}
	return describeSchemaSignature(ref.Value)
}

// describeSchemaSignature normalizes OpenAPI 3.0 (nullable: true) and OpenAPI 3.1 (type: ["string", "null"])
// into a consistent human-readable type signature.
func describeSchemaSignature(s *openapi3.Schema) string {
	if s == nil {
		return "untyped"
	}
	baseTypes, nullable := extractNormalizedTypes(s)
	label := strings.Join(baseTypes, " | ")
	if label == "" {
		switch {
		case len(s.OneOf) > 0:
			label = "oneOf"
		case len(s.AnyOf) > 0:
			label = "anyOf"
		case len(s.AllOf) > 0:
			label = "allOf"
		default:
			label = "any"
		}
	}
	if s.Format != "" && len(baseTypes) == 1 {
		label = fmt.Sprintf("%s<%s>", label, s.Format)
	}
	if nullable {
		label += " | null"
	}
	return label
}

func extractNormalizedTypes(s *openapi3.Schema) (nonNullTypes []string, nullable bool) {
	nullable = s.Nullable
	if s.Type != nil {
		for _, t := range s.Type.Slice() {
			if t == "null" {
				nullable = true
				continue
			}
			nonNullTypes = append(nonNullTypes, t)
		}
	}
	sort.Strings(nonNullTypes)
	return nonNullTypes, nullable
}

func responseSummary(ref *openapi3.ResponseRef) string {
	if ref == nil || ref.Value == nil || ref.Value.Description == nil {
		return "response"
	}
	return *ref.Value.Description
}

func unionSortedKeys[V any](a, b map[string]V) []string {
	seen := make(map[string]bool, len(a)+len(b))
	for k := range a {
		seen[k] = true
	}
	for k := range b {
		seen[k] = true
	}
	keys := make([]string, 0, len(seen))
	for k := range seen {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	return keys
}

func unionSortedMediaKeys(a, b openapi3.Content) []string {
	seen := make(map[string]bool, len(a)+len(b))
	for k := range a {
		seen[k] = true
	}
	for k := range b {
		seen[k] = true
	}
	keys := make([]string, 0, len(seen))
	for k := range seen {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	return keys
}

func toSet(items []string) map[string]bool {
	out := make(map[string]bool, len(items))
	for _, it := range items {
		out[it] = true
	}
	return out
}

func ternary(cond bool, a, b string) string {
	if cond {
		return a
	}
	return b
}
