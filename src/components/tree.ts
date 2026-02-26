import { FlatTreeNode, TreeNode } from '../types';

type TagRow = {
  path: string;
};

const splitSegments = (path: string, delimiter: string) =>
  path
    .split(delimiter)
    .map((segment) => segment.trim())
    .filter(Boolean);

const makeNodeId = (segments: string[]) => segments.join('/');

const sortTree = (node: TreeNode) => {
  node.children.forEach(sortTree);
  node.children.sort((left, right) => {
    if (left.isFolder !== right.isFolder) {
      return left.isFolder ? -1 : 1;
    }
    return left.name.localeCompare(right.name);
  });
};

export const buildTree = (rows: TagRow[], delimiter: string, rootFilter: string): TreeNode[] => {
  const roots: TreeNode[] = [];
  const index = new Map<string, TreeNode>();

  const filteredRows = rootFilter.trim().length === 0 ? rows : rows.filter((row) => row.path.startsWith(rootFilter));

  for (const row of filteredRows) {
    const segments = splitSegments(row.path, delimiter);
    if (segments.length === 0) {
      continue;
    }

    const seenSegments: string[] = [];

    for (let depth = 0; depth < segments.length; depth++) {
      const segment = segments[depth];
      seenSegments.push(segment);
      const nodeId = makeNodeId(seenSegments);
      const isLeaf = depth === segments.length - 1;

      let node = index.get(nodeId);

      if (!node) {
        node = {
          id: nodeId,
          name: segment,
          fullPath: seenSegments.join(delimiter),
          isFolder: !isLeaf,
          children: [],
          depth,
        };
        index.set(nodeId, node);

        if (depth === 0) {
          roots.push(node);
        } else {
          const parentId = makeNodeId(seenSegments.slice(0, -1));
          const parent = index.get(parentId);
          if (parent) {
            parent.children.push(node);
            parent.isFolder = true;
          }
        }
      } else if (!isLeaf) {
        node.isFolder = true;
      }
    }
  }

  roots.forEach(sortTree);
  roots.sort((left, right) => left.name.localeCompare(right.name));

  return roots;
};

export const flattenVisibleNodes = (roots: TreeNode[], expandedIds: Set<string>): FlatTreeNode[] => {
  const flattened: FlatTreeNode[] = [];

  const walk = (node: TreeNode) => {
    flattened.push({
      id: node.id,
      name: node.name,
      fullPath: node.fullPath,
      isFolder: node.isFolder,
      depth: node.depth,
      childCount: node.children.length,
    });

    if (!node.isFolder || !expandedIds.has(node.id)) {
      return;
    }

    node.children.forEach((child) => walk(child));
  };

  roots.forEach((root) => walk(root));
  return flattened;
};

export const defaultExpandedIds = (roots: TreeNode[], expandDepth: number): Set<string> => {
  const expanded = new Set<string>();

  const walk = (node: TreeNode) => {
    if (!node.isFolder) {
      return;
    }

    if (node.depth < expandDepth) {
      expanded.add(node.id);
      node.children.forEach(walk);
    }
  };

  roots.forEach(walk);
  return expanded;
};

export const leafPathsForNode = (roots: TreeNode[], nodeId: string): string[] => {
  const stack = [...roots];

  while (stack.length) {
    const current = stack.pop();
    if (!current) {
      continue;
    }

    if (current.id === nodeId) {
      const leaves: string[] = [];
      const collect = (node: TreeNode) => {
        if (!node.isFolder) {
          leaves.push(node.fullPath);
          return;
        }
        node.children.forEach(collect);
      };

      collect(current);
      return leaves;
    }

    stack.push(...current.children);
  }

  return [];
};
