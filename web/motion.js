// Timeline policy. Gesture markers are relative to the beginning of a sequence.
(()=>{
const priority={idle:0,sleep:0,walk:2,give:3,receive:3,land:4,done:4,pass:4,fail:5,error:5,approval:5,cancel:6,carry:7}
const hold={give:.62,receive:.7,land:.35,done:.88,pass:.75,fail:.70,delegate:.65,wave:.66,carry:0}
const markers={give:[.38,'paper'],pass:[.24,'sparkle'],done:[.42,'sparkle'],land:[.1,'dust']}
const rest=['idle','watch','stretch','adjust','tap','sit','blink','coffee','yawn','clean','stretchBand']
function idle(seed,t){
 const i=Math.floor((t+seed%11)/5)
 return i%3===0?rest[((seed^(Math.imul(i,2654435761)))>>>0)%rest.length]:'idle'
}
function transition(a,target,time,clock,force){
 const elapsed=time-a.since
 if(a.action!==target&&(!a.action||force||elapsed>=(hold[a.action]??.36)||(priority[target]??1)>(priority[a.action]??1))){
 a.action=target;a.since=time;a.offset=clock;a.marker=null
 }
 const marker=markers[a.action]
 if(marker&&!a.marker&&clock-a.offset>=marker[0]){a.marker=marker[1];return marker[1]}
}
window.Motion={transition,idle,markers}
})()
