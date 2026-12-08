import { chromium } from 'playwright';
const width = Number(process.argv[2] || 390);
const U = process.env.U || 'http://127.0.0.1:4121';
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
process.on('exit', () => { try { browser.process()?.kill(); } catch {} }); // thoát bất thường vẫn không để trình duyệt mồ côi
const page = await browser.newPage({ viewport: { width, height: width < 600 ? 844 : 768 }, isMobile: width < 600 });
const check = (ok, msg) => { if (!ok) throw new Error(msg); console.log(`OK ${msg}`); };
try {
 // Mạng chậm: dữ liệu mẫu về trễ 2 giây, nút Bộ lọc vẫn phải mở được ngay.
 await page.route('**/mock/*.json', async (r) => { await new Promise((x) => setTimeout(x, 2000)); await r.continue().catch(() => {}); });
 await page.goto(`${U}/products.html`, { waitUntil: 'domcontentloaded' }); await page.locator('#f-toggle').click();
 check(await page.locator('.venue-card').count() === 0 && await page.locator('#f-toggle').getAttribute('aria-expanded') === 'true' && await page.locator('#filters').isVisible(), 'filter toggle responds while data is still loading');
 await page.unroute('**/mock/*.json');
 await page.goto(`${U}/products.html`); await page.locator('#f-name').waitFor();
 check(await page.locator('#f-name').isVisible() && await page.locator('#f-sort').isVisible(), 'search and sorting visible without opening filters');
 // Nút lọc chỉ được gắn sự kiện sau khi trang tải xong dữ liệu (qua mạng chậm có thể mất vài giây).
 await page.locator('.venue-card .title').first().waitFor();
 await page.locator('#f-toggle').click();
 const names = await page.locator('.venue-card .title').allTextContents();
 check(names.length > 0, 'venues loaded');
 const found = names[0].trim(); await page.locator('#f-name').fill(found); await page.waitForTimeout(500);
 check((await page.locator('.venue-card .title').allTextContents()).every(n => n.toLowerCase().includes(found.toLowerCase())), 'name search filters results');
 await page.locator('#f-name').fill('zz-no-such-venue-xyz'); await page.waitForTimeout(500);
 check(await page.locator('#empty').isVisible(), 'no-results feedback appears');
 check((await page.locator('#f-now').innerText()).includes('zz-no-such-venue-xyz'), 'summary reflects search query');
 await page.locator('#f-name').fill(''); await page.waitForTimeout(500);
 const district = (await page.locator('#f-district option').nth(1).textContent()).trim();
 await page.locator('#f-district').selectOption({ label: district }); await page.locator('#f-sort').selectOption('asc'); await page.waitForTimeout(500);
 const prices = await page.locator('.venue-card .price').allTextContents();
 const nums = prices.map(s => Number(s.replace(/\D/g,'')));
 check(nums.every((v,i)=>!i || nums[i-1] <= v), 'ascending minimum price order');
 await page.locator('#f-sort').selectOption('desc'); await page.waitForTimeout(500);
 const rev = (await page.locator('.venue-card .price').allTextContents()).map(s=>Number(s.replace(/\D/g,'')));
 check(rev.every((v,i)=>!i || rev[i-1] >= v), 'descending minimum price order');
 await page.screenshot({path:`/tmp/b3-shots/search/${width}.png`, fullPage:true});
 check(new URL(page.url()).searchParams.get('district') === district, 'district persisted in URL');
 await page.locator('#f-name').fill(found); await page.waitForTimeout(500);
 check(new URL(page.url()).searchParams.get('q') === found, 'name query persisted in URL');
 await page.screenshot({path:`/tmp/b3-shots/search/${width}.png`, fullPage:true});
 await page.reload(); await page.waitForFunction(() => document.querySelector('.venue-card') || !document.getElementById('empty').hidden); await page.locator('#f-toggle').click();
 check(await page.locator('#f-sort').inputValue() === 'desc' && await page.locator('#f-district').inputValue() === district && await page.locator('#f-name').inputValue() === found, 'filters survive reload');
} finally { await browser.close(); }
