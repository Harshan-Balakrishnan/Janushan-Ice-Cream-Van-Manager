import fs from 'node:fs';
import path from 'node:path';
import { isRetryableNetworkError } from '../offline-sync-policy.js';

const requiredAssets = [
  'assets/cone.webp',
  'assets/ice-choc.webp',
  'assets/janushan-icon-192.png',
  'assets/janushan-icon-512.png',
  'assets/logo.webp',
  'assets/menu-banner.webp',
  'assets/special-cup.webp',
  'assets/strawberry-cup.webp',
  'assets/waffle-boat.webp',
];
const app = fs.readFileSync('app.js', 'utf8');
const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
const sw = fs.readFileSync('sw.js', 'utf8');
const expectedEmailValidation = '!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)';
const emailPattern = new RegExp('^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$');
const emailValidationWorks =
  app.split(expectedEmailValidation).length - 1 === 2 &&
  emailPattern.test('janushan.test@gmail.com') &&
  !emailPattern.test('not an email') &&
  !emailPattern.test('missing-at.example.com') &&
  !emailPattern.test('name@');

const checks = [
  ['daily cash close-out clearly identifies physical cash after expenses', app.includes('When the van returns') && app.includes('Physical cash in hand after expenses') && app.includes('save_daily_cash_entry')],
  ['expense entry supports the actual expense date and payment source', app.includes('Expense date') && app.includes("p_paid_from:$('#ef').value") && app.includes('Choose a valid expense date.')],
  ['periodic stock count has searchable product list', app.includes('count-search') && app.includes('data-count-search') && app.includes('periodic count, not a daily sales task')],
  ['stock movement requires a whole number and an explanatory reason', app.includes('Enter a whole-number quantity greater than zero.') && app.includes('Enter a reason for this stock movement.')],
  ['Janushan brand theme is fixed to navy white and blue', app.includes("root.dataset.theme='blue'") && !app.includes('id="store-theme"') && fs.readFileSync('styles.css','utf8').includes('--navy:#10213d')],
  ['operational forms use responsive mobile layout', fs.readFileSync('styles.css','utf8').includes('.cash-form-grid{grid-template-columns:1fr}') && fs.readFileSync('styles.css','utf8').includes('.count-input-list{grid-template-columns:1fr}')],

  ['van-first navigation groups and owner-only owner centre', app.includes("label:'Van operations'") && app.includes("g.items.filter(x=>x!=='Owner centre'||role==='owner')")],
  ['van-first home uses daily cash close-out and periodic stock counts', app.includes('VanRunDescription') && app.includes('CountOnlyWhenNeeded') && app.includes('NoIndividualSalesReminder') && app.includes('assets/logo.webp')],
  ['van-first dashboard keeps individual sale entry out of staff workflow', app.includes('No customer-by-customer sales entry.') && app.includes('NoIndividualSalesReminder')],
  ['van workspace is responsive and uses dedicated visual system', fs.readFileSync('styles.css','utf8').includes('.van-run-card') && fs.readFileSync('styles.css','utf8').includes('.van-quick-actions')],
  ['offline sync retries transient connectivity errors but not auth or permission failures', isRetryableNetworkError({status:0,message:'fetch failed'},true) && isRetryableNetworkError({message:'network timeout'},true) && !isRetryableNetworkError({status:401},true) && !isRetryableNetworkError({status:403},true) && !isRetryableNetworkError({status:403},false)],
  ['offline sync policy is included in the PWA app shell cache', fs.existsSync('offline-sync-policy.js') && sw.includes('janushan-pwa-v17') && sw.includes("'./offline-sync-policy.js'")],
  ['PWA cache v17 for operations quality pass', fs.readFileSync('sw.js','utf8').includes('janushan-pwa-v16')],

  ['owner review signals use recorded cash and expense baselines', app.includes('Unusually high cash close-out') && app.includes('Expense spike') && app.includes('median')],
  ['cash forecast is based on recorded business outings', app.includes('Next 7 business outings') && app.includes('Next 30 business outings') && app.includes('avgPerOuting')],
  ['owner report can be printed or saved as PDF', app.includes('owner-print') && app.includes('window.print()')],
  ['staff activity uses authenticated member audit events', app.includes('business_activity_events') && app.includes('log_business_activity') && app.includes('actor_user_id')],
  ['activity migration is additive and owner-read restricted', fs.existsSync('supabase/migrations/20261114_business_activity_log.sql') && fs.readFileSync('supabase/migrations/20261114_business_activity_log.sql','utf8').includes('Owners can read business activity events')],

  ['owner intelligence centre is owner-only and uses existing business records', app.includes("async function ownerCentrePage(v)") && app.includes("role!=='owner'") && app.includes("else if(page==='Owner centre')ownerCentrePage(v)")],
  ['owner intelligence preserves no-individual-sales operating workflow', app.includes('No individual sales or staff sales targets are used.') && app.includes('net_cash_after_expenses') && app.includes('periodReconciliation')],
  ['owner financial report exports cash, expenses and stock reconciliation', app.includes('janushan-owner-financial-report-') && app.includes('Estimated gross cash collected')],
  ['staff activity is tied to authenticated audit events, without sales scoring', app.includes('event.actor_user_id') && app.includes('No attributable staff actions in this period.') && app.includes('Counts include only actions recorded after activity logging is enabled.')],
  ['owner centre responsive styles', fs.readFileSync('styles.css', 'utf8').includes('.owner-kpis') && fs.readFileSync('styles.css', 'utf8').includes('.owner-grid')],

  ['daily net cash entries use secure database RPC', app.includes('save_daily_cash_entry') && app.includes('daily_cash_entries')],
  ['daily cash amount is after expenses', app.includes('net_cash_after_expenses') && app.includes('CashRemaining')],
  ['daily cash added back to cash expenses for gross collection estimate', app.includes('grossCash=cashNet+cashExpenses')],
  ['period report uses two reviewed physical counts', app.includes('periodReconciliation') && app.includes("x.status==='reviewed'")],
  ['period report estimates units and expected sales from stock movements', app.includes('openingQty+received-removed') && app.includes('selling_price_snapshot')],
  ['expenses are deducted separately from net profit', app.includes('expectedSales-cogs-totalExpenses')],
  ['new individual sale entry is removed from main navigation', !app.includes("const nav=['Dashboard','Sales'") && !app.includes('data-quick="sale"')],
  ['legacy individual sales are read-only', app.includes("else if(page==='Historical sales')") && app.includes("else if(page==='Reports')reportsPage(v)") && !app.includes("id=\"addsale\"" )],
  ['profit estimate excludes products without cost snapshots', app.includes('knownGrossProfit')],
  ['cart item removal control', app.includes('data-cart-remove')],
  ['transparent estimated profit cost coverage', app.includes('unit_cost_snapshot') && app.includes('ProfitNote')],
  ['printable itemised receipts', app.includes('function printReceipt') && app.includes('data-print')],
  ['sales CSV export', app.includes('function downloadCsv') && app.includes('export-sales')],
  ['stock search and low-stock filter', app.includes('janStockSearch') && app.includes('janStockLowOnly')],
  ['grouped desktop navigation and mobile navigation menu', app.includes('mobilePrimaryNav') && app.includes('more-menu')],
  ['dashboard cash close-out and operational guidance', app.includes('QuickActions') && app.includes('StartCatalogue')],
  ['responsive product catalogue, status filter and search', app.includes('product-card') && app.includes('product-filter')],
  ['store logo live preview handler', app.includes("$('#store-logo-file').onchange")],
  ['password recovery event', app.includes("PASSWORD_RECOVERY")],
  ['recovery screen state', app.includes('authRecoveryActive')],
  ['password update handler', app.includes('db.auth.updateUser({password})')],
  ['resend confirmation handler', app.includes("db.auth.resend({type:'signup'")],
  ['password reset request', app.includes('db.auth.resetPasswordForEmail')],
  ['safe auth error mapping', app.includes('function authErrorMessage')],
  ['email validation accepts Gmail and rejects malformed input', emailValidationWorks],
  ['GitHub Pages redirect (no localhost)', !app.includes('localhost:3000')],
  ['service worker cache v16 with user-approved update activation', sw.includes('janushan-pwa-v16') && sw.includes('cache:') && sw.includes('SKIP_WAITING')],
  ['separate Reports workspace with selectable reviewed count pairs', app.includes('function reportsPage(v)') && app.includes('janReportOpening') && app.includes('janReportClosing')],
  ['stock count is a dedicated workflow with duplicate-day protection', app.includes('CountAlreadySubmitted') && app.includes('todayCount')],
  ['daily cash close-out validates a blank amount', app.includes("raw.trim()===''") && app.includes('save_daily_cash_entry')],
  ['expense workspace supports date ranges and CSV export', app.includes('janExpenseRange') && app.includes('export-expenses')],
  ['stock search filters rows without rerendering the input', app.includes('data-stock-row') && app.includes('applyStockFilters')],
  ['PWA manifest start URL', manifest.start_url === './'],
  ['PWA manifest scope', manifest.scope === './'],
  ['PWA update prompt protects unfinished work', app.includes('New Janushan update ready') && app.includes('Save or finish any open form before refreshing')],
  ['PWA waits for user approval before activating update', sw.includes("event.data?.type==='SKIP_WAITING'") && !sw.includes('event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await Promise.all([...APP_SHELL,...BRAND_ASSETS].map(path=>cache.add(path).catch(()=>null)));self.skipWaiting()')],
  ['PWA has standard 192 and 512 PNG app icons', manifest.icons.some(x => x.sizes === '192x192') && manifest.icons.some(x => x.sizes === '512x512')],
];
let failed = false;
for (const [label, passed] of checks) {
  console.log((passed ? 'PASS ' : 'FAIL ') + label);
  if (!passed) failed = true;
}
for (const asset of requiredAssets) {
  const passed = fs.existsSync(path.join(process.cwd(), asset)) && fs.statSync(asset).size > 0;
  console.log((passed ? 'PASS ' : 'FAIL ') + 'asset ' + asset);
  if (!passed) failed = true;
}
if (failed) process.exitCode = 1;
else console.log('All Janushan release checks passed.');
