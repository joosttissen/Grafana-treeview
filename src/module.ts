import { PanelPlugin } from '@grafana/data';
import { TreePickerPanel } from './components/TreePickerPanel';
import { defaultOptions, TreePickerOptions } from './types';

export const plugin = new PanelPlugin<TreePickerOptions>(TreePickerPanel)
  .setDefaults(defaultOptions)
  .setPanelOptions((builder) => {
  return builder
    .addTextInput({
      path: 'variableName',
      name: 'Variable name',
      description: 'Dashboard variabele die de geselecteerde tag paths ontvangt',
      defaultValue: defaultOptions.variableName,
    })
    .addTextInput({
      path: 'delimiter',
      name: 'Path delimiter',
      description: 'Scheidingsteken om de boomstructuur op te bouwen',
      defaultValue: defaultOptions.delimiter,
    })
    .addTextInput({
      path: 'rootFilter',
      name: 'Root folder filter',
      description: 'Optionele path prefix voor filtering',
      defaultValue: defaultOptions.rootFilter,
    })
    .addNumberInput({
      path: 'defaultExpandDepth',
      name: 'Default expand depth',
      defaultValue: defaultOptions.defaultExpandDepth,
      settings: {
        min: 0,
        max: 12,
        integer: true,
      },
    })
    .addBooleanSwitch({
      path: 'enableFolderSelect',
      name: 'Enable folder select',
      description: 'Selecteert alle leaf tags onder een map',
      defaultValue: defaultOptions.enableFolderSelect,
    })
    .addBooleanSwitch({
      path: 'enableLazyLoad',
      name: 'Enable lazy loading',
      description: 'Laad child-nodes pas in wanneer een map wordt geopend (efficiënt bij 10k+ tags)',
      defaultValue: defaultOptions.enableLazyLoad,
    });
  });
