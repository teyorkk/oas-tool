package validator

import (
	"fmt"
	"sort"
	"strings"

	"github.com/getkin/kin-openapi/openapi3"

	"oas-guardian/internal/domain"
)

type methodOp struct {
	method string
	op     *openapi3.Operation
}

func orderedOperations(item *openapi3.PathItem) []methodOp {
	if item == nil {
		return nil
	}
	candidates := []methodOp{
		{"GET", item.Get},
		{"POST", item.Post},
		{"PUT", item.Put},
		{"PATCH", item.Patch},
		{"DELETE", item.Delete},
		{"OPTIONS", item.Options},
		{"HEAD", item.Head},
		{"TRACE", item.Trace},
	}
	out := make([]methodOp, 0, len(candidates))
	for _, c := range candidates {
		if c.op != nil {
			out = append(out, c)
		}
	}
	return out
}

func runCodegenDiagnostics(doc *openapi3.T, rules domain.CodegenRuleSettings) []domain.Issue {
	if doc == nil {
		return nil
	}

	issues := make([]domain.Issue, 0)
	seenOpIDs := make(map[string]string)
	visitedUntypedPtrs := make(map[*openapi3.Schema]bool)

	if doc.Paths != nil {
		pathMap := doc.Paths.Map()
		paths := make([]string, 0, len(pathMap))
		for p := range pathMap {
			paths = append(paths, p)
		}
		sort.Strings(paths)

		for _, path := range paths {
			pathItem := pathMap[path]
			for _, mo := range orderedOperations(pathItem) {
				loc := fmt.Sprintf("%s %s", mo.method, path)
				op := mo.op

				if rules.RequireOperationID {
					opID := strings.TrimSpace(op.OperationID)
					normID := normalizeOpIDForCodegen(opID)
					if opID == "" {
						issues = append(issues, domain.Issue{
							Severity:   domain.SeverityWarning,
							Category:   domain.CategoryCodegen,
							Code:       "CODEGEN_MISSING_OPERATION_ID",
							Message:    fmt.Sprintf("%s is missing an operationId.", loc),
							Location:   loc,
							Suggestion: "Add a unique camelCase operationId so TypeScript generators produce predictable client function names.",
						})
					} else if prevLoc, exists := seenOpIDs[normID]; exists {
						issues = append(issues, domain.Issue{
							Severity:   domain.SeverityWarning,
							Category:   domain.CategoryCodegen,
							Code:       "CODEGEN_DUPLICATE_OPERATION_ID",
							Message:    fmt.Sprintf("OperationId %q on %s collides in generated camelCase client methods with %s.", opID, loc, prevLoc),
							Location:   loc,
							Suggestion: "Use distinct camelCase operationIds (avoiding hyphen/underscore/case-only differences) to prevent overwritten SDK methods.",
						})
					} else {
						seenOpIDs[normID] = fmt.Sprintf("%s (%s)", loc, opID)
					}
				}

				if rules.NoDuplicateParameters {
					issues = append(issues, checkDuplicateParameters(loc, pathItem.Parameters, op.Parameters)...)
				}

				if op.RequestBody != nil && op.RequestBody.Value != nil {
					for mediaType, media := range sortedMediaMap(op.RequestBody.Value.Content) {
						if media == nil || media.Schema == nil {
							continue
						}
						targetLoc := fmt.Sprintf("%s requestBody (%s)", loc, mediaType)
						if rules.NoInlineSchemas && isInlineComplexObject(media.Schema) {
							issues = append(issues, domain.Issue{
								Severity:   domain.SeverityWarning,
								Category:   domain.CategoryCodegen,
								Code:       "CODEGEN_INLINE_SCHEMA",
								Message:    fmt.Sprintf("%s uses an inline anonymous object schema.", targetLoc),
								Location:   targetLoc,
								Suggestion: "Move the object schema to #/components/schemas/<Name> and reference it with $ref for named TypeScript types.",
							})
						}
						if rules.NoUntypedObjects {
							issues = append(issues, collectUntypedObjects(media.Schema, targetLoc, visitedUntypedPtrs, map[string]bool{})...)
						}
					}
				}

				if op.Responses != nil {
					respMap := op.Responses.Map()
					codes := make([]string, 0, len(respMap))
					for code := range respMap {
						codes = append(codes, code)
					}
					sort.Strings(codes)

					has2xx := false
					for _, code := range codes {
						respRef := respMap[code]
						if strings.HasPrefix(code, "2") {
							has2xx = true
						}
						if respRef == nil || respRef.Value == nil {
							continue
						}

						if rules.RequireResponseSchema && strings.HasPrefix(code, "2") && code != "204" && code != "205" {
							if len(respRef.Value.Content) == 0 || !hasAnyMediaSchema(respRef.Value.Content) {
								respLoc := fmt.Sprintf("%s response %s", loc, code)
								issues = append(issues, domain.Issue{
									Severity:   domain.SeverityWarning,
									Category:   domain.CategoryCodegen,
									Code:       "CODEGEN_MISSING_2XX_SCHEMA",
									Message:    fmt.Sprintf("%s defines status %s without a response content schema.", loc, code),
									Location:   respLoc,
									Suggestion: "Add a response content media type (e.g., application/json) with a typed schema, or use 204 for empty responses.",
								})
							}
						}

						for mediaType, media := range sortedMediaMap(respRef.Value.Content) {
							if media == nil || media.Schema == nil {
								continue
							}
							respLoc := fmt.Sprintf("%s response %s (%s)", loc, code, mediaType)
							if rules.NoInlineSchemas && isInlineComplexObject(media.Schema) {
								issues = append(issues, domain.Issue{
									Severity:   domain.SeverityWarning,
									Category:   domain.CategoryCodegen,
									Code:       "CODEGEN_INLINE_SCHEMA",
									Message:    fmt.Sprintf("%s uses an inline anonymous object schema.", respLoc),
									Location:   respLoc,
									Suggestion: "Extract the response object into #/components/schemas/<Name> and reference it with $ref.",
								})
							}
							if rules.NoUntypedObjects {
								issues = append(issues, collectUntypedObjects(media.Schema, respLoc, visitedUntypedPtrs, map[string]bool{})...)
							}
						}
					}

					if rules.RequireResponseSchema && !has2xx && ! hasDefaultWithSchema(respMap) {
						issues = append(issues, domain.Issue{
							Severity:   domain.SeverityWarning,
							Category:   domain.CategoryCodegen,
							Code:       "CODEGEN_MISSING_2XX_SCHEMA",
							Message:    fmt.Sprintf("%s has no 2xx success response definition.", loc),
							Location:   loc,
							Suggestion: "Declare an explicit 200/201/204 response so generated frontend hooks know the success return type.",
						})
					}
				}
			}
		}
	}

	// Also inspect reusable component schemas for untyped bare objects.
	if rules.NoUntypedObjects && doc.Components != nil && len(doc.Components.Schemas) > 0 {
		names := make([]string, 0, len(doc.Components.Schemas))
		for name := range doc.Components.Schemas {
			names = append(names, name)
		}
		sort.Strings(names)
		for _, name := range names {
			ref := doc.Components.Schemas[name]
			loc := fmt.Sprintf("components.schemas.%s", name)
			issues = append(issues, collectUntypedObjects(ref, loc, visitedUntypedPtrs, map[string]bool{})...)
		}
	}

	return issues
}

