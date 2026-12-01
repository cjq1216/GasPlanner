import { Page } from '@playwright/test';

// Share link for a 30 m / 12 min air dive in metric simple mode.
// The reference uses fresh water, GF 40/85, a 2 min gas switch and 1 min problem solving.
const referencePlan = '/?t=1-15-0-200-0.209-0' +
    '&de=0-30-102-1,30-30-618-1&di=20,30' +
    '&o=0,9,3,3,3,18,2,0.85,0.4,3,1.6,30,1.4,10,1,1,0,2,1,0,20,5&ao=0,0';

export async function openRebreatherReference(page: Page): Promise<void> {
    await page.goto(referencePlan);
    // A share link adds a dive; remove the default so the imported plan is first.
    await page.getByText('1. OC 30 m, 12 min', { exact: true }).click();
    await page.locator('#dive').click();
    await page.getByText('Delete', { exact: true }).click();
}
