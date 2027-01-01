'use strict';
const rounds = [['111/111','v1a'],['33/22/22','h1a'],['112/112/333','v2b h2b']];
const F = window.FoldEngine;
const get = id => document.getElementById(id);
const keys = ['left','right','top','bottom'];
const ui = get('practice').dataset;
let index=0, stack=[], target, width, height, limit;
function draw(id, view) {
  const board=get(id);
  board.style.setProperty('--cols',width);
  board.style.setProperty('--rows',height);
  const tiles=[];
  for(let y=0;y<height;y++) for(let x=0;x<width;x++){
    const n=view.get(F.key(x,y));
    const tile=document.createElement('i');
    tile.className=n===undefined?'empty':'paper p'+n;
    tile.textContent=n===undefined?'':['','●','◆','▲'][n];
    tiles.push(tile);
  }
  board.replaceChildren(...tiles);
  board.setAttribute('aria-label',tiles.map(t=>t.className==='empty'?'–':t.textContent||'□').join(' '));
}
function render() {
  const sheet=stack[stack.length-1], view=F.view(sheet);
  const won=F.match(sheet,target).solved, left=limit+1-stack.length;
  draw('sheet',view);
  get('count').textContent=(index+1)+' / '+rounds.length;
  get('status').textContent=won?(index===rounds.length-1?ui.finish:ui.win):left?ui.turns.replace('#',left):ui.retry;
  get('undo').disabled=stack.length===1||won;
  get('choices').hidden=won;
  get('next').hidden=!won;
  get('share').hidden=!won||index!==rounds.length-1;
  get('share').textContent=shareLabel;
  get('next').textContent=index===rounds.length-1?ui.again:ui.next;
  const xs=[...sheet.keys()].map(F.kx),ys=[...sheet.keys()].map(F.ky);
  const x=Math.min(...xs),y=Math.min(...ys),r=Math.max(...xs),b=Math.max(...ys);
  const moves=[[0,x+1,0],[0,r,1],[1,y+1,0],[1,b,1]];
  keys.forEach((key,i)=>{
    const btn=get(key);
    btn.disabled=won||!left||(i<2?x===r:y===b);
    btn.onclick=()=>{
      if(btn.disabled)return;
      stack.push(F.fold(sheet,moves[i]));
      render();
      if(!get('next').hidden)get('next').focus({preventScroll:true});
      else if(btn.disabled)get('undo').focus({preventScroll:true});
    };
  });
}
function start() {
  const [rows,answer]=rounds[index], solution=F.decMoves(answer);
  width=rows.split('/')[0].length;
  height=rows.split('/').length;
  stack=[F.make(rows)];
  limit=solution.length;
  target=F.targetOf(rows,solution);
  draw('target',target);
  render();
}
get('next').onclick=()=>{index=(index+1)%rounds.length;start();get('left').focus({preventScroll:true});};
get('undo').onclick=()=>{if(stack.length>1){stack.pop();render();if(get('undo').disabled)get('left').focus({preventScroll:true});}};
const shareLabel=get('share').textContent;
get('share').onclick=async()=>{
  const url=document.querySelector('link[rel=canonical]').href;
  try {
    if(navigator.share) await navigator.share({title:document.title,url});
    else {
      await navigator.clipboard.writeText(url);
      get('share').textContent=get('share').dataset.copied;
    }
  } catch(error) {
    if(error.name!=='AbortError')window.prompt(get('share').dataset.copy,url);
  }
};
start();
function challenge() {
  const d=new Date();
  const day=Math.max(1,Math.floor((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(2026,9,18))/86400000)+1);
  get('mix').href='/mix-challenge/?daily='+day;
}
challenge();
document.addEventListener('visibilitychange',challenge);
