import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { AccountPage } from './page-models/account-page';
import { ConfigurationPage } from './page-models/configuration-page';
import { Navigation } from './page-models/navigation';
import { TagsPage } from './page-models/tags-page';

let page: Page;
let navigation: Navigation;
let configurationPage: ConfigurationPage;
let tagsPage: TagsPage;

test.beforeEach(async ({ browser }) => {
    page = await browser.newPage();
    navigation = new Navigation(page);
    configurationPage = new ConfigurationPage(page);

    await page.goto('/');
    await configurationPage.createTestFile();

    tagsPage = new TagsPage(page);
    await tagsPage.goto();
});

test.afterEach(async () => {
    await page?.close();
});

async function addTaggedTransaction(accountName: string, note: string) {
    const account = await navigation.goToAccountPage(accountName);
    await account.createSingleTransaction({
        payee: 'Tag Payee',
        notes: note,
        category: 'Food',
        debit: '10.00',
    });
}

test.describe('Create tags', () => {
    test('TC01 - Clicking "Add New" displays an editable tag row', async () => {
        await tagsPage.openCreationRow();
        await expect(tagsPage.creationRow).toBeVisible();
        await expect(tagsPage.creationRow.getByTestId('tag')).toBeVisible();
        await expect(tagsPage.creationRow.getByTestId('description')).toBeVisible();
        await expect(tagsPage.addButton).toBeVisible();
        await tagsPage.closeCreationRow();
    });

    test('TC02 - Verify tag name is required', async () => {
        await tagsPage.openCreationRow();
        await expect(tagsPage.addButton).toBeDisabled();
        await tagsPage.closeCreationRow();
    });

    test('TC03 - Create tag with description', async () => {
        await tagsPage.addNewTag({
            tag_name: 'TestTag',
            tag_description: 'This is a test tag',
        });
        await expect(tagsPage.tagRow('TestTag')).toBeVisible();
        await expect(tagsPage.descriptionCell('TestTag')).toHaveText(
            'This is a test tag',
        );
    });

    test('TC04 - Create tag with selected color', async () => {
        await tagsPage.addNewTag({
            tag_name: 'TestTag',
            tag_color: '#FF6666',
        });
        await expect(tagsPage.tagRow('TestTag')).toBeVisible();
        await page.mouse.move(0, 0);
        await expect(tagsPage.tagColorButton('TestTag')).toHaveCSS(
            'background-color',
            'rgb(255, 102, 102)',
        );
    });

    test('TC05 - Create tag with name only (description optional, default color)', async () => {
        await tagsPage.addNewTag({
            tag_name: 'TestTag',
        });
        await expect(tagsPage.tagRow('TestTag')).toBeVisible();
        const backgroundColor = await tagsPage
            .tagColorButton('TestTag')
            .evaluate(el => getComputedStyle(el).backgroundColor);
        expect(backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    });

    test('TC06 - Create tag with numbers', async () => {
        await tagsPage.addNewTag({
            tag_name: 'Travel2026',
        });
        await expect(tagsPage.tagRow('Travel2026')).toBeVisible();
    });

    test('TC07 - Create tag with special characters', async () => {
        await tagsPage.addNewTag({
            tag_name: 'Travel-2026.test',
        });
        await expect(tagsPage.tagRow('Travel-2026.test')).toBeVisible();

        // A name containing '#' keeps the Add button disabled.
        await tagsPage.openCreationRow();
        await tagsPage.fillNewTagName('Bad#Tag');
        await expect(tagsPage.addButton).toBeDisabled();

        // Whitespace is stripped as it is typed.
        await tagsPage.fillNewTagName('Tra vel');
        await expect(
            tagsPage.creationRow.getByTestId('tag').getByRole('textbox'),
        ).toHaveValue('Travel');
        await tagsPage.closeCreationRow();
    });

    test('TC08 - Create tag with a long name', async () => {
        const longName = 'A'.repeat(60);
        await tagsPage.addNewTag({
            tag_name: longName,
        });
        await expect(tagsPage.tagRow(longName)).toBeVisible();
    });
});

test.describe('Edit tags', () => {
    test('TC09 - Edit tag description', async () => {
        await tagsPage.addNewTag({
            tag_name: 'TestTag',
            tag_description: 'Original description',
        });
        await tagsPage.editDescription('TestTag', 'Updated description');
        await expect(tagsPage.descriptionCell('TestTag')).toHaveText(
            'Updated description',
        );
    });

    test('TC10 - Edit tag color', async () => {
        await tagsPage.addNewTag({
            tag_name: 'TestTag',
        });
        await tagsPage.editColor('TestTag', '#FF6666');
        await page.mouse.move(0, 0);
        await expect(tagsPage.tagColorButton('TestTag')).toHaveCSS(
            'background-color',
            'rgb(255, 102, 102)',
        );
    });

    test('TC11 - Edit tag description to blank', async () => {
        await tagsPage.addNewTag({
            tag_name: 'TestTag',
            tag_description: 'Some description',
        });
        await tagsPage.editDescription('TestTag', '');
        await expect(tagsPage.descriptionCell('TestTag')).toHaveText(
            'No description',
        );
    });
});

test.describe('Duplicate tags', () => {
    test('TC12 - Duplicate tag is not allowed', async () => {
        await tagsPage.addNewTag({
            tag_name: 'Travel',
        });
        await tagsPage.openCreationRow();
        await tagsPage.fillNewTagName('Travel');
        await expect(tagsPage.addButton).toBeDisabled();
        await tagsPage.closeCreationRow();
    });

    test('TC13 - Case-variant duplicate is allowed', async () => {
        await tagsPage.addNewTag({
            tag_name: 'Travel',
        });
        await tagsPage.addNewTag({
            tag_name: 'travel',
        });
        await expect(tagsPage.tagRow('Travel')).toBeVisible();
        await expect(tagsPage.tagRow('travel')).toBeVisible();
    });
});

test.describe('Filter tags', () => {
    test('TC14 - Filter by exact name', async () => {
        await tagsPage.addNewTag({ tag_name: 'Travel' });
        await tagsPage.addNewTag({ tag_name: 'Food' });
        await tagsPage.filter('Travel');
        await expect(tagsPage.tagRow('Travel')).toBeVisible();
        await expect(tagsPage.tagRow('Food')).toHaveCount(0);
    });

    test('TC15 - Filter by partial name', async () => {
        await tagsPage.addNewTag({ tag_name: 'Travel' });
        await tagsPage.addNewTag({ tag_name: 'Food' });
        await tagsPage.filter('rav');
        await expect(tagsPage.tagRow('Travel')).toBeVisible();
        await expect(tagsPage.tagRow('Food')).toHaveCount(0);
    });

    test('TC16 - Filter is case-insensitive', async () => {
        await tagsPage.addNewTag({ tag_name: 'Travel' });
        await tagsPage.filter('travel');
        await expect(tagsPage.tagRow('Travel')).toBeVisible();
        await tagsPage.filter('TRAVEL');
        await expect(tagsPage.tagRow('Travel')).toBeVisible();
    });

    test('TC17 - Filter with no match', async () => {
        await tagsPage.addNewTag({ tag_name: 'Travel' });
        await tagsPage.filter('zzz-no-match');
        await expect(tagsPage.tagRow('Travel')).toHaveCount(0);
    });

    test('TC18 - Clear filter', async () => {
        await tagsPage.addNewTag({ tag_name: 'Travel' });
        await tagsPage.addNewTag({ tag_name: 'Food' });
        await tagsPage.filter('Travel');
        await expect(tagsPage.tagRow('Food')).toHaveCount(0);
        await tagsPage.clearFilter();
        await expect(tagsPage.tagRow('Travel')).toBeVisible();
        await expect(tagsPage.tagRow('Food')).toBeVisible();
    });
});

test.describe('Delete tags', () => {
    test('TC19 - Single delete', async () => {
        await tagsPage.addNewTag({ tag_name: 'TestTag' });
        await tagsPage.deleteViaRowMenu('TestTag');
        await expect(tagsPage.tagRow('TestTag')).toHaveCount(0);
    });

    test('TC20 - Bulk delete', async () => {
        await tagsPage.addNewTag({ tag_name: 'Tag1' });
        await tagsPage.addNewTag({ tag_name: 'Tag2' });
        await tagsPage.selectAll();
        await tagsPage.bulkDelete();
        await expect(tagsPage.rows).toHaveCount(0);
    });

    test('TC21 - Delete tag assigned to transactions keeps transactions intact', async () => {
        await addTaggedTransaction('Ally Savings', '#Travel');
        await tagsPage.goto();
        await tagsPage.findExistingTags();
        await expect(tagsPage.tagRow('Travel')).toBeVisible();

        await tagsPage.deleteViaRowMenu('Travel');
        await expect(tagsPage.tagRow('Travel')).toHaveCount(0);

        const account = await navigation.goToAccountPage('Ally Savings');
        await account.filterByNote('#Travel');
        await expect(account.getNthTransaction(0).notes).toContainText('Travel');
    });
});

test.describe('View Transactions', () => {
    test('TC22 - View Transactions navigates, applies tag filter and shows matching rows', async () => {
        await addTaggedTransaction('Ally Savings', '#Travel');
        const account = await navigation.goToAccountPage('Ally Savings');
        await account.createSingleTransaction({
            payee: 'Untagged Payee',
            notes: 'no tag here',
            category: 'Food',
            debit: '20.00',
        });

        await tagsPage.goto();
        await tagsPage.findExistingTags();
        await expect(tagsPage.tagRow('Travel')).toBeVisible();

        await tagsPage.viewTransactions('Travel');

        const accountsRegister = new AccountPage(page);
        await accountsRegister.waitFor();
        await expect(page).toHaveURL(/\/accounts/);
        await expect(
            page.getByRole('button', { name: 'Delete filter' }),
        ).toBeVisible();
        await expect(accountsRegister.transactionTableRow).toHaveCount(1);
        await expect(accountsRegister.getNthTransaction(0).notes).toContainText(
            'Travel',
        );
    });
});

test.describe('Find Existing Tags', () => {
    test('TC23 - Find Existing Tags adds an undiscovered tag', async () => {
        await addTaggedTransaction('Ally Savings', '#NewTag');
        await tagsPage.goto();
        await tagsPage.findExistingTags();
        await expect(tagsPage.tagRow('NewTag')).toBeVisible();
    });

    test('TC24 - Find Existing Tags does not create duplicates', async () => {
        await addTaggedTransaction('Ally Savings', '#NewTag');
        await tagsPage.goto();
        await expect(tagsPage.tagRow('NewTag')).toHaveCount(1);
        await tagsPage.findExistingTags();
        await expect(tagsPage.tagRow('NewTag')).toHaveCount(1);
    });

    test('TC25 - Find Existing Tags with nothing to discover', async () => {
        await addTaggedTransaction('Ally Savings', '#NewTag');
        await tagsPage.goto();
        await tagsPage.tagRow('NewTag').waitFor();
        await tagsPage.editDescription('NewTag', 'Existing description');

        const countBefore = await tagsPage.tagCount();
        await tagsPage.findExistingTags();

        await expect(tagsPage.rows).toHaveCount(countBefore);
        await expect(tagsPage.descriptionCell('NewTag')).toHaveText(
            'Existing description',
        );
    });
});
