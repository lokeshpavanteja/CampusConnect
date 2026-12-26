import { expect, test } from '@playwright/test';

test.describe('CampusConnect Complete QA Verification Suite', () => {
  test('Full cross-role, intelligence, persistence, demo scenarios, and responsive audit', async ({ page }) => {
    test.setTimeout(90000);
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (
          !text.includes('openstreetmap.org') &&
          !text.includes('ERR_NAME_NOT_RESOLVED') &&
          !text.includes('Failed to load resource')
        ) {
          consoleErrors.push(text);
        }
      }
    });

    // 1. Welcome Page
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page.getByRole('heading', { name: 'CampusConnect' })).toBeVisible();
    await expect(page.getByText(/Interactive Demo Mode/i)).toBeVisible();
    await page.screenshot({ path: 'screenshots/qa-01-welcome.png', fullPage: true });

    // 2. Student Dashboard Overview + SOS Confirmation
    await page.getByRole('button', { name: /Student Access/i }).click();
    await expect(page.getByText('Student Dashboard')).toBeVisible();
    await expect(page.getByText('CC-01').first()).toBeVisible();
    await page.getByRole('button', { name: /SOS \(Simulated\)/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByPlaceholder(/Optional note/i).fill('QA Test SOS Alert');
    await page.getByRole('button', { name: /Confirm Simulated SOS/i }).click();
    await expect(page.getByText(/Simulated SOS sent/i).first()).toBeVisible();
    await page.screenshot({ path: 'screenshots/qa-02-student-overview.png', fullPage: false });

    // 3. Student Live Tracking + GPS Movement Check
    await page.getByRole('button', { name: /Live Tracking/i }).click();
    await expect(page.getByText('Simulated GPS')).toBeVisible();
    const schematicBtn = page.getByRole('button', { name: /Schematic View/i });
    if (await schematicBtn.isVisible().catch(() => false)) {
      await schematicBtn.click();
    }
    const beforeStorage = await page.evaluate(() => {
      const raw = localStorage.getItem('campusconnect_state_v1');
      return raw ? JSON.parse(raw).buses[0].routeProgress : null;
    });
    await page.waitForTimeout(3200);
    const afterStorage = await page.evaluate(() => {
      const raw = localStorage.getItem('campusconnect_state_v1');
      return raw ? JSON.parse(raw).buses[0].routeProgress : null;
    });
    expect(afterStorage).not.toBeNull();
    expect(afterStorage).toBeGreaterThanOrEqual(beforeStorage);
    await page.screenshot({ path: 'screenshots/qa-03-student-tracking.png', fullPage: false });

    // 4. Seat Availability + Reserve + Duplicate Prevention Banner + Cancel
    await page.getByRole('button', { name: /Seat Availability/i }).click();
    const firstAvailableSeat = page.locator('button[aria-label*="available"]').first();
    await firstAvailableSeat.click();
    await page.getByRole('button', { name: /Reserve Seat #/i }).click();
    await expect(page.getByText(/Active Reservation/i)).toBeVisible();
    // Switch bus dropdown to verify cross-bus duplicate warning
    await page.locator('select[aria-label="Select bus for seating layout"]').selectOption('bus-2');
    await expect(page.getByText(/already hold Seat #/i)).toBeVisible();
    await page.screenshot({ path: 'screenshots/qa-04-student-seats.png', fullPage: false });
    await page.getByRole('button', { name: /Cancel Existing/i }).click();

    // 5. Schedule Search & Route Filter
    await page.getByRole('button', { name: /Bus Schedule/i }).click();
    await page.getByPlaceholder(/Search by bus number/i).fill('Kakinada');
    await expect(page.getByRole('table').getByText('CC-01').first()).toBeVisible();
    await page.locator('select[aria-label="Filter schedule by route"]').selectOption('route-1');
    await expect(page.getByRole('table').getByText('Kakinada Express').first()).toBeVisible();

    // 6. Alternative Recommendations & Transfer Request
    await page.getByRole('button', { name: /Alternatives/i }).click();
    await expect(page.getByText('Alternative Bus Recommendations')).toBeVisible();
    await page.getByRole('button', { name: /Request Transfer to/i }).first().click();
    await expect(page.getByText(/Transfer Request Pending Admin/i).first()).toBeVisible();

    // 7. Bilingual Smart Assistant (English + Telugu)
    await page.getByRole('button', { name: /Smart Assistant/i }).click();
    await page.getByRole('button', { name: 'Where is my bus?' }).click();
    await expect(page.getByText(/currently near/i).first()).toBeVisible();
    await page.getByRole('button', { name: 'నా బస్సు ఎక్కడ ఉంది?' }).click();
    await expect(page.getByText(/ప్రస్తుతం/i).first()).toBeVisible();
    await page.screenshot({ path: 'screenshots/qa-05-smart-assistant.png', fullPage: false });

    // 8. Student Feedback Submission (verify later in Admin!)
    await page.getByRole('button', { name: /Feedback/i }).click();
    await page.getByPlaceholder(/Describe crowding/i).fill('QA Test Feedback: clean bus and accurate ETA.');
    await page.getByRole('button', { name: /Send Feedback/i }).click();
    await expect(page.getByText(/QA Test Feedback/i).first()).toBeVisible();

    // 9. Driver Operations Cockpit + QR Verification (human-readable name)
    await page.getByRole('button', { name: /^Driver$/i }).click();
    await expect(page.getByText('Driver Operations Cockpit')).toBeVisible();
    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    await page.getByRole('button', { name: 'Resume', exact: true }).click();
    await page.getByRole('button', { name: /Record Boarding/i }).click();
    await page.getByRole('button', { name: /Record Exit/i }).click();
    await page.getByRole('button', { name: /QR Boarding/i }).click();
    await page.getByRole('button', { name: 'AU24CSE001' }).click();
    await expect(page.getByText(/Ananya Reddy \(Demo\) \(AU24CSE001\)/i).first()).toBeVisible();
    await page.screenshot({ path: 'screenshots/qa-06-driver-qr.png', fullPage: false });

    // 10. Admin Control Center: Fleet CRUD, Routes Rename, Student Transfers, Incidents, Feedback Sync
    await page.getByRole('button', { name: /^Admin$/i }).click();
    await expect(page.getByText('Transport Control Center')).toBeVisible();
    await page.screenshot({ path: 'screenshots/qa-07-admin-overview.png', fullPage: false });

    // Fleet: add bus + inline capacity change + delete
    await page.getByRole('button', { name: /Fleet Mgmt/i }).click();
    await page.getByPlaceholder('CC-11').fill('CC-99');
    await page.getByRole('button', { name: /Add Bus/i }).click();
    await expect(page.getByRole('table').getByText('CC-99')).toBeVisible();
    await page.locator('input[aria-label="Capacity for CC-99"]').fill('52');
    await page.locator('button[aria-label="Remove CC-99"]').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remove Bus', exact: true }).click();
    await expect(page.getByRole('table').getByText('CC-99')).toHaveCount(0);

    // Routes: rename + optimize
    await page.getByRole('button', { name: /^Routes$/i }).click();
    await page.getByRole('button', { name: /Rename/i }).click();
    await page.locator('input[aria-label="Edit route name"]').fill('Kakinada Express QA');
    await page.getByRole('button', { name: /^Save$/i }).click();
    await expect(page.getByText(/Kakinada Express QA/i).first()).toBeVisible();

    // Students: approve pending transfer request synced from Student
    await page.getByRole('button', { name: /Students/i }).click();
    await expect(page.getByText(/Transfer Requests/i)).toBeVisible();
    await page.getByRole('button', { name: /Approve/i }).first().click();
    await expect(page.getByText(/Transfer approved/i).first()).toBeVisible();

    // Incidents: verify SOS & Feedback synced from Student
    await page.getByRole('button', { name: /Incidents/i }).click();
    await expect(page.getByText(/QA Test SOS Alert/i).first()).toBeVisible();
    await expect(page.getByText(/QA Test Feedback/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Resolve Incident/i }).first().click();
    await page.screenshot({ path: 'screenshots/qa-08-admin-incidents.png', fullPage: false });

    // Smart AI + Analytics
    await page.getByRole('button', { name: /Analytics/i }).click();
    await expect(page.getByText('Live Bus Occupancy (%)')).toBeVisible();
    await page.getByRole('button', { name: /Smart AI/i }).click();
    await expect(page.getByText('Smart Transport Intelligence')).toBeVisible();

    // 11. LocalStorage persistence across full page reload
    await page.getByRole('button', { name: /Toggle light and dark mode/i }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);

    // 12. Demo Control Panel: Escape close + Peak Hour + Reset Demo
    await page.getByRole('button', { name: /Demo Controls/i }).click();
    await expect(page.getByText('Ideathon Demo Control Panel')).toBeVisible();
    await page.getByRole('button', { name: /Simulate Peak-Hour Demand/i }).click();
    await page.screenshot({ path: 'screenshots/qa-09-demo-panel.png', fullPage: false });
    await page.keyboard.press('Escape');
    await expect(page.getByText('Ideathon Demo Control Panel')).toHaveCount(0);

    // 13. Full 10-Stage Guided Judge Demo walkthrough
    await page.getByRole('button', { name: /Guided Judge Demo/i }).click();
    await expect(page.getByText('Stage 1/10')).toBeVisible();
    for (let stage = 2; stage <= 10; stage++) {
      await page.getByRole('button', { name: /Next/i }).click();
      await expect(page.getByText(`Stage ${stage}/10`)).toBeVisible();
    }
    await page.screenshot({ path: 'screenshots/qa-10-guided-stage10.png', fullPage: false });

    // 14. Reset Entire Demo restores original route name
    await page.getByRole('button', { name: /Demo Controls/i }).click();
    await page.getByRole('button', { name: /Reset Entire Demo/i }).click();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /^Admin$/i }).click();
    await page.getByRole('button', { name: /^Routes$/i }).click();
    await expect(page.getByRole('heading', { name: /Kakinada Express/i })).toBeVisible();

    // 15. Mobile viewport check (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    await expect(page.getByRole('navigation', { name: /Mobile navigation/i })).toBeVisible();
    await page.screenshot({ path: 'screenshots/qa-11-mobile.png', fullPage: false });

    expect(consoleErrors).toEqual([]);
  });
});
