const canvas = document.querySelector('#stadium');
const ctx = canvas.getContext('2d');
const bands = ['North 1','North 2','North 3','East','South 3','South 2','South 1','West'];
const prices = [8500,12500,8500,6500,8500,16500,8500,6500];
const sectionRanges = [[-2.5,-1.88],[-1.88,-1.26],[-1.26,-.64],[-.64,.64],[.64,1.26],[1.26,1.88],[1.88,2.5],[2.5,3.7831853]];
const picked = new Map();
const cash = new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN',maximumFractionDigits:0});
const modal = document.querySelector('#modal');
const modalBody = document.querySelector('#modal-body');
const seats = document.querySelector('#seats');
const checkout = document.querySelector('#checkout');
let section = null;
let camera = {x:0,y:0,zoom:1,tilt:1,angle:0};
let animation;
let hits = [];
let orders = [];
try { orders = JSON.parse(localStorage.getItem('armstrong-arena-tickets') || '[]'); } catch {}

function point(angle, radius, height = 0) {
  const oval = value => Math.sign(value) * Math.abs(value) ** .72;
  return [oval(Math.cos(angle)) * radius * 1.43, oval(Math.sin(angle)) * radius, height];
}

function draw() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);
  const scale = Math.min(w / 430, h / 306) * camera.zoom;
  function project([x,y,z = 0]) {
    const cos = Math.cos(camera.angle);
    const sin = Math.sin(camera.angle);
    x -= camera.x;
    y -= camera.y;
    return [w/2 + (x*cos-y*sin)*scale, h/2 + ((x*sin+y*cos)*camera.tilt-z*(1-camera.tilt))*scale];
  }
  function polygon(vertices, fill, stroke, lineWidth = 1) {
    ctx.beginPath();
    vertices.map(project).forEach(([x,y], index) => index ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.closePath();
    if (fill) { ctx.fillStyle=fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle=stroke; ctx.lineWidth=lineWidth; ctx.stroke(); }
  }
  const rect = (x,y,width,height) => [[x,y],[x+width,y],[x+width,y+height],[x,y+height]];
  const ring = (radius, height) => Array.from({length:72},(_,i)=>point(i/72*Math.PI*2,radius,height));
  polygon(ring(142,0),'#0b0810','#574160',2);
  for(let i=0;i<12;i++) polygon(rect(-108+i*18,-67,18,134),i%2?'#2a7339':'#368548');
  for(const [x,y,w,h] of [[-106,-65,212,130],[-106,-32,36,64],[70,-32,36,64],[-106,-13,13,26],[93,-13,13,26]]) polygon(rect(x,y,w,h),null,'#bae1a9');
  polygon([[0,-65],[0,65]],null,'#bae1a9');
  polygon(Array.from({length:44},(_,i)=>[Math.cos(i/44*Math.PI*2)*18,Math.sin(i/44*Math.PI*2)*18]),null,'#bae1a9');
  hits = [];
  const wedges = sectionRanges.map(([start,end],i)=>({start:start+.025,end:end-.025,i}));
  const tiles = [];
  for(const {start,end,i} of wedges){
    for(let row=0;row<9;row++){
      const r=86+row*5.6;
      for(let col=0;col<12;col++){
        const a=start+(end-start)*col/12;
        const b=a+(end-start)/12*.93;
        const z=row*2.1;
        const points=[point(a,r,z),point(b,r,z),point(b,r+4.7,z+1.5),point(a,r+4.7,z+1.5)];
        const depth=project(point((a+b)/2,r+2.35,z))[1];
        tiles.push({points,depth,i,row});
      }
    }
  }
  tiles.sort((a,b)=>a.depth-b.depth).forEach(({points,i,row})=>polygon(points,i===section?(row%2?'#be8afa':'#7956b0'):(row%2?'#882b47':'#64243f'),'#ac647e55',.5));
  for(const {start,end,i} of wedges){
    const [x,y]=project(point((start+end)/2,117,11));
    if(camera.zoom<1.24){
      ctx.fillStyle='#18121f';ctx.beginPath();ctx.roundRect(x-16,y-10,32,20,5);ctx.fill();
      ctx.fillStyle='#fff0fb';ctx.font='bold 10px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(bands[i].replace(/(\w)\w+ ?/,'$1'),x,y);
      hits.push({x,y,i});
    }
  }
}

function fly(target) {
  cancelAnimationFrame(animation);
  const from={...camera};
  const start=performance.now();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function frame(now){
    const progress=reduced?1:Math.min(1,(now-start)/720);
    const ease=1-(1-progress)**3;
    for(const key of Object.keys(target)) camera[key]=from[key]+(target[key]-from[key])*ease;
    draw();
    if(progress<1) animation=requestAnimationFrame(frame);
  }
  animation=requestAnimationFrame(frame);
}

