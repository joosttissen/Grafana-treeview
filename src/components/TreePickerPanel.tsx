import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GrafanaTheme2, PanelProps } from '@grafana/data';
import { locationService } from '@grafana/runtime';
import { Checkbox, Input, useStyles2 } from '@grafana/ui';
import { css } from '@emotion/css';
import { FixedSizeList as List, ListChildComponentProps } from 'react-window';
import { FlatTreeNode, TreeNode, TreePickerOptions } from '../types';
import {
  buildRootsLazy,
  buildTree,
  defaultExpandedIds,
  flattenVisibleNodes,
  leafPathsForNode,
  leafPathsForNodeEager,
  loadChildrenLazy,
  setNodeChildren,
} from './tree';

type Props = PanelProps<TreePickerOptions>;

type TagRow = {
  path: string;
};

const ROW_HEIGHT = 28;

// ---------- Inline SVG icons (no dependency on Grafana icon names) ----------

const FolderIcon = ({ open }: { open: boolean }) => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    {open ? (
      <path d="M20 6h-8l-2-2H4c-1.11 0-2 .89-2 2v12c0 1.1.89 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.11-.9-2-2-2zm0 12H4V8h16v10z" />
    ) : (
      <path d="M10 4H4c-1.11 0-2 .89-2 2v12c0 1.1.89 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.11-.9-2-2-2h-8l-2-2z" />
    )}
  </svg>
);

const TagIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58.55 0 1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41 0-.55-.23-1.06-.59-1.42zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z" />
  </svg>
);

// ---------- Styles ----------

const getStyles = (theme: GrafanaTheme2) => ({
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
    gap: 4,
    padding: '0 8px',
    height: ROW_HEIGHT,
    whiteSpace: 'nowrap',
  }),
  expander: css({
    width: 20,
    height: 20,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    userSelect: 'none',
    flexShrink: 0,
    fontSize: 14,
    color: theme.colors.text.primary,
    borderRadius: 3,
    '&:hover': {
      background: theme.colors.action.hover,
    },
  }),
  spacer: css({
    width: 20,
    flexShrink: 0,
  }),
  folderIcon: css({
    display: 'flex',
    alignItems: 'center',
    flexShrink: 0,
    color: theme.colors.warning.main,
  }),
  tagIcon: css({
    display: 'flex',
    alignItems: 'center',
    flexShrink: 0,
    color: theme.colors.text.secondary,
  }),
  labelWrap: css({
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    flex: 1,
  }),
  helper: css({
    fontSize: 12,
    opacity: 0.8,
  }),
});

// ---------- Panel ----------

