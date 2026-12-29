require('./load.cjs');
const assert=require('node:assert/strict');
for(const g of [blank(),decode(bin),...Object.keys(recipes).map(example)]){
 const paths=tours(g);
 for(const c of g.conns)assert(paths.some(t=>t.edges.includes(c)));
 for(const t of paths)t.edges.forEach((c,i)=>{assert.equal(c.sm,t.ids[i]);assert.equal(c.dm,t.ids[i+1])});
}
let total=0;
for(const d of D.filter(d=>!M.isEuro(d.id))){
 const g=blank(),m=M.newModule(g,d.id);
 g.modules.push(m);
 for(const b of guideData(g,m).ports){assert(b.help&&b.pad>=1&&b.pad<=40);total++}
}
assert.deepEqual(controlDemo(find(example('Control'),'latch')).out,[0,1,1,1,1,0,0,0]);
assert.equal(lessonPorts(example('Duo'),find(example('Duo'),'loopA')).find(b=>b.name==='record').pad,2);
console.log('Route coverage, isolated toggle and',total,'default port notes passed');
