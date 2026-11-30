(function(){
var errs={},count=0,fams={};
function bad(k,m){var key=k+' | '+m;errs[key]=(errs[key]||0)+1}
function strOk(v){return typeof v==='string'&&v.length>0&&!/NaN|undefined|\[object|Infinity/.test(v)}
try{
for(var n=1;n<=12;n++){
 var item=ITEMS[n];
 if(!item){bad('item'+n,'missing');continue}
 for(var c=0;c<150;c++){
  var sets=[makeSet(item,'QA'+c,'t',10)];
  for(var lv=1;lv<=3;lv++){var used=new Set();for(var j=0;j<4;j++)sets.push([makeProblem(item,RNG('Q'+c+lv+j),lv,used)]);}
  sets.push([makeProblem(item,RNG('E'+c),'exam')]);
  sets.forEach(function(set){set.forEach(function(p){
   count++;var id='i'+n+'/'+p.fam;fams[id]=(fams[id]||0)+1;
   try{
    ['ro','ru','en'].forEach(function(l){
      var t=p.text(l);if(!strOk(t))bad(id,'text '+l+' bad: '+String(t).slice(0,60));
      if(p.sol){var s=p.sol(l);if(!strOk(s))bad(id,'sol '+l+' bad: '+String(s).slice(0,60))}
      if(p.hint&&p.hint[l]!==undefined&&!strOk(p.hint[l]))bad(id,'hint '+l)
    });
    if(!p.fields||!p.fields.length)bad(id,'no fields');
    p.fields.forEach(function(f,j){
      var sh=typeof f.show==='function'?f.show('ro'):f.show;
      if(!strOk(String(sh)))bad(id,'show bad: '+String(sh).slice(0,50));
      var raw=null;
      if(f.type==='num'){ if(!isFinite(f.ans))bad(id,'ans not finite'); raw=String(f.ans)}
      else if(f.type==='set'){ f.ans.forEach(function(a){if(!isFinite(a))bad(id,'set ans NaN')}); raw=f.ans.length?f.ans.join('; '):'∅'}
      else if(f.type==='choice'){raw=f.ans; if(!f.opts.some(function(o){return o.v===f.ans}))bad(id,'choice ans not in opts')}
      else if(f.type==='expr'){raw=f.ans}
      if(raw!==null){var r=checkField(f,raw);if(!r.ok)bad(id,'self-check fails ('+f.type+') ans='+String(raw).slice(0,40))}
    });
   }catch(e){bad(id,'EXC '+e.message)}
  })});
 }
}
}catch(e){bad('harness',e.message)}
var keys=Object.keys(errs).sort();
document.body.setAttribute('data-qa',JSON.stringify({count:count,fams:Object.keys(fams).length,errors:keys.length,list:keys.slice(0,40).map(function(k){return k+' x'+errs[k]})}));
})();
