package main

import (
	"context"
	"embed"
	"log"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/runtime"

	"oas-guardian/internal/app"
)

//go:embed all:frontend/dist
var assets embed.FS

type wailsDialogAdapter struct{}

func (wailsDialogAdapter) OpenSpecFile(ctx context.Context) (string, error) {
	return runtime.OpenFileDialog(ctx, runtime.OpenDialogOptions{
		Title: "Select OpenAPI Specification",
		Filters: []runtime.FileFilter{
			{
				DisplayName: "OpenAPI Specifications (*.yaml, *.yml, *.json)",
				Pattern:     "*.yaml;*.yml;*.json",
			},
		},
	})
}

func (wailsDialogAdapter) SaveReportFile(ctx context.Context, defaultFilename, format string) (string, error) {
	filter := runtime.FileFilter{
		DisplayName: "Markdown Report (*.md)",
		Pattern:     "*.md",
	}
	if format == "html" {
		filter = runtime.FileFilter{
			DisplayName: "HTML Report (*.html)",
			Pattern:     "*.html",
		}
	}
	return runtime.SaveFileDialog(ctx, runtime.SaveDialogOptions{
		Title:           "Export Comparison Report",
		DefaultFilename: defaultFilename,
		Filters:         []runtime.FileFilter{filter},
	})
}

func (wailsDialogAdapter) SaveSpecFile(ctx context.Context, defaultFilename, format string) (string, error) {
	filter := runtime.FileFilter{
		DisplayName: "YAML OpenAPI Specification (*.yaml, *.yml)",
		Pattern:     "*.yaml;*.yml",
	}
	if format == "json" {
		filter = runtime.FileFilter{
			DisplayName: "JSON OpenAPI Specification (*.json)",
			Pattern:     "*.json",
		}
	}
	return runtime.SaveFileDialog(ctx, runtime.SaveDialogOptions{
		Title:           "Save OpenAPI Specification As",
		DefaultFilename: defaultFilename,
		Filters:         []runtime.FileFilter{filter},
	})
}

func main() {
	store, err := app.OpenDefaultStore()
	if err != nil {
		log.Fatalf("failed to initialize local SQLite database: %v", err)
	}

	application := app.NewApp(store, wailsDialogAdapter{})

	err = wails.Run(&options.App{
		Title:            "OAS Guardian",
		Width:            1440,
		Height:           900,
		MinWidth:         1024,
		MinHeight:        680,
		WindowStartState: options.Maximised,
		AssetServer: &assetserver.Options{
			Assets: assets,
		},
		BackgroundColour: &options.RGBA{R: 2, G: 6, B: 23, A: 1},
		OnStartup:        application.Startup,
		OnShutdown:       application.Shutdown,
		Bind: []interface{}{
			application,
		},
	})
	if err != nil {
		log.Fatalf("wails runtime error: %v", err)
	}
}
