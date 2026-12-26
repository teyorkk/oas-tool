package storage

import (
	"database/sql"
	"fmt"
	"os"
	"path/filepath"

	_ "modernc.org/sqlite"

	"oas-guardian/internal/domain"
)

// Store wraps a local SQLite connection and its resolved path.
type Store struct {
	db   *sql.DB
	path string
}

// DefaultDBPath returns the OS-specific user config path for OAS Guardian's SQLite database.
func DefaultDBPath() (string, error) {
	cfgDir, err := os.UserConfigDir()
	if err != nil || cfgDir == "" {
		home, herr := os.UserHomeDir()
		if herr != nil {
			return "", fmt.Errorf("resolve user directory: %w", err)
		}
		cfgDir = filepath.Join(home, ".config")
	}
	return filepath.Join(cfgDir, "oas-guardian", "history.db"), nil
}

// Open opens (or creates) a SQLite database at path (or ":memory:") and runs schema migrations.
func Open(path string) (*Store, error) {
	if path != ":memory:" {
		if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
			return nil, fmt.Errorf("create storage directory: %w", err)
		}
	}

	db, err := sql.Open("sqlite", path)
	if err != nil {
		return nil, fmt.Errorf("open sqlite %q: %w", path, err)
	}

	// Single connection guarantees `:memory:` tests share schema and avoids SQLITE_BUSY contention.
	db.SetMaxOpenConns(1)

	store := &Store{db: db, path: path}
	if err := store.migrate(); err != nil {
		_ = db.Close()
		return nil, err
	}
	return store, nil
}

// Path returns the filesystem path (or ":memory:") backing this Store.
func (s *Store) Path() string {
	return s.path
}

// Stats reports the current snapshot count and on-disk SQLite file size.
func (s *Store) Stats() (domain.StorageStats, error) {
	stats := domain.StorageStats{
		DatabasePath: s.path,
	}
	if err := s.db.QueryRow(`SELECT COUNT(*) FROM spec_snapshots;`).Scan(&stats.SnapshotCount); err != nil {
		return stats, fmt.Errorf("count snapshots: %w", err)
	}
	if s.path != "" && s.path != ":memory:" {
		if info, err := os.Stat(s.path); err == nil {
			stats.SizeBytes = info.Size()
		}
	}
	return stats, nil
}

// Vacuum reclaims freed SQLite disk pages after bulk deletes.
func (s *Store) Vacuum() {
	_, _ = s.db.Exec(`VACUUM;`)
}

// Close closes the underlying SQLite connection.
func (s *Store) Close() error {
	if s == nil || s.db == nil {
		return nil
	}
	return s.db.Close()
}

func (s *Store) migrate() error {
	const ddl = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS spec_snapshots (
	id               TEXT PRIMARY KEY,
	title            TEXT NOT NULL,
	version          TEXT NOT NULL,
	openapi_version  TEXT NOT NULL,
	format           TEXT NOT NULL,
	file_name        TEXT NOT NULL,
	file_path        TEXT NOT NULL DEFAULT '',
	canonical_hash   TEXT NOT NULL,
	endpoint_count   INTEGER NOT NULL DEFAULT 0,
	valid            INTEGER NOT NULL DEFAULT 0,
	error_count      INTEGER NOT NULL DEFAULT 0,
	warning_count    INTEGER NOT NULL DEFAULT 0,
	info_count       INTEGER NOT NULL DEFAULT 0,
	raw_content      TEXT NOT NULL,
	issues_json      TEXT NOT NULL DEFAULT '[]',
	created_at       TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_spec_snapshots_created_at ON spec_snapshots(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_spec_snapshots_hash ON spec_snapshots(canonical_hash);

CREATE TABLE IF NOT EXISTS app_settings (
	key   TEXT PRIMARY KEY,
	value TEXT NOT NULL
);
`
	if _, err := s.db.Exec(ddl); err != nil {
		return fmt.Errorf("migrate sqlite schema: %w", err)
	}
	return nil
}