export const TreePickerPanel: React.FC<Props> = ({ options, data, width, height }) => {
  const styles = useStyles2(getStyles);
  const [search, setSearch] = useState('');
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [listHeight, setListHeight] = useState(height - 60);
  const didInitExpand = useRef(false);

  useEffect(() => {
    if (!toolbarRef.current) { return; }
    const toolbarH = toolbarRef.current.getBoundingClientRect().height;
    setListHeight(Math.max(height - toolbarH - 16, 40));
  }, [height, width]);

  // Lazy-load state
  const [lazyTree, setLazyTree] = useState<TreeNode[]>([]);
  const [loadedNodeIds, setLoadedNodeIds] = useState<Set<string>>(new Set());

  const delimiter = options.delimiter || '/';
  const rootFilter = options.rootFilter || '';

  // Parse rows – accept both "path" and "tagpath" column names (Ignition sqlth_te)
  const rows = useMemo<TagRow[]>(() => {
    const result: TagRow[] = [];
    for (const frame of data.series) {
      const pathField = frame.fields.find(
        (field) => field.name.toLowerCase() === 'path' || field.name.toLowerCase() === 'tagpath'
      );
      if (!pathField) {
        continue;
      }
      // In Grafana 10+ field.values is a plain array; support both plain array and legacy Vector
      const values: unknown[] = Array.isArray(pathField.values)
        ? (pathField.values as unknown[])
        : Array.from({ length: (pathField.values as { length: number }).length }, (_, i) =>
            (pathField.values as { get: (i: number) => unknown }).get(i)
          );
      for (const raw of values) {
        const path = String(raw ?? '').trim();
        if (path.length > 0) {
          result.push({ path });
        }
      }
    }
    return result;
  }, [data.series]);

  // Eager tree (full build, used when lazy loading is disabled)
  const eagerTree = useMemo(() => {
    if (options.enableLazyLoad) {
      return [];
    }
    return buildTree(rows, delimiter, rootFilter);
  }, [rows, delimiter, rootFilter, options.enableLazyLoad]);

  // Initialise / reset the lazy tree whenever rows or key options change
  useEffect(() => {
    if (!options.enableLazyLoad) {
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLazyTree(buildRootsLazy(rows, delimiter, rootFilter));
    setLoadedNodeIds(new Set());
    setExpandedIds(new Set());
  }, [rows, delimiter, rootFilter, options.enableLazyLoad]);

  const tree = options.enableLazyLoad ? lazyTree : eagerTree;

  // Auto-expand to defaultExpandDepth in eager mode – only on first load
  const initialExpanded = useMemo(() => {
    if (options.enableLazyLoad) {
      return new Set<string>();
    }
    return defaultExpandedIds(eagerTree, options.defaultExpandDepth ?? 1);
  }, [eagerTree, options.defaultExpandDepth, options.enableLazyLoad]);

  useEffect(() => {
    if (!options.enableLazyLoad && !didInitExpand.current && initialExpanded.size > 0) {
      didInitExpand.current = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setExpandedIds(initialExpanded);
    }
  }, [initialExpanded, options.enableLazyLoad]);

  const visibleNodes = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();
    if (searchTerm.length > 0) {
      // In both eager and lazy mode, search directly against raw rows so lazy
      // nodes that haven't been loaded yet are also found.
      // Show the full path as the label (flat list, depth 0) so results are readable.
      return rows
        .filter((row) => row.path.toLowerCase().includes(searchTerm))
        .map((row) => {
          const segments = row.path.split(delimiter);
          return {
            id: segments.join('/'),
            name: row.path,
            fullPath: row.path,
            isFolder: false,
            depth: 0,
            childCount: 0,
          } as FlatTreeNode;
        });
    }
    return flattenVisibleNodes(tree, expandedIds);
  }, [tree, expandedIds, search, rows, delimiter]);

  const variableName = (options.variableName || 'selected_tags').trim();

  useEffect(() => {
    if (variableName.length === 0) {
      return;
    }
    locationService.partial({ [`var-${variableName}`]: [...selectedPaths].sort() }, true);
  }, [selectedPaths, variableName]);

  // ---------- Event handlers ----------

  const toggleExpanded = (node: FlatTreeNode) => {
    const willExpand = !expandedIds.has(node.id);

    setExpandedIds((previous) => {
      const next = new Set(previous);
      if (next.has(node.id)) {
        next.delete(node.id);
      } else {
        next.add(node.id);
      }
      return next;
    });

    // Lazy-load children when a folder is opened for the first time
    if (willExpand && options.enableLazyLoad && !loadedNodeIds.has(node.id)) {
      const parentNode: TreeNode = {
        id: node.id,
        name: node.name,
        fullPath: node.fullPath,
        isFolder: node.isFolder,
        children: [],
        depth: node.depth,
      };
      const children = loadChildrenLazy(rows, parentNode, delimiter);
      setLazyTree((prev) => setNodeChildren(prev, node.id, children));
      setLoadedNodeIds((prev) => new Set([...prev, node.id]));
    }
  };

  const toggleSelection = (node: FlatTreeNode, checked: boolean) => {
    setSelectedPaths((previous) => {
      const next = new Set(previous);
      let targets: string[];

      if (node.isFolder && options.enableFolderSelect) {
        targets = options.enableLazyLoad
          ? leafPathsForNodeEager(rows, node.fullPath, delimiter)
          : leafPathsForNode(tree, node.id);
      } else {
        targets = [node.fullPath];
      }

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

  // ---------- Row renderer ----------

  const Row = ({ index, style }: ListChildComponentProps) => {
    const node = visibleNodes[index];
    const isExpanded = expandedIds.has(node.id);

    const isChecked = (() => {
      if (node.isFolder) {
        if (!options.enableFolderSelect) {
          return false;
        }
        const leafPaths = options.enableLazyLoad
          ? leafPathsForNodeEager(rows, node.fullPath, delimiter)
          : leafPathsForNode(tree, node.id);
        return leafPaths.length > 0 && leafPaths.every((p) => selectedPaths.has(p));
      }
      return selectedPaths.has(node.fullPath);
    })();

    return (
      <div className={styles.row} style={{ ...style, paddingLeft: 8 + node.depth * 16 }}>
        {/* Expand / collapse toggle */}
        {node.isFolder ? (
          <span
            className={styles.expander}
            onClick={() => toggleExpanded(node)}
            role="button"
            aria-label={isExpanded ? 'collapse' : 'expand'}
          >
            {isExpanded ? '▾' : '▸'}
          </span>
        ) : (
          <span className={styles.spacer} />
        )}

        {/* Folder / tag icon */}
        {node.isFolder ? (
          <span className={styles.folderIcon}>
            <FolderIcon open={isExpanded} />
          </span>
        ) : (
          <span className={styles.tagIcon}>
            <TagIcon />
          </span>
        )}

        {/* Checkbox + label */}
        <div className={styles.labelWrap}>
          {node.isFolder && !options.enableFolderSelect ? (
            <span
              style={{ cursor: 'pointer', userSelect: 'none' }}
              onClick={() => toggleExpanded(node)}
            >
              {node.name}
            </span>
          ) : (
            <Checkbox
              value={isChecked}
              label={node.name}
              onChange={(event) => toggleSelection(node, event.currentTarget.checked)}
            />
          )}
        </div>
      </div>
    );
  };

  // ---------- Render ----------

  return (
    <div className={styles.wrapper} style={{ width, height }}>
      <div ref={toolbarRef} className={styles.toolbar} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Input
          placeholder="Zoek tags..."
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
          width={40}
        />
        <span className={styles.helper}>{selectedPaths.size} geselecteerd</span>
      </div>

      <div className={styles.tree}>
        <List
          height={listHeight}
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
