Grafana Plugin Requirements – Ignition Historian Tag Tree Picker

Plugin Type

Grafana Panel Plugin

React + TypeScript

Grafana v9+

Purpose

Display Ignition Historian tags as a hierarchical tree

Allow users to select multiple tags

Write selections to a Grafana dashboard variable

Drive time-series panels dynamically

Data Source

Grafana PostgreSQL data source

Ignition tables:

sqlth_te (id, path, engunit?)

sqlth_1_data (used by panels, not plugin)

Tag Discovery Query

SELECT id, path FROM sqlth_te ORDER BY path;

Core Features

Tree view parsed from path using /

Collapsible folders

Multi-select (checkboxes)

Search/filter

Optional folder-select

Variable Integration

Writes selected tag paths to a variable (multi-value)

SQL-safe output (${var:sqlstring})

Triggers dashboard refresh on change

Performance

Supports 10k+ tags

Virtualized tree rendering

Cached tag list

Optional lazy loading

Panel Configuration

Variable name to update

Path delimiter (default /)

Root folder filter (optional)

Default expand depth
