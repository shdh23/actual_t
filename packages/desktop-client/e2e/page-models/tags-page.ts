import { Locator, Page } from '@playwright/test';

type NewTag ={
    tag_name: string;
    tag_color?: string;
    tag_description?: string;
}

export class TagsPage {
  readonly page: Page;
  readonly addNewTagButton: Locator;
  readonly creationRow: Locator;
  readonly addButton: Locator;
  readonly cancelButton: Locator;
  readonly table: Locator;
  readonly rows: Locator;
  readonly emptyState: Locator;

  readonly searchBox: Locator;
  readonly selectedTagsButton: Locator;
  readonly selectedTagsTooltip: Locator;
  readonly menuButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.addNewTagButton = page.getByRole('button', { name: 'Add New' });
    this.creationRow = page.getByTestId('new-tag');
    this.addButton = this.creationRow.getByTestId('add-button');
    this.cancelButton = this.creationRow.getByTestId('close-button');

    this.table = page.getByTestId('table');
    this.rows = this.table.getByTestId('row');
    this.emptyState = page.getByText('No Tags', { exact: true });

    this.searchBox = page.getByPlaceholder('Filter tags...');
    this.selectedTagsButton = page.getByTestId('selected-tags-select-button');
    this.selectedTagsTooltip = page.getByTestId('selected-tags-select-tooltip');
    this.menuButton = page.getByRole('button', { name: 'Menu' });
  }

async goto() {
    await this.page.goto('/tags');
    await this.addNewTagButton.waitFor();
  }

  async openCreationRow() {
    await this.addNewTagButton.click();
    await this.creationRow.waitFor();
  }

  async closeCreationRow() {
    if (await this.cancelButton.isVisible().catch(() => false)) {
      await this.cancelButton.click();
    }
  }

  private async _fillCell(cell: Locator, value: string) {
    await cell.click();
    const input = cell.getByRole('textbox');

    if (await input.inputValue()) {
      await input.selectText();
      await input.press('Delete');
    }
    if (value) {
      await input.pressSequentially(value);
    }
  }
 
  async fillNewTagName(name: string) {
    await this._fillCell(this.creationRow.getByTestId('tag'), name);
  }
 
  async fillNewTagDescription(description: string) {
    await this._fillCell(this.creationRow.getByTestId('description'), description);
  }
 
  isAddEnabled() {
    return this.addButton.isEnabled();
  }
 
  private async _clickOutside() {
    await this.page
      .getByText('User defined tags with color and description.')
      .click({ force: true });
  }

  private async _dismissColorPicker() {
    await this._clickOutside();
    await this.page.getByRole('dialog').waitFor({ state: 'hidden' });
  }

  async pickColorInCreationRow(hex: string) {
    const trigger = this.creationRow.getByRole('button', { name: /^#/ });
    await trigger.click();
    const dialog = this.page.getByRole('dialog');
    await dialog.getByPlaceholder('#RRGGBB').fill(hex);
    await this._dismissColorPicker();
  }

  async addNewTag({ tag_name, tag_description, tag_color }: NewTag) {
    await this.openCreationRow();
    await this.fillNewTagName(tag_name);
    if (tag_description) await this.fillNewTagDescription(tag_description);
    if (tag_color) await this.pickColorInCreationRow(tag_color);
    await this.addButton.click();
    await this.tagRow(tag_name).waitFor();
  }

  tagRow(name: string): Locator {
    return this.rows.filter({
      has: this.page.getByRole('button', { name: `#${name}`, exact: true }),
    });
  }

  async tagExists(name: string) {
    return (await this.tagRow(name).count()) > 0;
  }
 
  tagCount() {
    return this.rows.count();
  }
 
  descriptionCell(name: string): Locator {
    return this.tagRow(name).getByTestId('description');
  }

  tagColorButton(name: string): Locator {
    return this.tagRow(name).getByRole('button', {
      name: `#${name}`,
      exact: true,
    });
  }

  async getDescription(name: string) {
    return this.descriptionCell(name).innerText();
  }
 
  async editDescription(name: string, description: string) {
    await this._fillCell(this.descriptionCell(name), description);
    await this._clickOutside();
  }
  async editColor(name: string, hex: string) {
    const trigger = this.tagColorButton(name);
    await trigger.click();
    const dialog = this.page.getByRole('dialog');
    await dialog.getByPlaceholder('#RRGGBB').fill(hex);
    await this._dismissColorPicker();
  }

  async filter(text: string) {
    await this.searchBox.fill(text);
  }
 
  async clearFilter() {
    await this.searchBox.fill('');
  }

  async selectTag(name: string) {
    await this.tagRow(name).getByTestId('select').click();
  }

  async selectAll() {
    await this.page.getByTestId('select').first().click();
  }

  async deleteViaRowMenu(name: string) {
    await this.tagRow(name).click({ button: 'right' });
    await this.page.getByRole('button', { name: 'Delete' }).click();
  }

  async bulkDelete() {
    await this.selectedTagsButton.click();
    await this.selectedTagsTooltip
      .getByRole('button', { name: 'Delete' })
      .click();
  }

  async findExistingTags() {
    await this.menuButton.click();
    await this.page.getByRole('button', { name: 'Discover new tags' }).click();
  }

  async viewTransactions(name: string) {
    await this.tagRow(name).getByText('View Transactions').click();
  }
}