func checkDuplicateParameters(loc string, pathParams, opParams openapi3.Parameters) []domain.Issue {
	locationsByName := make(map[string][]string)
	displayNames := make(map[string]string)

	record := func(list openapi3.Parameters) {
		for _, pRef := range list {
			if pRef == nil || pRef.Value == nil {
				continue
			}
			name := strings.TrimSpace(pRef.Value.Name)
			in := strings.TrimSpace(pRef.Value.In)
			if name == "" {
				continue
			}
			key := strings.ToLower(name)
			displayNames[key] = name
			already := false
			for _, existingIn := range locationsByName[key] {
				if existingIn == in {
					already = true
					break
				}
			}
			if !already {
				locationsByName[key] = append(locationsByName[key], in)
			}
		}
	}

	record(pathParams)
	record(opParams)

	keys := make([]string, 0, len(locationsByName))
	for k := range locationsByName {
		keys = append(keys, k)
	}
	sort.Strings(keys)

	issues := make([]domain.Issue, 0)
	for _, k := range keys {
		ins := locationsByName[k]
		if len(ins) > 1 {
			sort.Strings(ins)
			issues = append(issues, domain.Issue{
				Severity:   domain.SeverityWarning,
				Category:   domain.CategoryCodegen,
				Code:       "CODEGEN_DUPLICATE_PARAMETER",
				Message:    fmt.Sprintf("Parameter %q is declared in multiple locations (%s) on %s.", displayNames[k], strings.Join(ins, ", "), loc),
				Location:   loc,
				Suggestion: "Rename one parameter so generated TypeScript parameter interfaces do not collide on the same property key.",
			})
		}
	}
	return issues
}

