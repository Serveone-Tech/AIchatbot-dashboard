const puppeteer = require('puppeteer');
const { URL } = require('url');

async function crawlWebsite(startUrl, maxPages = 10) {
    let browser;
    try {
        console.log(`>> Starting crawl for: ${startUrl}`);
        
        // Launch the browser
        browser = await puppeteer.launch({
            headless: "new", // Run in background without opening a window
            args: ['--no-sandbox', '--disable-setuid-sandbox'] // Required for some server environments
        });

        const page = await browser.newPage();
        
        // Queue to store URLs to visit
        const queue = [startUrl];
        // Set to keep track of visited URLs (avoids loops)
        const visited = new Set();
        // Array to store the final scraped data
        const structuredData = [];

        // Helper to normalize URLs (remove trailing slashes, www, etc. for consistency)
        const normalizeURL = (url) => {
            try {
                const u = new URL(url);
                return u.origin + u.pathname.replace(/\/$/, "");
            } catch (e) { return null; }
        };

        const startDomain = new URL(startUrl).hostname;

        while (queue.length > 0 && visited.size < maxPages) {
            const currentUrl = queue.shift();
            
            // Skip if already visited
            if (visited.has(currentUrl)) continue;
            visited.add(currentUrl);

            console.log(`>> Scraping (${visited.size}/${maxPages}): ${currentUrl}`);

            try {
                await page.goto(currentUrl, { waitUntil: 'networkidle2', timeout: 30000 });

                // 1. SCRAPE CONTENT
                const pageData = await page.evaluate(() => {
                    // Remove junk elements
                    const junk = document.querySelectorAll('nav, footer, script, style, iframe, svg, noscript');
                    junk.forEach(el => el.remove());

                    // meaningful text extraction
                    const title = document.title;
                    const bodyText = document.body.innerText
                        .replace(/\s\s+/g, ' ') // Replace multiple spaces with single space
                        .trim();

                    return { title, bodyText };
                });

                // Add to our results
                structuredData.push({
                    url: currentUrl,
                    title: pageData.title,
                    content: pageData.bodyText
                });

                // 2. FIND NEW LINKS (Internal only)
                const hrefs = await page.$$eval('a', as => as.map(a => a.href));
                
                for (const href of hrefs) {
                    const normalized = normalizeURL(href);
                    if (normalized) {
                        const linkDomain = new URL(normalized).hostname;
                        // Only add if it's the same domain and we haven't visited it yet
                        if (linkDomain === startDomain && !visited.has(normalized)) {
                            queue.push(normalized);
                        }
                    }
                }

            } catch (err) {
                console.error(`Error scraping ${currentUrl}: ${err.message}`);
            }
        }

        console.log(`>> Crawl finished. Total pages: ${structuredData.length}`);
        
        // Convert array of objects to a single string for your chatbot training
        // Format: "URL: [url] \n CONTENT: [text] \n\n"
        const finalString = structuredData.map(page => 
            `SOURCE: ${page.url}\nTITLE: ${page.title}\nCONTENT: ${page.content}`
        ).join('\n\n---\n\n');

        return finalString;

    } catch (error) {
        console.error("Critical Crawler Error:", error);
        return "";
    } finally {
        if (browser) await browser.close();
    }
}

module.exports = crawlWebsite;