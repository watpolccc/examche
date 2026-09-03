const config=window.EXAM_PUBLIC_CONFIG||{};
let records=[],loading=false;
const $=selector=>document.querySelector(selector);
const esc=value=>{const div=document.createElement('div');div.textContent=value??'';return div.innerHTML};
const code=value=>String(value||'').trim().replace(/^'+/,'').replace(/^\d{4}\s*-\s*/,'').trim();
const isHigherVocational=record=>/^3/.test(code(record.code));
const special=r=>{const value=String(r.status||'').replace(/\s+/g,'');return ['ประเมินในสถานประกอบการ','ประเมินในภาคเรียน','ไม่มีการจัดสอบ'].find(item=>value.includes(item))||''};
const thaiDigits=value=>String(value||'').replace(/[๐-๙]/g,d=>'0123456789'['๐๑๒๓๔๕๖๗๘๙'.indexOf(d)]);
const minutes=value=>{const match=String(value||'').match(/(\d{1,2})[:.](\d{2})/);return match?+match[1]*60 + +match[2]:null};
const weekOf=r=>{const match=thaiDigits(r.week||(String(r.status||'').includes('สัปดาห์')?r.status:'')).match(/\d+/);return match?+match[0]:null};
function dateObject(value,time){
  const raw=String(value||'').trim();let y,m,d;
  const iso=raw.match(/(\d{4})-(\d{1,2})-(\d{1,2})/),slash=raw.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
  const months={'มค':1,'มกราคม':1,'กพ':2,'กุมภาพันธ์':2,'มีค':3,'มีนาคม':3,'เมย':4,'เมษายน':4,'พค':5,'พฤษภาคม':5,'มิย':6,'มิถุนายน':6,'กค':7,'กรกฎาคม':7,'สค':8,'สิงหาคม':8,'กย':9,'กันยายน':9,'ตค':10,'ตุลาคม':10,'พย':11,'พฤศจิกายน':11,'ธค':12,'ธันวาคม':12};
  const th=raw.replace(/\./g,'').match(/(\d{1,2})\s*(มกราคม|กุมภาพันธ์|มีนาคม|เมษายน|พฤษภาคม|มิถุนายน|กรกฎาคม|สิงหาคม|กันยายน|ตุลาคม|พฤศจิกายน|ธันวาคม|มค|กพ|มีค|เมย|พค|มิย|กค|สค|กย|ตค|พย|ธค)\s*(?:พศ)?\s*(\d{2,4})/);
  if(iso){y=+iso[1];m=+iso[2];d=+iso[3]}else if(slash){d=+slash[1];m=+slash[2];y=+slash[3]}else if(th){d=+th[1];m=months[th[2]];y=+th[3]}else return null;
  if(y<100)y+=y>50?2500:2000;if(y>2400)y-=543;const min=minutes(time);if(min===null)return null;
  return new Date(y,m-1,d,Math.floor(min/60),min%60);
}
const dayOf=r=>{const raw=String(r.date||''),names=['จันทร์','อังคาร','พุธ','พฤหัส','ศุกร์'];const named=names.findIndex(name=>raw.includes(name));if(named>=0)return named;const date=dateObject(r.date,r.start);return date?date.getDay()-1:-1};
function formatFullThaiDate(value,defaultDayName){
  const dayPrefix=defaultDayName?(defaultDayName.startsWith('วัน')?defaultDayName:`วัน${defaultDayName}`):'';
  if(!value)return dayPrefix;
  const str=String(value).trim();
  if(/^วัน/i.test(str)&&/(มกราคม|กุมภาพันธ์|มีนาคม|เมษายน|พฤษภาคม|มิถุนายน|กรกฎาคม|สิงหาคม|กันยายน|ตุลาคม|พฤศจิกายน|ธันวาคม|มค|กพ|มีค|เมย|พค|มิย|กค|สค|กย|ตค|พย|ธค)/.test(str))return str;
  const d=dateObject(str,'08:00');
  if(d&&!isNaN(d.getTime()))return new Intl.DateTimeFormat('th-TH',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(d);
  return str.startsWith('วัน')?str:(dayPrefix?`${dayPrefix}ที่ ${str}`:`วัน${str}`);
}
function extractDatePart(fullDate){
  if(!fullDate)return '';
  const match=fullDate.match(/\s*(?:ที่\s*)?(\d{1,2}\s+[^\s\d]+\s+\d{2,4})/);
  if(match)return match[1];
  return fullDate.replace(/^วัน[^\s0-9]+(ที่)?\s*/,'').trim();
}
const roomText=r=>r.exam_room?(String(r.exam_room).includes('ห้อง')?r.exam_room:`ห้องสอบ ${r.exam_room}`):'ห้องสอบ —';
function openDetails(group,week,day,fullDate){
  $('#detailTitle').textContent=`${fullDate||`วัน${day}`} (สัปดาห์ที่ ${week}) · ${group[0].start}–${group[0].end}`;
  $('#detailList').innerHTML=group.map(r=>`<article class="detail"><span class="code">${esc(code(r.code))}</span><h3>${esc(r.name)}</h3><p>ครูผู้สอน: ${esc(r.teacher)}</p><small>ห้องเรียน ${esc(r.room)} · ${esc(roomText(r))}</small><small>วันสอบ ${esc(r.date)} · ${esc(r.start)}–${esc(r.end)}</small>${r.note?`<p>หมายเหตุ: ${esc(r.note)}</p>`:''}</article>`).join('');
  $('#detailDialog').showModal();
}
function render(){
  const selected=$('#roomFilter').value,days=['จันทร์','อังคาร','พุธ','พฤหัสบดี','ศุกร์'],slots=Array.from({length:10},(_,i)=>450+i*60);
  const scheduleRecords=records.filter(record=>!isHigherVocational(record));
  const rooms=[...new Set(scheduleRecords.map(r=>String(r.room||'ไม่ระบุห้อง').trim()||'ไม่ระบุห้อง'))].sort((a,b)=>a.localeCompare(b,'th'));
  const current=selected;
  $('#roomFilter').innerHTML='<option value="">- เลือกห้องเรียน -</option>'+rooms.map(room=>`<option value="${esc(room)}">${esc(room)}</option>`).join('')+'<option value="__all__">ทุกห้องเรียน</option>';
  $('#roomFilter').value=(current==='__all__'||rooms.includes(current))?current:'';

  if(!current){
    $('#summary').innerHTML='<span>กรุณาเลือกห้องเรียนเพื่อดูตารางสอบ</span>';
    $('#schedules').innerHTML='';
    $('#empty').textContent='กรุณาเลือกห้องเรียนจากเมนูด้านบนเพื่อดูตารางสอบ';
    $('#empty').hidden=false;
    return;
  }

  const isAll=current==='__all__';
  const scoped=isAll?scheduleRecords:scheduleRecords.filter(r=>String(r.room||'ไม่ระบุห้อง').trim()===current);
  const exams=scoped.filter(r=>!special(r)&&r.date&&r.start&&r.end);
  const notes=scoped.filter(special);
  const detailGroups=[];

  const getDayFullDate=(week,dayIndex,dayName)=>{
    let found=exams.find(r=>weekOf(r)===week&&dayOf(r)===dayIndex&&r.date);
    if(!found)found=scheduleRecords.find(r=>weekOf(r)===week&&dayOf(r)===dayIndex&&r.date);
    return formatFullThaiDate(found?found.date:'',dayName);
  };

  const timeline=(week,dayIndex,fullDate)=>{
    let source=exams.filter(r=>weekOf(r)===week&&dayOf(r)===dayIndex);
    if(isAll){
      const grouped=source.reduce((all,r)=>{const key=`${r.start}-${r.end}`;(all[key]??=[]).push(r);return all},{});
      source=Object.values(grouped).map(group=>({base:group[0],group}));
    }else{
      source=source.map(r=>({base:r,group:[r]}));
    }
    const items=source.map(item=>{
      const start=Math.max(0,Math.floor((minutes(item.base.start)-450)/60)),end=Math.min(10,Math.ceil((minutes(item.base.end)-450)/60));
      return{...item,start,end};
    }).filter(item=>item.end>item.start).sort((a,b)=>a.start-b.start);
    const ends=[];
    items.forEach(item=>{let lane=ends.findIndex(end=>end<=item.start);if(lane<0)lane=ends.length;ends[lane]=item.end;item.lane=lane});
    return `<div class="timeline" style="--lanes:${Math.max(1,ends.length)}">${items.map(item=>{
      const id=detailGroups.push({items:item.group,week,day:days[dayIndex],fullDate})-1;
      return `<button class="exam${item.group.length>1?' stack':''}" data-detail="${id}" style="--start:${item.start};--span:${item.end-item.start};--lane:${item.lane}"><b>${item.group.length>1?`${item.group.length} รายวิชา`:esc(roomText(item.base))}</b><span>${item.group.length>1?'สอบพร้อมกัน':esc(item.base.name)}</span><small>${item.group.length>1?'แตะเพื่อดูทั้งหมด':esc(item.base.teacher)}</small></button>`;
    }).join('')}</div>`;
  };

  const mobile=(week)=>days.map((day,index)=>{
    const items=exams.filter(r=>weekOf(r)===week&&dayOf(r)===index).sort((a,b)=>minutes(a.start)-minutes(b.start));
    if(!items.length)return'';
    const fullDate=getDayFullDate(week,index,day);
    return `<div class="mobile-day"><h3>${esc(fullDate)}</h3>${items.map(r=>{
      const id=detailGroups.push({items:[r],week,day,fullDate})-1;
      return `<button class="mobile-exam" data-detail="${id}"><div class="time">${esc(r.start)}<span>${esc(r.end)}</span></div><div><small>${esc(roomText(r))}</small><b>${esc(r.name)}</b><p>${esc(r.teacher)}</p></div></button>`;
    }).join('')}</div>`;
  }).join('');

  const fmt=min=>`${String(Math.floor(min/60)).padStart(2,'0')}:${String(min%60).padStart(2,'0')}`;

  $('#schedules').innerHTML=[17,18].map(week=>{
    const weekExams=exams.filter(r=>weekOf(r)===week);
    return `<section class="week"><div class="week-head"><div><small>FINAL EXAM</small><h2>สัปดาห์ที่ ${week}</h2></div><b>${weekExams.length} รายการ</b></div><div class="desktop-grid"><div class="time-head"><b>วัน / เวลา</b>${slots.map(slot=>`<span>${fmt(slot)}<small>${fmt(slot+60)}</small></span>`).join('')}</div>${days.map((day,index)=>{
      const fullDate=getDayFullDate(week,index,day);
      const datePart=extractDatePart(fullDate);
      return `<div class="day-row"><div class="day-name" title="${esc(fullDate)}"><b>วัน${day}</b>${datePart?`<small>${esc(datePart)}</small>`:''}</div>${timeline(week,index,fullDate)}</div>`;
    }).join('')}</div><div class="mobile-list">${mobile(week)||'<p>ไม่มีรายการสอบ</p>'}</div></section>`;
  }).join('')+renderNotes(notes);

  document.querySelectorAll('[data-detail]').forEach(button=>button.onclick=()=>{
    const group=detailGroups[+button.dataset.detail];
    openDetails(group.items,group.week,group.day,group.fullDate);
  });
  $('#summary').innerHTML=`<span><b>${exams.length}</b> รายการสอบ</span><span><b>${notes.length}</b> รายการหมายเหตุ</span><span><b>${isAll?rooms.length:1}</b> ห้องเรียน</span>`;
  $('#empty').hidden=Boolean(exams.length||notes.length);
}
function renderNotes(items){
  if(!items.length)return'';const grouped=items.reduce((all,r)=>{const room=String(r.room||'ไม่ระบุห้อง').trim()||'ไม่ระบุห้อง';(all[room]??=[]).push(r);return all},{});
  return `<section class="notes"><h2>หมายเหตุรายห้อง</h2>${Object.entries(grouped).map(([room,list])=>`<div class="room-note"><b>${esc(room)}</b><ul>${list.map(r=>`<li><span>${esc(code(r.code))} ${esc(r.name)}</span><em>${esc(special(r))}</em></li>`).join('')}</ul></div>`).join('')}</section>`;
}
async function refresh(silent=false){
  if(loading)return;loading=true;
  try{
    if(!config.apiUrl)throw new Error('ยังไม่ได้ตั้งค่า Student API URL ใน config.js');
    const response=await fetch(config.apiUrl,{cache:'no-store',redirect:'follow'});if(!response.ok)throw new Error(`HTTP ${response.status}`);
    const payload=await response.json();if(!payload.ok)throw new Error(payload.error||'API ไม่พร้อมใช้งาน');
    records=Array.isArray(payload.data)?payload.data:[];render();$('#updatedAt').textContent=new Intl.DateTimeFormat('th-TH',{hour:'2-digit',minute:'2-digit'}).format(new Date());$('#syncDot').classList.remove('error');$('#errorBox').hidden=true;
  }catch(error){console.error(error);$('#syncDot').classList.add('error');if(!silent){$('#errorBox').textContent=error.message;$('#errorBox').hidden=false}}
  finally{loading=false}
}
$('#roomFilter').onchange=render;$('#closeDetail').onclick=()=>$('#detailDialog').close();
refresh();setInterval(()=>refresh(true),60000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refresh(true)});
