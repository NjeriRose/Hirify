import { chromium, Browser, Page } from 'playwright-core';
import path from 'path';

export interface UserProfile {
  displayName: string;
  email: string;
  phone?: string;
  resumePath?: string;
}

export interface JobDetails {
  applyLink: string;
  title: string;
  company: string;
}

export type AutoApplyResult = 'Applied' | 'Failed' | 'Manual Required';

export async function runAutoApply(user: UserProfile, job: JobDetails): Promise<AutoApplyResult> {
  console.log(`Starting auto-apply for ${user.displayName} to ${job.title} at ${job.company}`);
  
  let browser: Browser | null = null;
  try {
    // In a real production environment, you'd need to ensure browsers are installed
    // or connect to a browserless service.
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    // 1. Navigate to the job application URL
    await page.goto(job.applyLink, { waitUntil: 'networkidle' });

    // 2. Detect CAPTCHA or complex validation
    const captchaDetected = await page.evaluate(() => {
      const selectors = ['iframe[src*="recaptcha"]', '.g-recaptcha', '#h-captcha', 'iframe[title*="hCaptcha"]'];
      return selectors.some(selector => !!document.querySelector(selector));
    });

    if (captchaDetected) {
      console.log('CAPTCHA detected, skipping and marking as Manual Required');
      return 'Manual Required';
    }

    // 3. Detect and fill form fields
    // This is a simplified heuristic-based form filler
    const fillForm = async (p: Page) => {
      // Common field selectors
      const fieldMappings = [
        { label: /name/i, value: user.displayName },
        { label: /email/i, value: user.email },
        { label: /phone/i, value: user.phone || '555-0199' },
        { label: /first name/i, value: user.displayName.split(' ')[0] },
        { label: /last name/i, value: user.displayName.split(' ').slice(1).join(' ') || 'User' },
      ];

      for (const mapping of fieldMappings) {
        const input = await p.locator(`input:visible`).filter({ hasText: mapping.label }).first();
        if (await input.count() > 0) {
          await input.fill(mapping.value);
        } else {
          // Try by placeholder or name attribute
          const altInput = await p.locator(`input[placeholder*="${mapping.label.source}" i], input[name*="${mapping.label.source}" i]`).first();
          if (await altInput.count() > 0) {
            await altInput.fill(mapping.value);
          }
        }
      }

      // 4. Handle Resume Upload
      if (user.resumePath) {
        const fileInput = await p.locator('input[type="file"][accept*="pdf"], input[type="file"][name*="resume"]').first();
        if (await fileInput.count() > 0) {
          await fileInput.setInputFiles(user.resumePath);
        }
      }
    };

    await fillForm(page);

    // 5. Handle Multi-step forms (look for "Next" or "Continue" buttons)
    const nextButtons = ['Next', 'Continue', 'Proceed'];
    for (const btnText of nextButtons) {
      const btn = await page.locator(`button:visible:has-text("${btnText}")`).first();
      if (await btn.count() > 0) {
        await btn.click();
        await page.waitForLoadState('networkidle');
        await fillForm(page); // Fill next step
      }
    }

    // 6. Submit the application
    const submitButtons = ['Submit', 'Apply Now', 'Finish Application'];
    for (const btnText of submitButtons) {
      const btn = await page.locator(`button:visible:has-text("${btnText}")`).first();
      if (await btn.count() > 0) {
        await btn.click();
        await page.waitForLoadState('networkidle');
        console.log('Application submitted successfully');
        return 'Applied';
      }
    }

    // If no submit button found or failed to submit
    console.log('Could not find submit button or submission failed');
    return 'Failed';

  } catch (error) {
    console.error('Error during auto-apply:', error);
    return 'Failed';
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}
