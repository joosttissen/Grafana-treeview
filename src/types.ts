export interface TreeNode {
  id: string;
  name: string;
  fullPath: string;
  isFolder: boolean;
  children: TreeNode[];
  depth: number;
}

export interface FlatTreeNode {
  id: string;
  name: string;
  fullPath: string;
  isFolder: boolean;
  depth: number;
  childCount: number;
}

export interface TreePickerOptions {
  variableName: string;
  delimiter: string;
  rootFilter: string;
  defaultExpandDepth: number;
  enableFolderSelect: boolean;
  enableLazyLoad: boolean;
}

export const defaultOptions: TreePickerOptions = {
  variableName: 'selected_tags',
  delimiter: '/',
  rootFilter: '',
  defaultExpandDepth: 1,
  enableFolderSelect: false,
  enableLazyLoad: false,
};
