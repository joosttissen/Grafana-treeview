import { test, expect } from '@grafana/plugin-e2e';

test('should render tree picker panel shell', async ({
  gotoPanelEditPage,
  readProvisionedDashboard,
}) => {
  const dashboard = await readProvisionedDashboard({ fileName: 'dashboard.json' });
  const panelEditPage = await gotoPanelEditPage({ dashboard, id: '2' });
  await expect(panelEditPage.panel.locator.getByPlaceholder('Zoek tags...')).toBeVisible();
  await expect(panelEditPage.panel.locator).toContainText('0 geselecteerd');
});

test('should show panel specific options in editor', async ({
  panelEditPage,
}) => {
  await panelEditPage.setVisualization('Grafana-Treeview');
  const options = panelEditPage.getCustomOptions('Grafana-Treeview');
  await expect(options.getTextInput('Variable name')).toBeVisible();
  await expect(options.getTextInput('Path delimiter')).toBeVisible();
});
