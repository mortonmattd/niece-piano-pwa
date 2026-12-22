'use strict';
const $ = selector => document.querySelector(selector);
const NOTE_NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const MIN = 55, MAX = 76;
const toMidi = note => { const m = /^([A-G])(#|b)?(-?\d+)$/.exec(note.trim()); if (!m) return NaN; const base = {C:0,D:2,E:4,F:5,G:7,A:9,B:11}[m[1]]; return (Number(m[3])+1)*12+base+(m[2]==='#'?1:m[2]==='b'?-1:0); };
const toNote = n => NOTE_NAMES[n % 12] + (Math.floor(n / 12) - 1);
const colors = ['#f1b8ab','#f3cf9a','#f3e6a2','#c6e5b6','#b5e2d9','#bfdceb','#d5c9ec'];
let library = [], custom = [], selected = null, index = 0, voice = 'piano', free = false, audio, wakeLock, midiAccess, demoToken = 0, listening = false;
const storageKey = 'little-keys-custom-songs';
try { const saved = JSON.parse(localStorage.getItem(storageKey) || '[]'); if (Array.isArray(saved)) custom = saved.filter(s => s && typeof s.title === 'string' && Array.isArray(s.notes) && s.notes.length && s.notes.every(n => typeof n === 'string' && toMidi(n) >= MIN && toMidi(n) <= MAX)); } catch (_) { custom = []; }
function saveCustom(){ try { localStorage.setItem(storageKey, JSON.stringify(custom)); return true; } catch (_) { $('#form-error').textContent = 'Could not save on this device. Please check storage settings.'; return false; } }
function allSongs(){ return [...library, ...custom]; }
function renderSongs(){
  const grid = $('#song-grid'); grid.replaceChildren();
  allSongs().forEach(song => {
    const button = document.createElement('button'); button.className = 'song-card' + (selected && selected.id === song.id && !free ? ' selected' : ''); button.setAttribute('aria-pressed', String(!!selected && selected.id === song.id && !free));
    const art = document.createElement('span'); art.className = 'card-art ' + (['blue','lavender','peach','pink','yellow'].includes(song.color) ? song.color : 'blue'); art.textContent = song.emoji || '🎵';
    const mark = document.createElement('span'); mark.className='selected-mark'; mark.textContent='✓'; art.append(mark);
    const title = document.createElement('span'); title.className='card-title'; title.textContent=song.title;
    const subtitle = document.createElement('span'); subtitle.className='card-subtitle'; subtitle.textContent=song.subtitle || 'Your special song';
    button.append(art,title,subtitle); button.addEventListener('click', () => { activate(); stopDemo(); selected=song; index=0; free=false; render(); }); grid.append(button);
  });
}
function buildKeyboard(){
  const keyboard = $('#keyboard'); let whiteIndex=0;
  for(let n=MIN; n<=MAX; n++){
    const name=toNote(n), sharp=name.includes('#'); const key=document.createElement('button'); key.type='button'; key.className='key '+(sharp?'black-key':'white-key'); key.dataset.midi=n; key.setAttribute('aria-label', name); key.style.setProperty('--key-color', colors[(n-MIN)%colors.length]);
    if(sharp) key.style.left=(whiteIndex/13*100)+'%'; else whiteIndex++;
    const label=document.createElement('span'); label.className='key-label'; label.textContent=name; key.append(label);
    key.addEventListener('pointerdown', e=>{ e.preventDefault(); key.setPointerCapture(e.pointerId); activate(); press(n); });
    key.addEventListener('pointerup',()=>key.classList.remove('pressed')); key.addEventListener('pointercancel',()=>key.classList.remove('pressed'));
    key.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); if(!e.repeat){activate();press(n);} } }); key.addEventListener('keyup',()=>key.classList.remove('pressed'));
    keyboard.append(key);
  }
}
function render(){
  renderSongs();
  $('#free-play').classList.toggle('listen',free); $('#free-play').setAttribute('aria-pressed',String(free));
  $('#now-title').textContent=free?'Free Play':selected ? selected.title : 'Pick a song'; $('#now-emoji').textContent=free?'🎵':selected?.emoji || '🎵';
  $('#status').textContent=free?'PLAY ANY KEY YOU LIKE':listening?'LISTEN AND PLAY ALONG':selected?'FOLLOW THE GLOWING KEY':'PICK A SONG TO START';
  $('#progress-label').textContent=free?'PLAY YOUR OWN TUNE':selected?index>=selected.notes.length?'SONG COMPLETE!':`NOTE ${index+1} OF ${selected.notes.length}`:'READY TO PLAY';
  $('#progress-fill').style.width=free?'0%':selected ? (index/selected.notes.length*100)+'%' : '0%';
  document.querySelectorAll('.key').forEach(key=>key.classList.toggle('target', !free && !listening && selected && index<selected.notes.length && Number(key.dataset.midi)===toMidi(selected.notes[index])));
  $('#listen').disabled=!selected; $('#listen').querySelector('span:nth-child(2)').firstChild.textContent=listening?'Stop Listening':'Listen to Song';
}
function activate(){
  try { if(!audio) audio=new (window.AudioContext || window.webkitAudioContext)(); if(audio.state==='suspended') audio.resume(); } catch (_) {}
  if ('wakeLock' in navigator && !wakeLock) navigator.wakeLock.request('screen').then(lock=>{ wakeLock=lock; lock.addEventListener('release',()=>wakeLock=null); }).catch(()=>{});
  if (!midiAccess && navigator.requestMIDIAccess) navigator.requestMIDIAccess().then(access=>{midiAccess=access; connectMidi(); access.onstatechange=connectMidi;}).catch(()=>{});
}
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible' && wakeLock===null) activate(); });
function connectMidi(){ if(!midiAccess)return; midiAccess.inputs.forEach(input=>{input.onmidimessage=e=>{const [status,n,velocity]=e.data; if((status&0xf0)===0x90 && velocity>0 && n>=MIN && n<=MAX){activate(); press(n); setTimeout(()=>document.querySelector(`[data-midi="${n}"]`)?.classList.remove('pressed'),180);} };}); }
function sound(n, duration=.75){
  if(!audio)return; const now=audio.currentTime, frequency=440*Math.pow(2,(n-69)/12), master=audio.createGain(); master.connect(audio.destination); master.gain.setValueAtTime(.0001,now); master.gain.exponentialRampToValueAtTime(.23,now+.012); master.gain.exponentialRampToValueAtTime(.0001,now+duration);
  const partials=voice==='piano'?[[1,'triangle',.75],[2,'sine',.18],[3,'sine',.07]]:voice==='marimba'?[[1,'sine',.75],[4,'sine',.19],[10,'sine',.04]]:[[1,'sine',.55],[2.01,'sine',.25],[3.98,'sine',.12]];
  partials.forEach(([multiple,type,volume])=>{const osc=audio.createOscillator(), gain=audio.createGain(); osc.type=type; osc.frequency.value=frequency*multiple; gain.gain.value=volume; osc.connect(gain); gain.connect(master); osc.start(now); osc.stop(now+duration+.02);});
}
function press(n){ sound(n,voice==='marimba'?.45:voice==='bell'?1.3:.8); const key=document.querySelector(`[data-midi="${n}"]`); key?.classList.add('pressed'); if(!free && !listening && selected && index<selected.notes.length && n===toMidi(selected.notes[index])){index++; if(index===selected.notes.length) celebrate(); render();} }
function celebrate(){const box=$('#celebration'); box.replaceChildren(); const message=document.createElement('div'); message.className='celebration-message'; message.innerHTML='<span>🌟 ⭐ 🌟</span>You did it, superstar!'; box.append(message); for(let i=0;i<35;i++){const bit=document.createElement('i'); bit.className='confetti'; bit.style.left=Math.random()*100+'%'; bit.style.background=['#efab96','#f5d982','#a8dcca','#c9b9ed','#a8d8e8'][i%5]; bit.style.width='9px'; bit.style.height='13px'; bit.style.animationDelay=Math.random()*.6+'s'; box.append(bit);} setTimeout(()=>box.replaceChildren(),3200);}
function stopDemo(){demoToken++; listening=false; document.querySelectorAll('.key.pressed').forEach(k=>k.classList.remove('pressed')); render();}
$('#listen').addEventListener('click',async()=>{activate(); if(listening){stopDemo();return;} if(!selected)return; free=false; index=0; listening=true; const token=++demoToken; render(); for(const note of selected.notes){if(token!==demoToken)return; const n=toMidi(note); sound(n,voice==='marimba'?.4:.65); const key=document.querySelector(`[data-midi="${n}"]`); key?.classList.add('pressed'); await new Promise(r=>setTimeout(r,350)); key?.classList.remove('pressed'); await new Promise(r=>setTimeout(r,90));} if(token===demoToken){listening=false;render();}});
$('#free-play').addEventListener('click',()=>{activate(); stopDemo(); free=true; index=0; render();});
$('#reset').addEventListener('click',()=>{activate();stopDemo();index=0;free=false;render();});
document.querySelectorAll('.instrument').forEach(button=>button.addEventListener('click',()=>{activate();voice=button.dataset.voice;document.querySelectorAll('.instrument').forEach(b=>{const active=b===button;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});sound(60);}));
// Parent gate: a pointer must remain down for a full three seconds.
let hold; const brand=$('#brand'); brand.addEventListener('pointerdown',e=>{if(e.button!==0)return; hold=setTimeout(()=>{$('#parent-dialog').showModal(); renderCustom();},3000);}); ['pointerup','pointercancel','pointerleave','contextmenu'].forEach(type=>brand.addEventListener(type,e=>{clearTimeout(hold);if(type==='contextmenu')e.preventDefault();}));
$('#close-modal').addEventListener('click',()=>$('#parent-dialog').close());
$('#midi-file').addEventListener('change',e=>{$('#file-name').textContent=e.target.files[0]?.name || 'MuseScore exports work great';});
function renderCustom(){const container=$('#custom-songs');container.replaceChildren(); if(custom.length){const heading=document.createElement('label');heading.textContent='Your added songs';container.append(heading);} custom.forEach(song=>{const row=document.createElement('div');row.className='custom-entry';const title=document.createElement('span');title.textContent=song.title;const remove=document.createElement('button');remove.type='button';remove.textContent='Remove';remove.addEventListener('click',()=>{if(!confirm(`Remove “${song.title}” from this device?`))return;const previous=custom;custom=custom.filter(s=>s.id!==song.id);if(!saveCustom()){custom=previous;return;}if(selected?.id===song.id){selected=library[0]||null;index=0;free=false;}renderCustom();render();});row.append(title,remove);container.append(row);});}
$('#song-form').addEventListener('submit',async e=>{e.preventDefault();$('#form-error').textContent='';const title=$('#song-name').value.trim(), text=$('#song-notes').value.trim(), file=$('#midi-file').files[0];if(!title){$('#form-error').textContent='Please give your song a name.';return;}try{let notes;if(text){notes=text.split(',').map(n=>n.trim()).filter(Boolean);if(!notes.length || notes.some(n=>!Number.isInteger(toMidi(n)) || toMidi(n)<MIN || toMidi(n)>MAX))throw Error('Please use valid notes from G3 to E5, separated by commas.');notes=notes.map(n=>toNote(toMidi(n)));}else if(file){notes=parseMidi(await file.arrayBuffer());}else throw Error('Add some notes or choose a MIDI file.');const song={id:'custom-'+Date.now()+'-'+Math.random().toString(36).slice(2),title,subtitle:'Your special song',emoji:'🎵',color:'blue',notes};custom.push(song);if(!saveCustom()){custom.pop();return;}selected=song;index=0;free=false;stopDemo();render();e.target.reset();$('#file-name').textContent='MuseScore exports work great';$('#parent-dialog').close();}catch(err){$('#form-error').textContent=err.message || 'Could not read that file.';}});
// Standard MIDI file reader: gather note-on events by track, then choose the track with the highest average playable pitch (excluding percussion).
function parseMidi(buffer){
 const d=new DataView(buffer);let p=0;const need=n=>{if(p+n>d.byteLength)throw Error('This MIDI file is incomplete.');};const str=n=>{need(n);let s='';while(n--)s+=String.fromCharCode(d.getUint8(p++));return s;};const u32=()=>{need(4);const v=d.getUint32(p);p+=4;return v;};const u16=()=>{need(2);const v=d.getUint16(p);p+=2;return v;};const byte=()=>{need(1);return d.getUint8(p++);};const vlq=()=>{let n=0,b,count=0;do{b=byte();n=(n<<7)|(b&127);if(++count>4)throw Error('Invalid MIDI timing.');}while(b&128);return n;};
 if(str(4)!=='MThd')throw Error('Please choose a valid MIDI file.');const headerLength=u32();if(headerLength<6)throw Error('Invalid MIDI header.');const format=u16(), tracks=u16();u16();if(format>1)throw Error('This MIDI format is not supported.');need(headerLength-6);p+=headerLength-6;const candidates=[];
 for(let t=0;t<tracks;t++){if(str(4)!=='MTrk')throw Error('Invalid MIDI track.');const length=u32(),end=p+length;if(end>d.byteLength)throw Error('This MIDI file is incomplete.');let running=0,time=0,events=[];while(p<end){time+=vlq();let status=byte(),first=null;if(status<128){if(!running)throw Error('Invalid MIDI event.');first=status;status=running;}else if(status<240)running=status;else running=0;
 if(status===255){byte();const len=vlq();p+=len;}else if(status===240||status===247){const len=vlq();p+=len;}else if(status>=240){throw Error('Unsupported MIDI event.');}else{const kind=status&240, channel=status&15;const a=first===null?byte():first;const b=(kind===192||kind===208)?0:byte();if(kind===144 && b>0 && channel!==9 && a>=MIN && a<=MAX)events.push({note:a,time});}if(p>end)throw Error('Invalid MIDI track length.');}
 if(events.length){events.sort((a,b)=>a.time-b.time||b.note-a.note);const melody=[];for(const event of events){if(!melody.length||melody[melody.length-1].time!==event.time)melody.push(event);}candidates.push({events:melody, average:melody.reduce((sum,e)=>sum+e.note,0)/melody.length});}p=end;}
 if(!candidates.length)throw Error('No playable melody notes found between G3 and E5.');candidates.sort((a,b)=>b.average-a.average);return candidates[0].events.map(e=>toNote(e.note));
}
(async function init(){buildKeyboard();try{const response=await fetch('./songs.json');if(!response.ok)throw Error('Could not load songs');library=await response.json();selected=library[0]||custom[0]||null;}catch(_){selected=custom[0]||null;$('#status').textContent='SONGS COULD NOT BE LOADED';}render();if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});})();
