# OAS Guardian

A lightweight, offline-first desktop application built with **Go**, **Wails v2**, **React + TypeScript**, **Tailwind CSS**, and **SQLite** for managing, validating, comparing, and troubleshooting OpenAPI 3.0 & 3.1 specifications.

## Core Capabilities
- **Import & Syntax Check:** Import `.yaml`, `.yml`, and `.json` specifications via native file picker or drag-and-drop with line-accurate YAML/JSON error reporting.
- **OpenAPI 3.0 / 3.1 Validation & Codegen Diagnostics:** Validate structural compliance via `kin-openapi` and catch 5 common frontend TypeScript code-generation defects.
- **Semantic Comparison & Breaking Changes:** Detect added, removed, and modified endpoints, inspect request/response schema diffs, and flag breaking API changes.
- **YAML ↔ JSON Equivalence:** Verify whether a YAML file and a JSON file represent the exact same normalized specification.
- **Local SQLite Version History:** Full raw specification snapshots stored locally for instant re-inspection and comparison without Git.
- **Reports & Teams Announcements:** Export standalone HTML or Markdown diff reports and copy Microsoft Teams-ready change announcements.

## Developer Setup

Activate the repository Git hooks after cloning:

```bash
git config core.hooksPath .githooks
```

### Linux / Ubuntu 24.04 Native WebView Prerequisites

All core Go packages (`internal/...`) and the Vite frontend build with zero CGO or system headers. To compile the native Wails desktop window on Ubuntu 24.04+, ensure GTK3 and WebKit2GTK 4.1 development headers are installed:

```bash
sudo apt update && sudo apt install -y libgtk-3-dev libwebkit2gtk-4.1-dev
```

### Commands

```bash
# Run Go unit & integration tests (race detector + coverage)
go test ./internal/... -race -cover

# Build & typecheck React + TypeScript frontend
cd frontend && npm run build

# Run Wails desktop app in development mode (Ubuntu 24.04 uses webkit2_41)
$(go env GOPATH)/bin/wails dev -tags webkit2_41

# Build standalone production binary -> build/bin/oas-guardian
$(go env GOPATH)/bin/wails build -tags webkit2_41
```
