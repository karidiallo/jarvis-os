(()=>{
const settings=document.getElementById('config132'),chat=document.getElementById('chat134');if(!settings||!chat)return;
settings.removeAttribute('aria-modal');settings.setAttribute('role','complementary');
let widths={settings:560,chat:640};try{Object.assign(widths,JSON.parse(window.JarvisPreviewStorage.getItem('sargulis-sidebar-widths')||'{}'))}catch{}
const limits=()=>[Math.min(360,innerWidth),Math.max(Math.min(360,innerWidth),innerWidth>720?innerWidth-Math.min(420,innerWidth*.42):innerWidth)];
function width(k,v){const [lo,hi]=limits();return Math.max(lo,Math.min(hi,Number.isFinite(+v)?+v:560))}
function apply(){document.body.style.setProperty('--settings171',width('settings',widths.settings)+'px');document.body.style.setProperty('--chat136width',width('chat',widths.chat)+'px')}
let last='settings';function sync(which){if(which==='settings'&&!settings.hidden&&!chat.hidden){chat.querySelector('.chat134Head button')?.click()}if(which==='chat'&&!chat.hidden&&!settings.hidden){settings.hidden=true}document.body.classList.toggle('settings171Open',!settings.hidden);apply();window.dispatchEvent(new Event('resize'))}
for(const [k,panel] of [['settings',settings],['chat',chat]]){const h=document.createElement('div');h.className='sidebarResize171';h.tabIndex=0;h.setAttribute('role','separator');h.setAttribute('aria-orientation','vertical');h.setAttribute('aria-label','Resize '+k+' sidebar');h.title='Drag to resize · double-click to reset';panel.append(h);let dragging=false;
const save=()=>{try{window.JarvisPreviewStorage.setItem('sargulis-sidebar-widths',JSON.stringify(widths))}catch{}};
function change(v){widths[k]=width(k,v);apply();h.setAttribute('aria-valuenow',String(Math.round(widths[k])));window.dispatchEvent(new Event('resize'))}
h.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();e.stopPropagation();dragging=true;h.setPointerCapture(e.pointerId);document.body.classList.add('resizing171')};h.onpointermove=e=>{if(dragging)change(innerWidth-e.clientX)};const end=()=>{if(dragging){dragging=false;document.body.classList.remove('resizing171');save()}};h.onpointerup=h.onpointercancel=h.onlostpointercapture=end;h.ondblclick=()=>{change(k==='settings'?560:640);save()};h.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();change(width(k,widths[k])+(e.key==='ArrowLeft'?24:-24));save()}};
new MutationObserver(()=>sync(k)).observe(panel,{attributes:true,attributeFilter:['hidden']});}
window.addEventListener('resize',apply);apply();sync(last);
})();