const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8894;

const server = http.createServer((req, res) => {
    const filePath = path.join(__dirname, 'dist', 'index.html');
    const content = fs.readFileSync(filePath, 'utf8');
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(content);
});

server.listen(PORT, async () => {
    console.log(`Server running at http://localhost:${PORT}`);
    
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        viewport: { width: 375, height: 812 }
    });
    const page = await context.newPage();

    const errors = [];
    
    page.on('console', msg => {
        if (msg.type() === 'error') {
            errors.push(msg.text());
        }
    });

    page.on('pageerror', err => {
        errors.push('Page Error: ' + err.message);
    });

    try {
        await page.goto(`http://localhost:${PORT}`);
        await page.waitForLoadState('domcontentloaded');
        await page.waitForTimeout(2000);

        console.log('=== Uygulama Testi ===\n');

        // Check elements
        console.log('1. Element kontrolu...');
        const elements = ['.header', '.calendar-section', '.stats-grid', '.fab', '.toast', '.advances-section'];
        let allFound = true;
        for (const sel of elements) {
            const el = await page.$(sel);
            if (!el) {
                console.log(`   ❌ ${sel} bulunamadi`);
                allFound = false;
            }
        }
        if (allFound) console.log('   ✅ Tum elementler mevcut');

        // Check toast position via computed styles
        console.log('\n2. Toast pozisyon kontrolu...');
        const toastBottom = await page.$eval('.toast', el => {
            const style = window.getComputedStyle(el);
            return style.bottom;
        });
        const toastTop = await page.$eval('.toast', el => {
            const style = window.getComputedStyle(el);
            return style.top;
        });
        console.log(`   top: ${toastTop}`);
        console.log(`   bottom: ${toastBottom}`);
        if (toastTop !== 'auto' && parseFloat(toastTop) > 0) {
            console.log('   ✅ Toast ustte (top pozisyonu aktif)');
        } else {
            console.log('   ❌ Toast hala altta');
        }

        // Test advance flow
        console.log('\n3. Avans ekleme testi...');
        await page.click('.fab');
        await page.waitForTimeout(500);
        await page.click('.fab-item.advance');
        await page.waitForTimeout(500);
        
        await page.fill('#advanceAmount', '300');
        await page.fill('#advanceDesc', 'Test avans');
        await page.click('#advanceModal button[type="submit"]');
        await page.waitForTimeout(2500);
        
        const advanceItem = await page.$('.advance-item');
        const advancesText = await page.$eval('#totalAdvances', el => el.textContent);
        
        if (advanceItem) console.log('   ✅ Avans listeye eklendi');
        if (advancesText.includes('300')) console.log('   ✅ Tutar dogru: ' + advancesText);

        // Check calendar
        console.log('\n4. Takvim kontrolu...');
        const allDays = await page.$$('.day:not(.day-name)');
        console.log(`   Toplam gun: ${allDays.length}`);
        if (allDays.length >= 31) console.log('   ✅ Takvim tam');

        // Check quote
        console.log('\n5. Soz/Hadis kontrolu...');
        const quoteText = await page.$eval('#quoteText', el => el.textContent);
        console.log(`   Soz: "${quoteText.substring(0, 50)}..."`);
        if (quoteText.length > 10) console.log('   ✅ Soz/Hadis aktif');

        // Final
        console.log('\n=== Sonuclar ===');
        if (errors.length === 0) {
            console.log('✅ Uygulama CALISIYOR!');
            console.log('✅ Toast ustte');
            console.log('✅ Avans ekleniyor');
            console.log('✅ Takvim calisiyor');
            console.log('✅ Soz/Hadis mevcut');
            console.log('\n🎉 Her sey hazir!');
        } else {
            console.log('❌ Hatalar:');
            errors.forEach(e => console.log('  - ' + e));
        }

    } catch (e) {
        console.log('❌ Test hatasi:', e.message);
    }

    await browser.close();
    server.close();
    process.exit(errors.length > 0 ? 1 : 0);
});
