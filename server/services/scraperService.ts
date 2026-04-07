import { chromium } from 'playwright';

export interface ScrapedJob {
  title: string;
  company: string;
  location: string;
  link: string;
  description?: string;
  skills?: string[];
  source?: string;
}

/**
 * Robust job scraper using Playwright.
 * Scrapes static HTML job listings from We Work Remotely.
 */
export async function scrapeJobs(preferences: any): Promise<ScrapedJob[]> {
  console.log("Starting job scraping with Playwright...");
  
  // Launch browser - headless: false as requested for debugging
  // Note: In production cloud environments, this may need to be true.
  const browser = await chromium.launch({ 
    headless: false,
    args: ['--no-sandbox', '--disable-setuid-sandbox'] 
  });
  
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36'
  });
  
  const page = await context.newPage();
  const jobs: ScrapedJob[] = [];
  const failedPages: string[] = [];

  try {
    // Starting with a simple site as requested
    const url = "https://weworkremotely.com/categories/remote-software-development-jobs";
    console.log(`Navigating to ${url}...`);
    
    // Proper waiting: networkidle ensures most assets are loaded
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    
    // Proper waiting: waitForSelector ensures the content we need is present
    await page.waitForSelector('section.jobs', { timeout: 15000 });
    
    // Stable selectors: using semantic tags and stable structure
    const jobElements = await page.$$('section.jobs ul li:not(.view-all)');
    console.log(`Found ${jobElements.length} potential job elements.`);

    for (const element of jobElements) {
      try {
        // Error handling: if a selector fails for one job, log and continue
        const title = await element.$eval('span.title', el => el.textContent?.trim() || '').catch(() => '');
        const company = await element.$eval('span.company', el => el.textContent?.trim() || '').catch(() => '');
        const location = await element.$eval('span.region', el => el.textContent?.trim() || '').catch(() => '');
        const link = await element.$eval('a[href^="/remote-jobs/"]', el => (el as HTMLAnchorElement).href).catch(() => '');

        if (title && company && link) {
          jobs.push({ 
            title, 
            company, 
            location, 
            link,
            source: 'We Work Remotely'
          });
        }
      } catch (err) {
        console.error("Error scraping individual job element:", err);
        // Continue to next element as requested
      }
    }

  } catch (error) {
    console.error("Failed to scrape page:", error);
    failedPages.push("https://weworkremotely.com/categories/remote-software-development-jobs");
  } finally {
    // Ensure browser is closed even if errors occur
    await browser.close();
  }

  // Logging summary as requested
  console.log("Scraping summary:");
  console.log(`- Number of jobs scraped: ${jobs.length}`);
  console.log(`- Failed pages: ${failedPages.length > 0 ? failedPages.join(', ') : 'None'}`);

  return jobs;
}
