/* Auditoria 0.9.23: node studio/auditoria-jogabilidade/simular.cjs
 * Não modifica regras, bots ou arquivos de produção. */
const R=require('../../js/regras.js');
const B=require('../../js/bots.js');
const rows=[];
for(const mode of ['turbo','chaos','resenha','classic']){
 for(const n of [2,4,8]){
  let wins=Array(n).fill(0),done=0,errors={},turns=0,rounds=0,bankrupt=0,owned=0;
  for(let j=0;j<100;j++){
   let seed=(j+1)*123457+n*79;
   const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
   let s=R.criarPartida({jogadores:Array.from({length:n},(_,i)=>({name:'Bot '+i,isBot:true})),mode,seed:j+123});
   let k=0;
   for(;k<3000&&s.phase!=='over';k++){
    const id=R.quemJoga(s),act=B.decidir(s,id);
    if(!act){errors.null=(errors.null||0)+1;break}
    if(act.type==='roll')act.dice=[1+Math.floor(rand()*6),1+Math.floor(rand()*6)];
    const r=R.aplicarAcao(s,act);
    if(!r.ok){const key=act.type+': '+r.erro;errors[key]=(errors[key]||0)+1;break}
    s=r.estado;
   }
   if(s.phase==='over'){
    done++;if(Number.isInteger(s.winner))wins[s.winner]++;
    turns+=k;rounds+=s.round;bankrupt+=s.players.filter(p=>p.dead).length;owned+=Object.keys(s.owners).length;
   }else if(k===3000)errors.limit=(errors.limit||0)+1;
  }
  rows.push({mode,n,done,wins,meanActions:done?Math.round(turns/done):null,meanRounds:done?+(rounds/done).toFixed(1):null,meanBankrupt:done?+(bankrupt/done).toFixed(2):null,meanOwned:done?+(owned/done).toFixed(1):null,errors});
 }
}
console.log(JSON.stringify(rows,null,2));
if(rows.some(r=>r.done!==100))process.exitCode=1;
