const {test}=require('node:test');const assert=require('node:assert/strict');const {parse}=require('./parser');
const cfg={vehicles:['B-9','RX-9','MX-9'],xUsername:'example'};
for(const [text,expected] of [['10-0-1 Calle A y B, Talcahuano B-9 B-2',true],['10-0-1 Calle A y B B-19',false],['Refuerzo RX-9',true],['Refuerzo #MX9',true],['10-0-1 Calle A y B Q-3',false],['B-9 mantención',false]])test(text,()=>assert.equal(parse({text},cfg).eligible,expected));
test('no inventa comuna',()=>assert.equal(parse({text:'Refuerzo RX-9'},cfg).comuna,'No informada'));
test('incluye todos los carros',()=>assert.deepEqual(parse({text:'10-0-1 Calle A B-9 Q-3'},cfg).vehicles,['B-9','Q-3']));