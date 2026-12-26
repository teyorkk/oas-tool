package differ_test

import (
	"os"
	"path/filepath"
	"testing"

	"oas-guardian/internal/differ"
	"oas-guardian/internal/domain"
)

func TestCheckEquivalenceYAMLAndJSONIdentical(t *testing.T) {
	yamlBytes, err := os.ReadFile(filepath.Join("..", "..", "testdata", "petstore_v1.yaml"))
	if err != nil {
		t.Fatalf("read petstore_v1.yaml: %v", err)
	}
	jsonBytes, err := os.ReadFile(filepath.Join("..", "..", "testdata", "petstore_v1.json"))
	if err != nil {
		t.Fatalf("read petstore_v1.json: %v", err)
	}

	eq, err := differ.CheckEquivalence("petstore_v1.yaml", string(yamlBytes), "petstore_v1.json", string(jsonBytes))
	if err != nil {
		t.Fatalf("CheckEquivalence failed: %v", err)
	}
	if !eq.Equal || !eq.ExactHashMatch {
		t.Fatalf("expected YAML and JSON to be equivalent, got: %+v", eq)
	}
	if eq.BaseFormat != domain.FormatYAML || eq.TargetFormat != domain.FormatJSON {
		t.Fatalf("unexpected formats: base=%q target=%q", eq.BaseFormat, eq.TargetFormat)
	}
}

func TestCompareDetectsAddedRemovedAndModifiedEndpoints(t *testing.T) {
	baseYAML, err := os.ReadFile(filepath.Join("..", "..", "testdata", "petstore_v1.yaml"))
	if err != nil {
		t.Fatalf("read petstore_v1.yaml: %v", err)
	}

	targetYAML := `openapi: 3.0.3
info:
  title: Petstore Service API
  version: 1.1.0
paths:
  /pets:
    get:
      operationId: listPets
      summary: List pets with updated pagination
      deprecated: true
      parameters:
        - name: limit
          in: query
          required: false
          schema:
            type: integer
            format: int32
      responses:
        '200':
          description: A paged array of pets
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/Pet'
    post:
      operationId: createPet
      summary: Create a pet
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/NewPet'
      responses:
        '201':
          description: Pet created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Pet'
  /owners:
    get:
      operationId: listOwners
      summary: List pet owners
      responses:
        '200':
          description: Owners list
          content:
            application/json:
              schema:
                type: array
                items:
                  type: string
components:
  schemas:
    Pet:
      type: object
      required: [id, name]
      properties:
        id:
          type: string
        name:
          type: string
        tag:
          type: string
    NewPet:
      type: object
      required: [name]
      properties:
        name:
          type: string
        tag:
          type: string
`

	report, err := differ.Compare("petstore_v1.yaml", string(baseYAML), "petstore_v1_1.yaml", targetYAML)
	if err != nil {
		t.Fatalf("Compare failed: %v", err)
	}

	if report.Equivalence.Equal {
		t.Fatal("expected Equivalence.Equal=false for modified specification")
	}
	if report.Counts.AddedEndpoints != 1 {
		t.Fatalf("expected 1 added endpoint (GET /owners), got %d", report.Counts.AddedEndpoints)
	}
	if report.Counts.RemovedEndpoints != 1 {
		t.Fatalf("expected 1 removed endpoint (GET /pets/{petId}), got %d", report.Counts.RemovedEndpoints)
	}
	if report.Counts.ModifiedEndpoints != 1 {
		t.Fatalf("expected 1 modified endpoint (GET /pets), got %d (%+v)", report.Counts.ModifiedEndpoints, report.Endpoints)
	}
}

