// Erzeugt assets/stapel-1.webp bis stapel-5.webp aus der echten Bühne der Startseite.
// Aufruf bei laufender Vorschau, aus dem Website-Ordner:
//   PUPPETEER=<Pfad zu puppeteer> node _build/standbilder.cjs http://127.0.0.1:8765/ /tmp
// Braucht Google Chrome, ImageMagick (magick) und cwebp.
const pp=require(process.env.PUPPETEER||'puppeteer'),fs=require('fs'),x=require('child_process').execFileSync;const[,,url,out]=process.argv;
(async()=>{const b=await pp.launch({headless:'new',executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--use-angle=metal','--enable-gpu']});const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
  await p.setViewport({width:620,height:900,deviceScaleFactor:2,isMobile:true,hasTouch:true});
  await p.goto(url);
await new Promise(r=>setTimeout(r,2600));
  await p.addStyleTag({content:'.nav,.copy,.tipp,.inhalt,.footer{visibility:hidden!important;opacity:0!important}html,body{background:transparent!important}'});
for(const[i,P]of[[1,0],[2,1.2],[3,2.2],[4,3.02],[5,4.42]]){
    await p.evaluate(P=>{const s=document.querySelectorAll('.schritt'),k=Math.floor(P);scrollTo(0,s[k].offsetTop+(P-k)*s[k].offsetHeight)},P);
  await new Promise(r=>setTimeout(r,i==2?1500:2600));const f=`${out}/st${i}.png`;
  await p.screenshot({path:f,omitBackground:true});x('magick',[f,'-trim','+repage','-resize','880x1100>',f]);x('cwebp',['-quiet','-q','62','-alpha_q','70',f,'-o',`assets/stapel-${i}.webp`]);console.log(i,fs.statSync(`assets/stapel-${i}.webp`).size)}
await b.close()})()
