import React, { useEffect, useMemo, useState } from 'react';
import { GrafanaTheme2, PanelProps } from '@grafana/data';
import { locationService } from '@grafana/runtime';
import { Checkbox, HorizontalGroup, Input, useStyles2 } from '@grafana/ui';
import { css } from '@emotion/css';
import { FixedSizeList as List, ListChildComponentProps } from 'react-window';
import { TreePickerOptions } from '../types';
import { buildTree, defaultExpandedIds, flattenVisibleNodes, leafPathsForNode } from './tree';

type Props = PanelProps<TreePickerOptions>;

type TagRow = {
  path: string;
};

const ROW_HEIGHT = 28;

const getStyles = (_theme: GrafanaTheme2) => ({
  wrapper: css({
    width: '100%',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    overflow: 'hidden',
  }),
  toolbar: css({
    flexShrink: 0,
  }),
  tree: css({
    flex: 1,
    overflow: 'hidden',
  }),
  row: css({
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '0 8px',
    height: ROW_HEIGHT,
    whiteSpace: 'nowrap',
  }),
  expander: css({
    width: 14,
    textAlign: 'center',
    cursor: 'pointer',
    userSelect: 'none',
  }),
  spacer: css({
    width: 14,
  }),
  labelWrap: css({
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  }),
  helper: css({
    fontSize: 12,
    opacity: 0.8,
  }),
});

export const TreePickerPanel: React.FC<Props> = ({ options, data, width, height }) => {
  const styles = useStyles2(getStyles);
  const [search, setSearch] = useState('');
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());

  const rows = useMemo<TagRow[]>(() => {
    const result: TagRow[] = [];

    for (const frame of data.series) {
      const pathField = frame.fields.find((field) => field.name.toLowerCase() === 'path');
      if (!pathField) {
        continue;
      }

      for (let index = 0; index < pathField.values.length; index++) {
        const path = String(pathField.values.get(index) ?? '').trim();
        if (path.length > 0) {
          result.push({ path });
        }
      }
    }

    return result;
  }, [data.series]);

  const tree = useMemo(() => {
    return buildTree(rows, options.delimiter || '/', options.rootFilter || '');
  }, [rows, options.delimiter, options.rootFilter]);

  const initialExpanded = useMemo(() => {
    return defaultExpandedIds(tree, options.defaultExpandDepth ?? 1);
  }, [tree, options.defaultExpandDepth]);

  const [expandedIds, setExpandedIds] = useState<Set<string>>(initialExpanded);

  useEffect(() => {
    setExpandedIds(initialExpanded);
  }, [initialExpanded]);

  const visibleNodes = useMemo(() => {
    const flattened = flattenVisibleNodes(tree, expandedIds);
    const searchTerm = search.trim().toLowerCase();

    if (searchTerm.length === 0) {
      return flattened;
    }

    return flattened.filter((node) => node.fullPath.toLowerCase().includes(searchTerm));
  }, [tree, expandedIds, search]);

  const variableName = (options.variableName || 'selected_tags').trim();

  useEffect(() => {
    if (variableName.length === 0) {
      return;
    }

    locationService.partial({
      [`var-${variableName}`]: [...selectedPaths].sort(),
    }, true);
  }, [selectedPaths, variableName]);

  const toggleExpanded = (nodeId: string) => {
    setExpandedIds((previous) => {
      const next = new Set(previous);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  };

  const toggleSelection = (nodeId: string, fullPath: string, isFolder: boolean, checked: boolean) => {
    setSelectedPaths((previous) => {
      const next = new Set(previous);
      const targets = isFolder && options.enableFolderSelect ? leafPathsForNode(tree, nodeId) : [fullPath];

      for (const path of targets) {
        if (checked) {
          next.add(path);
        } else {
          next.delete(path);
        }
      }

      return next;
    });
  };

  const Row = ({ index, style }: ListChildComponentProps) => {
    const node = visibleNodes[index];
    const isExpanded = expandedIds.has(node.id);
    const leafPaths = node.isFolder ? leafPathsForNode(tree, node.id) : [];
    const isChecked = node.isFolder
      ? leafPaths.length > 0 && leafPaths.every((path) => selectedPaths.has(path))
      : selectedPaths.has(node.fullPath);

    return (
      <div className={styles.row} style={{ ...style, paddingLeft: 8 + node.depth * 16 }}>
        {node.isFolder ? (
          <span className={styles.expander} onClick={() => toggleExpanded(node.id)} role="button" aria-label="expand">
            {isExpanded ? '▾' : '▸'}
          </span>
        ) : (
          <span className={styles.spacer} />
        )}
        <div className={styles.labelWrap}>
          <Checkbox
            value={isChecked}
            label={node.name}
            onChange={(event) => toggleSelection(node.id, node.fullPath, node.isFolder, event.currentTarget.checked)}
          />
        </div>
      </div>
    );
  };

  return (
    <div className={styles.wrapper} style={{ width, height }}>
      <HorizontalGroup className={styles.toolbar} justify="space-between" spacing="sm">
        <Input
          placeholder="Zoek tags..."
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
          width={40}
        />
        <span className={styles.helper}>{selectedPaths.size} geselecteerd</span>
      </HorizontalGroup>

      <div className={styles.tree}>
        <List
          height={Math.max(height - 64, 80)}
          width={Math.max(width - 2, 80)}
          itemCount={visibleNodes.length}
          itemSize={ROW_HEIGHT}
        >
          {Row}
        </List>
      </div>
    </div>
  );
};
