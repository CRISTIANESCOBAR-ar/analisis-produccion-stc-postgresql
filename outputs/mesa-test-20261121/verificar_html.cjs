const {chromium}=require('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
 try {
  const page=await browser.newPage({viewport:{width:1400,height:1000}});const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('file:///'+path.resolve(__dirname,'Informe_mesa_test.html').replaceAll('\\','/'));
  await page.locator('svg').screenshot({path:path.join(__dirname,'tendencia-mensual.png')});
  const n=await page.locator('#articulos details').count();
  if(n!==25)throw Error('Artículo faltante');
  await page.locator('#buscar').fill('WARDEN');
  const visible=await page.locator('#articulos details:visible').count();
  if(!visible||visible>=n)throw Error('Filtro incorrecto');
  await page.locator('#buscar').fill('');await page.locator('#articulos details').first().locator('summary').click();
  await page.screenshot({path:path.join(__dirname,'informe-qa.png')});
  await page.setViewportSize({width:390,height:844});
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  if(overflow)throw Error('Desborde de página móvil');
  if(errors.length)throw Error(errors.join(';'));
  console.log(JSON.stringify({articles:n,searchResults:visible,mobileOverflow:overflow,errors}));
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
