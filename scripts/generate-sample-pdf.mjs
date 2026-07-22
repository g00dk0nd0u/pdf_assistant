import fs from 'node:fs';
fs.mkdirSync('public', { recursive: true });
function esc(s){return s.replace(/[\\()]/g,'\\$&');}
const pages = [
['Edge Copilot PDF Reading Test - Page 1','Project code: EDGE-PDF-4729','Review status: Coordination Required','Stair Detail / Door Width / Fire Compartment','Stair width: 1200 mm','Door clear width: 900 mm','Japanese test: not included in bundled sample; load a Japanese PDF separately for Japanese recognition checks.','Unique page marker: EDGE-PAGE-1-CHECK'],
['Fire Compartment Coordination - Page 2','Project code: EDGE-PDF-4729','Review status: Coordination Required','Stair Detail / Door Width / Fire Compartment','Stair width: 1200 mm','Door clear width: 900 mm','Japanese test: not included in bundled sample; load a Japanese PDF separately for Japanese recognition checks.','Unique page marker: EDGE-PAGE-2-CHECK']
];
const objs=[]; const add=(s)=>{objs.push(s);return objs.length};
add('<< /Type /Catalog /Pages 2 0 R >>');
add('');
add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
const kids=[];
for(const lines of pages){
 let stream='BT /F1 18 Tf 50 790 Td ('+esc(lines[0])+') Tj /F1 12 Tf';
 lines.slice(1).forEach((l)=>{stream+=' 0 -22 Td ('+esc(l)+') Tj';});
 stream+=' ET 80 360 220 150 re S 100 480 28 -20 re S 128 460 28 -20 re S 156 440 28 -20 re S 184 420 28 -20 re S 212 400 28 -20 re S 240 380 28 -20 re S 95 475 m 280 335 l S 330 390 80 120 re S';
 const content=add(`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`);
 const page=add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${content} 0 R >>`);
 kids.push(`${page} 0 R`);
}
objs[1]=`<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
let pdf='%PDF-1.4\n'; const offsets=[0];
objs.forEach((o,i)=>{offsets[i+1]=Buffer.byteLength(pdf); pdf+=`${i+1} 0 obj\n${o}\nendobj\n`;});
const xref=Buffer.byteLength(pdf); pdf+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`; for(let i=1;i<=objs.length;i++) pdf+=`${String(offsets[i]).padStart(10,'0')} 00000 n \n`;
pdf+=`trailer << /Size ${objs.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
fs.writeFileSync('public/sample-edge-copilot.pdf', pdf);
