(()=>{
const scripts = {
 'Solo developer':['think read write terminal test pass done'],
 'Five helpers':['delegate wait plan review wait done','search read write edit test done','read review notes give done','install build terminal done','test fail debug test pass done','paint model audio review done'],
 'Nested handoff':['delegate wait receive done','delegate wait receive review done','read write test pass done','web notes give done'],
 'Research & implementation':['web plan delegate wait review done','search web read notes done','read edit write build done'],
 'Big refactor':['plan delegate wait review done',...Array.from({length:10},(_,i)=>['search read edit git done','write edit test build done','plan review notes git done'][i%3])],
 'Debugging':['terminal error debug edit test pass'],
 'Red to green':['test fail debug write test pass'],
 'Successful build':['install build terminal pass done'],
 'Waiting for input':['read plan approval approval approval wake write'],
 'Cancellation':['delegate wait cancel idle','write terminal cancel'],
 'Context compaction':['read write compact compact write'],
 'Disconnected':['web offline offline wake web'],
 'Rate limited':['write limit limit limit wake'],
 'Twenty helpers':['delegate wait review wait done',...Array.from({length:20},(_,i)=>['edit write git test done','web search review notes done','build test debug pass done','paint model audio plan done'][i%4])],
 'Celebration':Array(6).fill('pass highfive done wave photo'),
 'Lights out':Array(8).fill('sit stretch sleep sleep sleep sleep')
}
const names='Pip Kit Lumi Fern Byte Ash Rook June Nix Rue Milo Wren Nova Sunny Pico Blue Taro Fizz Orbit Sage'.split(' ')
window.Demo={names:Object.keys(scripts),rows(index,elapsed,viewer){
 const script=Object.values(scripts)[index]||Object.values(scripts)[0]
 const step=Math.floor(elapsed/2400)% (Math.max(...script.map(s=>s.split(' ').length))+1)
 return Array.from({length:viewer.action?viewer.count:script.length},(_,i)=>{
 const seq=(script[i]||script[0]).split(' ')
 const activity=viewer.action||seq[Math.min(step,seq.length-1)]
 const parent=index===2&&i>1?1:0
 return {id:'demo-'+i,parent:i?'demo-'+parent:null,name:i?names[i-1]||'Helper '+i:'Codex',activity,
 status:viewer.action?'active':activity==='done'?'completed':activity==='cancel'?'cancelled':'active',started:Date.now()-elapsed,updated:Date.now(),role:['Architect','Speedcoder','Researcher','Builder','Tester','Designer','Reviewer','Debugger'][i%8]}
 })
}}
})()
