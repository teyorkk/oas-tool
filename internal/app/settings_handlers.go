package app

import "oas-guardian/internal/domain"

// ResetSettings restores default preferences in SQLite and returns the updated record.
func (a *App) ResetSettings() (domain.Settings, error) {
	defaults := domain.DefaultSettings()
	return a.SaveSettings(defaults)
}
