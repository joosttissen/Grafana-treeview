# Ignition Historian Tag Tree Picker

**Plugin ID:** `joosttissen-grafanatreeview-panel`  
**Version:** 1.0.2  
**Type:** Panel plugin  
**Grafana requirement:** ≥ 12.3.0

A Grafana panel plugin that displays Ignition Historian tags as a collapsible, searchable tree. Users can multi-select tags; selections are written to a dashboard variable to drive time-series panels dynamically.

## Features

- Hierarchical tree view built from slash-delimited tag paths (e.g. `Site1/Boilers/Boiler1/FlowRate`)
- Collapsible folders with inline SVG folder/tag icons
- Multi-select checkboxes on leaf tags; optional folder select (selects all leaves beneath a folder)
- Live search — filters raw tag list, shows full paths as results
- Virtualized rendering via `react-window` — handles 10 000+ tags without lag
- Optional lazy loading: child nodes are fetched only when a folder is first expanded
- Writes selected tag paths to a named dashboard variable (supports `${var:sqlstring}`, `${var:regex}`, etc.)
- Configurable path delimiter, root folder filter, and default expand depth

## Data source

The panel expects a query that returns two fields (order does not matter):

| Field | Type | Description |
|-------|------|-------------|
| `id` | number/string | Unique tag identifier |
| `path` | string | Full hierarchical path, e.g. `Site1/Area/Tag` |

For Ignition Historian (PostgreSQL):

```sql
SELECT id, path FROM sqlth_te ORDER BY path;
```

Any datasource that returns these two columns works — TestData, PostgreSQL, MySQL, etc.

## Panel options

| Option | Default | Description |
|--------|---------|-------------|
| **Variable name** | `selected_tags` | Dashboard variable that receives the selected tag paths |
| **Path delimiter** | `/` | Character used to split paths into tree levels |
| **Root folder filter** | _(empty)_ | Optional path prefix — only matching tags are shown |
| **Default expand depth** | `1` | How many levels to expand automatically on load |
| **Enable folder select** | off | When on, clicking a folder checkbox selects all leaf tags beneath it |
| **Enable lazy loading** | off | When on, children are loaded on first expand (recommended for 10k+ tags) |

## Wiring selections to graph panels

The panel writes to a dashboard variable. Use `filterFieldsByName` transforms on your time-series panels to show only selected tags:

1. Create a hidden dashboard variable named `selected_tags` (type **Custom** or **Query**, multi-value, include all).
2. Add a **Filter fields by name** transform to your time-series panel with the regex pattern:

   ```
   [Tt]ime|${selected_tags:regex}
   ```

   - When nothing is selected the alternation is empty, so all series are shown.
   - When tags are selected only those series (and the time field) are kept.

Do **not** add a `Merge` transform before `filterFieldsByName` — it will break the time field.

## Getting started

### Development

```bash
# Install dependencies
npm install

# Build in watch mode (development)
npm run dev

# Production build
npm run build

# Unit tests
npm run test:ci

# Lint
npm run lint
```

### Run with Docker

```bash
# Start Grafana with the plugin mounted (uses docker-compose.yaml)
docker-compose up

# The plugin is served at http://localhost:3000
```

A sample provisioned dashboard is available at `provisioning/dashboards/ignition-demo.json` — it shows a tag tree on the left and two time-series panels on the right that filter based on the selection.

### E2E tests (Playwright)

```bash
npm run server   # spin up Grafana
npm run e2e      # run Playwright tests
```

## Signing and publishing

To distribute the plugin it must be signed with a Grafana Cloud API key.

1. Create a [Grafana Cloud account](https://grafana.com/signup).
2. Ensure the plugin ID prefix matches your account slug.
3. Create a Cloud API key with the `PluginPublisher` role and add it as the `GRAFANA_API_KEY` repository secret.
4. Push a version tag to trigger the release workflow:

   ```bash
   npm version patch   # or minor / major
   git push origin main --follow-tags
   ```

## References

- [`plugin.json` documentation](https://grafana.com/developers/plugin-tools/reference/plugin-json)
- [How to sign a plugin](https://grafana.com/developers/plugin-tools/publish-a-plugin/sign-a-plugin)
- [Grafana panel plugin examples](https://github.com/grafana/grafana-plugin-examples/tree/master/examples/panel-basic#readme)
