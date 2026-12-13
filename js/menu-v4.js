/* Menu V4 (GPT, experimental, ?menuv4): separa o menu inicial em telas (online, bots, personagem, som, como jogar)
   sem mudar nenhum controle. Convite (?sala=) abre direto a tela online. Optional V4 menu adapter. No game state or existing event handlers modified.
   Load after interface.js; opt-in ?menuv4. Fail closed if DOM contract changed. */
(() => {
 'use strict';
 if (!new URLSearchParams(location.search).has('menuv4')) return;
 const root=document.querySelector('#menu>.menu');
 if (!root) return;
 const get=id=>document.getElementById(id);
 const keys=['name','escolhaTitulo','escolhaPersonagem','criarSala','codigoSala','entrarSala','count','mode','ajustes','start','somMenu','locutorMenu','resume','voltarSala'];
 if(keys.some(k=>!get(k))) return;
 const heads=[...root.querySelectorAll(':scope > h3')];
 const entrar=get('codigoSala').closest('.entrar-sala');
 if(heads.length!==2 || !entrar || !root.contains(entrar)) return;
 const groups={
  online:[heads[0],get('criarSala'),entrar],
  bots:[heads[1],get('count'),get('mode'),get('ajustes'),get('start')],
  personagem:[get('escolhaTitulo'),get('escolhaPersonagem')],
  ajustes:[get('somMenu'),get('locutorMenu')]
 };
 const all=Object.values(groups).flat();
 const create=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e};
 const nav=create('div','v4-nav','');
 const title=create('h3','v4-screen-title','');
 const help=create('div','v4-help','Jogue os dados, compre imóveis e receba aluguéis. Construa de acordo com as regras do modo escolhido. Consulte as regras completas no menu da partida.');
 const back=create('button','v4-back','Voltar');back.type='button';
 const labels={online:'Jogar online',bots:'Jogar contra bots',personagem:'Meu personagem',ajustes:'Som e locutor',ajuda:'Como jogar'};
 let current='inicio';
 const show=(screen,focus=true)=>{
  current=screen;
  // Os dois h3 originais permanecem no DOM, mas o título da tela V4 é único.
  all.forEach(e=>e.classList.toggle('v4-hidden',heads.includes(e)||!(groups[screen]||[]).includes(e)));
  nav.classList.toggle('v4-hidden',screen!=='inicio');
  title.classList.toggle('v4-hidden',screen==='inicio');
  title.textContent=labels[screen]||'';
  help.classList.toggle('v4-hidden',screen!=='ajuda');
  back.classList.toggle('v4-hidden',screen==='inicio');
  if(focus){const target=screen==='inicio'?nav.querySelector('button'):back;target.focus({preventScroll:true});}
 };
 Object.entries(labels).forEach(([id,label])=>{const b=create('button',id==='online'?'gold':'',label);b.type='button';b.addEventListener('click',()=>show(id));nav.append(b)});
 back.addEventListener('click',()=>show('inicio'));
 get('name').after(nav,title,help);root.append(back);
 document.documentElement.dataset.v4Menu='ready';
 // Convite (?sala=CÓDIGO): a interface já pôs o código no campo; abre direto a tela online, com o Entrar à vista.
 show(get('codigoSala').value ? 'online' : 'inicio',false);
 // Returning to menu after a game/lobby returns to root navigation; invites and resume remain visible.
 const menu=get('menu');
 new MutationObserver(()=>{if(!menu.classList.contains('hidden')&&current!=='inicio')show('inicio',false)}).observe(menu,{attributes:true,attributeFilter:['class']});
})();