func TestCompareDetectsRequestResponseSchemaAndBreakingChanges(t *testing.T) {
	v1Bytes, err := os.ReadFile(filepath.Join("..", "..", "testdata", "petstore_v1.yaml"))
	if err != nil {
		t.Fatalf("read petstore_v1.yaml: %v", err)
	}
	v2Bytes, err := os.ReadFile(filepath.Join("..", "..", "testdata", "petstore_v2_breaking.yaml"))
	if err != nil {
		t.Fatalf("read petstore_v2_breaking.yaml: %v", err)
	}

	report, err := differ.Compare("petstore_v1.yaml", string(v1Bytes), "petstore_v2_breaking.yaml", string(v2Bytes))
	if err != nil {
		t.Fatalf("Compare failed: %v", err)
	}
	if !report.HasBreaking || report.Counts.BreakingChanges < 4 {
		t.Fatalf("expected multiple breaking changes, got count=%d report=%+v", report.Counts.BreakingChanges, report)
	}

	byEndpoint := make(map[string]domain.EndpointDiff)
	for _, ep := range report.Endpoints {
		byEndpoint[ep.Method+" "+ep.Path] = ep
	}

	getPets, ok := byEndpoint["GET /pets"]
	if !ok {
		t.Fatalf("expected GET /pets in diff endpoints, got %+v", report.Endpoints)
	}
	if !getPets.Breaking {
		t.Fatalf("expected GET /pets to be flagged breaking, got %+v", getPets)
	}

	foundParamBreaking := false
	foundParamOptionalNonBreaking := false
	foundRespRemovedBreaking := false
	foundRespTypeBreaking := false
	foundRespAddedNonBreaking := false

	for _, sc := range getPets.SchemaChanges {
		switch {
		case sc.Scope == "parameter" && sc.Target == "query.limit" && sc.Breaking:
			foundParamBreaking = true
		case sc.Scope == "parameter" && sc.Target == "query.cursor" && !sc.Breaking:
			foundParamOptionalNonBreaking = true
		case sc.Scope == "response" && sc.ChangeType == domain.ChangeRemoved && sc.Breaking:
			foundRespRemovedBreaking = true
		case sc.Scope == "response" && sc.ChangeType == domain.ChangeModified && sc.Breaking:
			foundRespTypeBreaking = true
		case sc.Scope == "response" && sc.ChangeType == domain.ChangeAdded && !sc.Breaking:
			foundRespAddedNonBreaking = true
		}
	}
	if !foundParamBreaking || !foundParamOptionalNonBreaking || !foundRespRemovedBreaking || !foundRespTypeBreaking || !foundRespAddedNonBreaking {
		t.Fatalf("missing expected GET /pets schema classifications: %+v", getPets.SchemaChanges)
	}

	postPets, ok := byEndpoint["POST /pets"]
	if !ok {
		t.Fatalf("expected POST /pets in diff endpoints, got %+v", report.Endpoints)
	}
	if !postPets.Breaking {
		t.Fatalf("expected POST /pets to be breaking due to new required request property 'species': %+v", postPets)
	}
}

func TestCompareHandlesRecursiveSchemasCycleSafely(t *testing.T) {
	specA := `openapi: 3.1.0
info:
  title: Tree API
  version: 1.0.0
paths:
  /nodes:
    get:
      operationId: getRoot
      responses:
        '200':
          description: OK
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/TreeNode'
components:
  schemas:
    TreeNode:
      type: object
      properties:
        label:
          type: string
        parent:
          $ref: '#/components/schemas/TreeNode'
`
	specB := `openapi: 3.1.0
info:
  title: Tree API
  version: 1.1.0
paths:
  /nodes:
    get:
      operationId: getRoot
      responses:
        '200':
          description: OK
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/TreeNode'
components:
  schemas:
    TreeNode:
      type: object
      properties:
        label:
          type: ["string", "null"]
        weight:
          type: integer
        parent:
          $ref: '#/components/schemas/TreeNode'
`
	report, err := differ.Compare("tree_v1.yaml", specA, "tree_v2.yaml", specB)
	if err != nil {
		t.Fatalf("recursive schema Compare failed: %v", err)
	}
	if report.Counts.ModifiedEndpoints != 1 {
		t.Fatalf("expected 1 modified endpoint on recursive schema update, got %+v", report)
	}
}
