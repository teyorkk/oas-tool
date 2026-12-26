package report

import (
	"bytes"
	"html/template"
	"strings"

	"oas-guardian/internal/domain"
)

const standaloneHTMLTemplate = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>OpenAPI Comparison Report — {{ .Target.Title }}</title>
  <style>
    :root { color-scheme: light dark; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      max-width: 1040px;
      margin: 0 auto;
      padding: 32px 20px;
      line-height: 1.5;
      color: #0f172a;
      background: #f8fafc;
    }
    @media (prefers-color-scheme: dark) {
      body { color: #f1f5f9; background: #020617; }
      .card { background: #0f172a !important; border-color: #1e293b !important; }
      th { background: #020617 !important; color: #94a3b8 !important; }
      td, th { border-color: #1e293b !important; }
      code { background: #1e293b !important; color: #e2e8f0 !important; }
    }
    h1 { font-size: 1.5rem; margin: 0 0 8px; }
    h2 { font-size: 1.1rem; margin: 24px 0 12px; }
    .meta { font-size: 0.85rem; color: #64748b; margin-bottom: 20px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 24px; }
    .card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; margin-bottom: 14px; }
    .kpi-label { font-size: 0.75rem; color: #64748b; display: block; }
    .kpi-val { font-size: 1.35rem; font-weight: 700; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 0.72rem; font-weight: 600; text-transform: uppercase; margin-right: 6px; }
    .badge-breaking { background: #e11d48; color: #ffffff; }
    .badge-added { background: #dcfce7; color: #166534; }
    .badge-removed { background: #ffe4e6; color: #9f1239; }
    .badge-modified { background: #fef3c7; color: #92400e; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.84rem; background: #f1f5f9; padding: 2px 6px; border-radius: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 0.82rem; }
    th, td { border: 1px solid #e2e8f0; padding: 8px 10px; text-align: left; vertical-align: top; }
    th { background: #f8fafc; font-weight: 600; color: #475569; }
  </style>
</head>
<body>
  <h1>OpenAPI Comparison Report</h1>
  <div class="meta">
    <div><strong>Base:</strong> {{ .Base.Title }} ({{ formatVer .Base.Version }}) — <code>{{ .Base.FileName }}</code></div>
    <div><strong>Target:</strong> {{ .Target.Title }} ({{ formatVer .Target.Version }}) — <code>{{ .Target.FileName }}</code></div>
    <div><strong>Generated:</strong> {{ .GeneratedAt }}</div>
  </div>

  <div class="grid">
    <div class="card"><span class="kpi-label">Breaking Changes</span><span class="kpi-val">{{ .Counts.BreakingChanges }}</span></div>
    <div class="card"><span class="kpi-label">Added Endpoints</span><span class="kpi-val">{{ .Counts.AddedEndpoints }}</span></div>
    <div class="card"><span class="kpi-label">Modified Endpoints</span><span class="kpi-val">{{ .Counts.ModifiedEndpoints }}</span></div>
    <div class="card"><span class="kpi-label">Removed Endpoints</span><span class="kpi-val">{{ .Counts.RemovedEndpoints }}</span></div>
    <div class="card"><span class="kpi-label">Schema Diffs</span><span class="kpi-val">{{ .Counts.SchemaChanges }}</span></div>
  </div>

  <h2>Endpoint Changes</h2>
  {{ if eq (len .Endpoints) 0 }}
    <div class="card">No endpoint or schema differences detected.</div>
  {{ else }}
    {{ range .Endpoints }}
      <div class="card">
        <div>
          {{ if .Breaking }}<span class="badge badge-breaking">Breaking</span>{{ end }}
          <span class="badge badge-{{ .ChangeType }}">{{ .ChangeType }}</span>
          <code>{{ .Method }} {{ .Path }}</code>
          {{ if .OperationID }}<span>(<code>{{ .OperationID }}</code>)</span>{{ end }}
        </div>

        {{ if .BreakingReasons }}
          <ul>
            {{ range .BreakingReasons }}<li><strong>Breaking:</strong> {{ . }}</li>{{ end }}
          </ul>
        {{ end }}

        {{ if .Notes }}
          <ul>
            {{ range .Notes }}<li>{{ . }}</li>{{ end }}
          </ul>
        {{ end }}

        {{ if .SchemaChanges }}
          <table>
            <thead>
              <tr>
                <th>Scope</th>
                <th>Field / Target</th>
                <th>Base (Before)</th>
                <th>Target (After)</th>
                <th>Breaking</th>
                <th>Reason</th>
              </tr>
            </thead>
            <tbody>
              {{ range .SchemaChanges }}
                <tr>
                  <td>{{ .Scope }}</td>
                  <td><code>{{ .Target }}</code></td>
                  <td>{{ orDash .Before }}</td>
                  <td>{{ orDash .After }}</td>
                  <td>{{ if .Breaking }}Yes{{ else }}No{{ end }}</td>
                  <td>{{ .Reason }}</td>
                </tr>
              {{ end }}
            </tbody>
          </table>
        {{ end }}
      </div>
    {{ end }}
  {{ end }}
</body>
</html>
`

var parsedHTMLReportTpl = template.Must(
	template.New("diff_report").Funcs(template.FuncMap{
		"formatVer": formatVer,
		"orDash":    orDash,
		"upper":     strings.ToUpper,
	}).Parse(standaloneHTMLTemplate),
)

// GenerateHTML renders a standalone, XSS-safe HTML comparison report.
func GenerateHTML(diff domain.DiffReport) (string, error) {
	var buf bytes.Buffer
	if err := parsedHTMLReportTpl.Execute(&buf, diff); err != nil {
		return "", err
	}
	return buf.String(), nil
}
