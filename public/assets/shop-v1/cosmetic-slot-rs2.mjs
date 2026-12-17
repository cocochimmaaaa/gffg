                                                                        
export const AURA_IDS=Object.freeze(['none','bat-black','sakura']);
export const cosmeticAura=(value={})=>AURA_IDS.includes(value?.aura)?value.aura:'none';
                                                              
export const BACK_IDS=Object.freeze(['none','cape','wings','eclipse','portal','night-black','night-white','name-aby','name-chima','name-ryd','name-hix','tinso-gold','podium-gold','podium-silver','japan-neon','godsave','clover']);
export function cosmeticBack(value={}){
 if(Object.hasOwn(value||{},'back'))return BACK_IDS.includes(value.back)?value.back:'none';
 if(value?.accessory==='portal')return 'portal';
 if(value?.accessory==='night-black'||value?.accessory==='night-white'||value?.accessory==='name-aby'||value?.accessory==='name-chima'||value?.accessory==='name-ryd'||value?.accessory==='name-hix'||value?.accessory==='tinso-gold'||value?.accessory==='japan-neon'||value?.accessory==='godsave'||value?.accessory==='clover'||value?.accessory==='podium-gold'||value?.accessory==='podium-silver')return value.accessory;
  if(value?.accessory==='none')return 'none';
 if(value?.accessory==='cape'||value?.cape)return 'cape';
 if(value?.accessory==='wings'||value?.wing)return (value.wingDesign||value.wing)==='eclipse'?'eclipse':'wings';
 return 'none';
}
export function avatarEquipment(value){
 const aura=cosmeticAura(value);return {...backEquipment(value),...(aura!=='none'?{aura}:{})};
}
function backEquipment(value){
 const back=cosmeticBack(value);
 return back==='portal'?{parts:['cape'],cape:'portal'}:back==='night-black'||back==='night-white'||back==='name-aby'||back==='name-chima'||back==='name-ryd'||back==='name-hix'||back==='tinso-gold'||back==='japan-neon'||back==='godsave'||back==='clover'||back==='podium-gold'||back==='podium-silver'?{parts:['cape'],cape:back}:back==='cape'?{parts:['cape'],cape:'classic'}:back==='none'?{parts:[]}:
 {parts:['wings'],wing:'classic',wingStyle:back==='eclipse'?6:0};
}
export function assertOwnedBack(back,owned){
 if(!BACK_IDS.includes(back))throw Error('Invalid back accessory.');
 if(back!=='none'&&!owned.includes(back))throw Error('This accessory is not owned.');
 return back;
}
