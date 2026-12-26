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

### Commands

```bash
# Run Go unit tests
go test ./... -v

# Build frontend
cd frontend && npm run build

# Run Wails desktop app in development mode (Ubuntu 24.04 uses webkit2_41)
wails dev -tags webkit2_41

# Build standalone production binary
wails build -tags webkit2_41
```
