                                                                                   
export function applyReplayLook(send,run) {
  const raw=run?.cosmetics?.recorded===true?run.cosmetics.back:'none';const back=({'name-aby':'night-black','name-ryd':'night-black','name-chima':'night-white','name-hix':'night-white'}[raw]||raw);
  send('wing-style',{style:6});
  send('accessory-preview',{accessory:back==='portal'||back==='night-black'||back==='night-white'||back==='tinso-gold'||back==='japan-neon'||back==='podium-gold'||back==='podium-silver'?back:back==='cape'?'cape':back==='eclipse'?'wings':'none'});
}
