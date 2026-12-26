package storage

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"

	"oas-guardian/internal/domain"
)

const settingsRowKey = "preferences_v1"

// SettingsRepo persists user preferences in SQLite.
type SettingsRepo struct {
	store *Store
}

// NewSettingsRepo constructs a SettingsRepo backed by store.
func NewSettingsRepo(store *Store) *SettingsRepo {
	return &SettingsRepo{store: store}
}

// Get loads persisted user settings or returns DefaultSettings() when none have been saved yet.
func (r *SettingsRepo) Get() (domain.Settings, error) {
	defaults := domain.DefaultSettings()
	defaults.DatabasePath = r.store.Path()

	var raw string
	err := r.store.db.QueryRow(`SELECT value FROM app_settings WHERE key = ?;`, settingsRowKey).Scan(&raw)
	if errors.Is(err, sql.ErrNoRows) {
		return defaults, nil
	}
	if err != nil {
		return defaults, fmt.Errorf("load settings: %w", err)
	}

	loaded := defaults
	if err := json.Unmarshal([]byte(raw), &loaded); err != nil {
		return defaults, fmt.Errorf("decode settings: %w", err)
	}
	if loaded.Theme != "light" && loaded.Theme != "dark" {
		loaded.Theme = "dark"
	}
	loaded.DatabasePath = r.store.Path()
	return loaded, nil
}

// Save stores user preferences atomically in SQLite.
func (r *SettingsRepo) Save(s domain.Settings) error {
	if s.Theme != "light" && s.Theme != "dark" {
		s.Theme = "dark"
	}
	// Do not persist runtime-derived DatabasePath inside the JSON blob.
	s.DatabasePath = ""

	payload, err := json.Marshal(s)
	if err != nil {
		return fmt.Errorf("encode settings: %w", err)
	}

	_, err = r.store.db.Exec(
		`INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);`,
		settingsRowKey,
		string(payload),
	)
	if err != nil {
		return fmt.Errorf("save settings: %w", err)
	}
	return nil
}
