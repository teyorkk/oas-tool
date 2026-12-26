package storage

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"

	"oas-guardian/internal/domain"
)

// ErrNotFound is returned when a requested snapshot ID does not exist.
var ErrNotFound = errors.New("specification snapshot not found")

// HistoryRepo manages persisted OpenAPI specification snapshots in SQLite.
type HistoryRepo struct {
	store *Store
}

// NewHistoryRepo creates a HistoryRepo backed by store.
func NewHistoryRepo(store *Store) *HistoryRepo {
	return &HistoryRepo{store: store}
}

// Save inserts or replaces a specification snapshot including its full raw content.
func (r *HistoryRepo) Save(snap domain.SpecSnapshot) error {
	issues := snap.Issues
	if issues == nil {
		issues = []domain.Issue{}
	}
	issuesBytes, err := json.Marshal(issues)
	if err != nil {
		return fmt.Errorf("marshal snapshot issues: %w", err)
	}

	validInt := 0
	if snap.Summary.Valid {
		validInt = 1
	}

	const q = `
INSERT OR REPLACE INTO spec_snapshots (
	id, title, version, openapi_version, format, file_name, file_path,
	canonical_hash, endpoint_count, valid, error_count, warning_count, info_count,
	raw_content, issues_json, created_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
`
	_, err = r.store.db.Exec(
		q,
		snap.Summary.ID,
		snap.Summary.Title,
		snap.Summary.Version,
		snap.Summary.OpenAPIVersion,
		string(snap.Summary.Format),
		snap.Summary.FileName,
		snap.Summary.FilePath,
		snap.Summary.CanonicalHash,
		snap.Summary.EndpointCount,
		validInt,
		snap.Summary.ErrorCount,
		snap.Summary.WarningCount,
		snap.Summary.InfoCount,
		snap.RawContent,
		string(issuesBytes),
		snap.Summary.CreatedAt,
	)
	if err != nil {
		return fmt.Errorf("save snapshot %q: %w", snap.Summary.ID, err)
	}
	return nil
}

// List returns metadata summaries ordered newest-first without loading raw specification bodies.
func (r *HistoryRepo) List() ([]domain.SpecSummary, error) {
	const q = `
SELECT
	id, title, version, openapi_version, format, file_name, file_path,
	canonical_hash, endpoint_count, valid, error_count, warning_count, info_count, created_at
FROM spec_snapshots
ORDER BY created_at DESC, rowid DESC;
`
	rows, err := r.store.db.Query(q)
	if err != nil {
		return nil, fmt.Errorf("query snapshot history: %w", err)
	}
	defer rows.Close()

	results := make([]domain.SpecSummary, 0)
	for rows.Next() {
		var s domain.SpecSummary
		var formatStr string
		var validInt int
		if err := rows.Scan(
			&s.ID,
			&s.Title,
			&s.Version,
			&s.OpenAPIVersion,
			&formatStr,
			&s.FileName,
			&s.FilePath,
			&s.CanonicalHash,
			&s.EndpointCount,
			&validInt,
			&s.ErrorCount,
			&s.WarningCount,
			&s.InfoCount,
			&s.CreatedAt,
		); err != nil {
			return nil, fmt.Errorf("scan snapshot summary: %w", err)
		}
		s.Format = domain.SpecFormat(formatStr)
		s.Valid = validInt == 1
		results = append(results, s)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate snapshot history: %w", err)
	}
	return results, nil
}

// GetByID fetches a full snapshot including RawContent and saved diagnostic issues.
func (r *HistoryRepo) GetByID(id string) (domain.SpecSnapshot, error) {
	const q = `
SELECT
	id, title, version, openapi_version, format, file_name, file_path,
	canonical_hash, endpoint_count, valid, error_count, warning_count, info_count,
	raw_content, issues_json, created_at
FROM spec_snapshots
WHERE id = ?;
`
	var snap domain.SpecSnapshot
	var formatStr string
	var validInt int
	var issuesJSON string

	err := r.store.db.QueryRow(q, id).Scan(
		&snap.Summary.ID,
		&snap.Summary.Title,
		&snap.Summary.Version,
		&snap.Summary.OpenAPIVersion,
		&formatStr,
		&snap.Summary.FileName,
		&snap.Summary.FilePath,
		&snap.Summary.CanonicalHash,
		&snap.Summary.EndpointCount,
		&validInt,
		&snap.Summary.ErrorCount,
		&snap.Summary.WarningCount,
		&snap.Summary.InfoCount,
		&snap.RawContent,
		&issuesJSON,
		&snap.Summary.CreatedAt,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return domain.SpecSnapshot{}, ErrNotFound
	}
	if err != nil {
		return domain.SpecSnapshot{}, fmt.Errorf("get snapshot %q: %w", id, err)
	}

	snap.Summary.Format = domain.SpecFormat(formatStr)
	snap.Summary.Valid = validInt == 1
	snap.Issues = make([]domain.Issue, 0)
	if issuesJSON != "" {
		if err := json.Unmarshal([]byte(issuesJSON), &snap.Issues); err != nil {
			return domain.SpecSnapshot{}, fmt.Errorf("unmarshal snapshot issues: %w", err)
		}
	}
	return snap, nil
}

// Delete removes a snapshot by ID.
func (r *HistoryRepo) Delete(id string) error {
	res, err := r.store.db.Exec(`DELETE FROM spec_snapshots WHERE id = ?;`, id)
	if err != nil {
		return fmt.Errorf("delete snapshot %q: %w", id, err)
	}
	n, err := res.RowsAffected()
	if err == nil && n == 0 {
		return ErrNotFound
	}
	return nil
}

// ClearAll removes all persisted specification snapshots and reclaims SQLite space.
func (r *HistoryRepo) ClearAll() (int64, error) {
	res, err := r.store.db.Exec(`DELETE FROM spec_snapshots;`)
	if err != nil {
		return 0, fmt.Errorf("clear snapshot history: %w", err)
	}
	deleted, _ := res.RowsAffected()
	r.store.Vacuum()
	return deleted, nil
}