const sectionButtons=bands.map((name,i)=>{
  const button=document.createElement('button');
  button.textContent=name;
  button.addEventListener('click',()=>choose(i));
  document.querySelector('#sections').append(button);
  return button;
});

function choose(index) {
  section=index;
  sectionButtons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
  if(index===null){
    fly({x:0,y:0,zoom:1,tilt:1,angle:0});
    document.querySelector('#view-label').textContent='Overhead view · Select a section to fly in';
  } else {
    const [a,b]=sectionRanges[index];
    const angle=(a+b)/2;
    const [x,y]=point(angle,66);
    fly({x,y,zoom:1.75,tilt:.57,angle:Math.atan2(Math.cos(angle),Math.sin(angle))});
    document.querySelector('#view-label').textContent=bands[index]+' · Close-up view toward the pitch';
  }
  renderSeats();
}
function renderSeats() {
  seats.replaceChildren();
  document.querySelector('#legend').hidden=section===null;
  document.querySelector('#section-label').textContent=section===null?'Select a section on the map to see available seats.':bands[section]+' · '+cash.format(prices[section])+' per seat';
  if(section!==null) for(let n=0;n<24;n++){
    const label=String.fromCharCode(65+Math.floor(n/6))+(n%6+1);
    const id=section+'-'+label;
    const button=document.createElement('button');
    button.type='button';
    button.textContent=label;
    button.setAttribute('aria-label','Seat '+label);
    button.setAttribute('aria-pressed',String(picked.has(id)));
    button.disabled=(n+section*3)%11===0||orders.some(order=>order.seats.some(seat=>seat.id===id));
    button.addEventListener('click',()=>{
      if(picked.has(id)) picked.delete(id);
      else if(picked.size<6) picked.set(id,{id,label,section,price:prices[section]});
      else { document.querySelector('#section-label').textContent='You can select up to six seats per booking.'; return; }
      button.setAttribute('aria-pressed',String(picked.has(id)));
      updateTotal();
    });
    seats.append(button);
  }
  updateTotal();
}
function total() { return [...picked.values()].reduce((sum,seat)=>sum+seat.price,0); }
function updateTotal(){
  document.querySelector('#count').textContent=picked.size+(picked.size===1?' seat':' seats');
  document.querySelector('#total').textContent=cash.format(total());
  checkout.disabled=!picked.size;
}
function show(title){
  document.querySelector('#modal-heading').textContent=title;
  modalBody.replaceChildren();
  if(!modal.open) modal.showModal();
}
function line(text){
  const p=document.createElement('p');
  p.textContent=text;
  modalBody.append(p);
}
function showTickets(){
  show('My demo tickets');
  if(!orders.length) line('You have no bookings yet.');
  for(const order of orders){
    const ticket=document.createElement('div');
    ticket.className='ticket';
    ticket.textContent=order.reference+' · '+order.seats.map(seat=>bands[seat.section]+' / '+seat.label).join(', ');
    modalBody.append(ticket);
  }
}
checkout.addEventListener('click',()=>{
  if(!picked.size) return;
  show('Review demo booking');
  for(const seat of picked.values()) line(bands[seat.section]+' · Seat '+seat.label+' · '+cash.format(seat.price));
  line('Total '+cash.format(total())+' · No payment required');
  const button=document.createElement('button');
  button.className='primary';
  button.textContent='Confirm demo booking';
  button.addEventListener('click',()=>{
    if(!picked.size) return;
    orders.push({reference:'AC-'+crypto.randomUUID().slice(0,8).toUpperCase(),seats:[...picked.values()]});
    let saved=true;
    try{localStorage.setItem('armstrong-arena-tickets',JSON.stringify(orders));}catch{saved=false;}
    picked.clear();
    renderSeats();
    showTickets();
    if(!saved) line('This browser session could not save your tickets for later.');
  });
  modalBody.append(button);
});
document.querySelector('#tickets').addEventListener('click',showTickets);
document.querySelector('#reset').addEventListener('click',()=>choose(null));
canvas.addEventListener('click',event=>{
  const bounds=canvas.getBoundingClientRect();
  const hit=hits.find(({x,y})=>Math.hypot(event.clientX-bounds.left-x,event.clientY-bounds.top-y)<20);
  if(hit) choose(hit.i);
});
new ResizeObserver(draw).observe(canvas);
choose(null);
