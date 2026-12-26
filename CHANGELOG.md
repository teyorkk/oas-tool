# Changelog

All notable changes to **OAS Guardian** are documented in this file.
This project adheres to [Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-12-27

### Added
- **Local OpenAPI Import & Syntax Validation:** Native file picker, drag-and-drop, and raw YAML/JSON input supporting OpenAPI 3.0.x and 3.1.x with line-accurate YAML and JSON syntax error reporting.
- **OpenAPI Compliance & Frontend Codegen Diagnostics:** Structural OpenAPI validation via `kin-openapi` plus 5 configurable frontend code-generation checks (missing/colliding `operationId`, inline anonymous object schemas, missing `2xx` response schemas, untyped bare `object` schemas, and duplicate parameter names across locations).
- **Semantic Comparison & Breaking-Change Detection:** Endpoint-level and recursive cycle-safe parameter, request body, and response schema comparison classifying breaking API changes across OpenAPI 3.0 and 3.1 type definitions.
- **YAML ↔ JSON Equivalence Verification:** Deterministic canonical JSON normalization and SHA-256 hashing to verify whether a YAML specification and a JSON specification represent the exact same API contract.
- **Offline SQLite Version History:** Pure-Go embedded SQLite persistence (`modernc.org/sqlite`) storing full raw specification snapshots and validation summaries locally without requiring Git.
- **Exportable Reports & Teams Announcements:** Standalone XSS-safe HTML and Markdown comparison report exporters alongside one-click copyable Microsoft Teams change announcements.
- **Desktop UI & Future Enterprise Ports:** Minimal dark/light themed React + TypeScript + Tailwind CSS desktop interface (`Dashboard`, `Compare Specifications`, `Validate Specification`, `Version History`, `Settings`) and Go extension interfaces for future SharePoint (`SpecSourceProvider`) and Microsoft Teams (`AnnouncementPublisher`) connectors.
