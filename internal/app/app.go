package app

import (
	"context"
	"fmt"

	"oas-guardian/internal/domain"
	"oas-guardian/internal/storage"
)

// DialogProvider abstracts native desktop file dialogs so internal/app stays pure Go and headless-testable.
type DialogProvider interface {
	OpenSpecFile(ctx context.Context) (string, error)
	SaveReportFile(ctx context.Context, defaultFilename, format string) (string, error)
	SaveSpecFile(ctx context.Context, defaultFilename, format string) (string, error)
}

// App is the Wails-bound backend controller that delegates to domain packages.
type App struct {
	ctx      context.Context
	store    *storage.Store
	history  *storage.HistoryRepo
	settings *storage.SettingsRepo
	dialogs  DialogProvider
}

// NewApp creates an App backed by store and an optional native DialogProvider.
func NewApp(store *storage.Store, dialogs DialogProvider) *App {
	return &App{
		ctx:      context.Background(),
		store:    store,
		history:  storage.NewHistoryRepo(store),
		settings: storage.NewSettingsRepo(store),
		dialogs:  dialogs,
	}
}

// OpenDefaultStore opens the user's local SQLite database at the OS config path.
func OpenDefaultStore() (*storage.Store, error) {
	dbPath, err := storage.DefaultDBPath()
	if err != nil {
		return nil, err
	}
	return storage.Open(dbPath)
}

// Startup is invoked by Wails when the desktop window initializes.
func (a *App) Startup(ctx context.Context) {
	a.ctx = ctx
}

// Shutdown is invoked by Wails when the application exits.
func (a *App) Shutdown(_ context.Context) {
	if a.store != nil {
		_ = a.store.Close()
	}
}

// Context returns the active Wails runtime context.
func (a *App) Context() context.Context {
	if a.ctx == nil {
		return context.Background()
	}
	return a.ctx
}

// GetAppInfo returns basic build and storage metadata for the UI shell.
func (a *App) GetAppInfo() map[string]string {
	dbPath := ""
	if a.store != nil {
		dbPath = a.store.Path()
	}
	return map[string]string{
		"name":         "OAS Guardian",
		"version":      "0.1.0",
		"mode":         "local-offline",
		"databasePath": dbPath,
	}
}

// GetSettings returns the current user preferences.
func (a *App) GetSettings() (domain.Settings, error) {
	if a.settings == nil {
		return domain.DefaultSettings(), fmt.Errorf("settings repository not initialized")
	}
	return a.settings.Get()
}

// SaveSettings persists updated user preferences and returns the normalized record.
func (a *App) SaveSettings(s domain.Settings) (domain.Settings, error) {
	if a.settings == nil {
		return domain.DefaultSettings(), fmt.Errorf("settings repository not initialized")
	}
	if err := a.settings.Save(s); err != nil {
		return domain.Settings{}, err
	}
	return a.settings.Get()
}