func isInlineComplexObject(ref *openapi3.SchemaRef) bool {
	if ref == nil || ref.Value == nil {
		return false
	}
	if ref.Ref == "" && isObjectType(ref.Value) && len(ref.Value.Properties) > 0 {
		return true
	}
	if ref.Ref == "" && isArrayType(ref.Value) && ref.Value.Items != nil {
		item := ref.Value.Items
		if item.Ref == "" && item.Value != nil && isObjectType(item.Value) && len(item.Value.Properties) > 0 {
			return true
		}
	}
	return false
}

func collectUntypedObjects(
	ref *openapi3.SchemaRef,
	loc string,
	emitted map[*openapi3.Schema]bool,
	stack map[string]bool,
) []domain.Issue {
	if ref == nil || ref.Value == nil {
		return nil
	}
	if ref.Ref != "" {
		if stack[ref.Ref] {
			return nil
		}
		stack[ref.Ref] = true
		defer delete(stack, ref.Ref)
	}

	s := ref.Value
	ptrKey := fmt.Sprintf("%p", s)
	if stack[ptrKey] {
		return nil
	}
	stack[ptrKey] = true
	defer delete(stack, ptrKey)

	issues := make([]domain.Issue, 0)
	if isBareUntypedObject(s) && !emitted[s] {
		emitted[s] = true
		issues = append(issues, domain.Issue{
			Severity:   domain.SeverityWarning,
			Category:   domain.CategoryCodegen,
			Code:       "CODEGEN_UNTYPED_OBJECT",
			Message:    fmt.Sprintf("Bare 'object' schema at %s has no properties or additionalProperties.", loc),
			Location:   loc,
			Suggestion: "Define explicit 'properties' or typed 'additionalProperties' to avoid 'any' / 'Record<string, unknown>' in frontend code.",
		})
	}

	if len(s.Properties) > 0 {
		propNames := make([]string, 0, len(s.Properties))
		for name := range s.Properties {
			propNames = append(propNames, name)
		}
		sort.Strings(propNames)
		for _, propName := range propNames {
			childLoc := fmt.Sprintf("%s.%s", loc, propName)
			issues = append(issues, collectUntypedObjects(s.Properties[propName], childLoc, emitted, stack)...)
		}
	}

	if s.Items != nil {
		issues = append(issues, collectUntypedObjects(s.Items, loc+"[]", emitted, stack)...)
	}

	for i, sub := range s.AllOf {
		issues = append(issues, collectUntypedObjects(sub, fmt.Sprintf("%s.allOf[%d]", loc, i), emitted, stack)...)
	}
	for i, sub := range s.OneOf {
		issues = append(issues, collectUntypedObjects(sub, fmt.Sprintf("%s.oneOf[%d]", loc, i), emitted, stack)...)
	}
	for i, sub := range s.AnyOf {
		issues = append(issues, collectUntypedObjects(sub, fmt.Sprintf("%s.anyOf[%d]", loc, i), emitted, stack)...)
	}

	return issues
}

func isBareUntypedObject(s *openapi3.Schema) bool {
	if s == nil || !isObjectType(s) {
		return false
	}
	hasAdditional := (s.AdditionalProperties.Has != nil && *s.AdditionalProperties.Has) || s.AdditionalProperties.Schema != nil
	return len(s.Properties) == 0 &&
		!hasAdditional &&
		len(s.AllOf) == 0 &&
		len(s.OneOf) == 0 &&
		len(s.AnyOf) == 0
}

func isObjectType(s *openapi3.Schema) bool {
	return s != nil && s.Type != nil && s.Type.Is("object")
}

func isArrayType(s *openapi3.Schema) bool {
	return s != nil && s.Type != nil && s.Type.Is("array")
}

func hasAnyMediaSchema(content openapi3.Content) bool {
	for _, media := range content {
		if media != nil && media.Schema != nil {
			return true
		}
	}
	return false
}

func hasDefaultWithSchema(respMap map[string]*openapi3.ResponseRef) bool {
	def, ok := respMap["default"]
	if !ok || def == nil || def.Value == nil {
		return false
	}
	return hasAnyMediaSchema(def.Value.Content)
}

func sortedMediaMap(content openapi3.Content) map[string]*openapi3.MediaType {
	// Return original map; callers needing deterministic keys iterate sorted keys when order matters.
	return content
}

// normalizeOpIDForCodegen strips separators and lowercases identifiers so "save-item",
// "save_item", and "saveItem" are detected as colliding method names in TypeScript SDK generators.
func normalizeOpIDForCodegen(opID string) string {
	var b strings.Builder
	for _, r := range strings.ToLower(opID) {
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') {
			b.WriteRune(r)
		}
	}
	return b.String()
}
