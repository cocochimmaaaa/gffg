                                                                                                
                                                                                            
                                                                                                 
const BACKS = new Set(['none','cape','eclipse','portal','night-black','night-white','name-aby','name-chima','name-ryd','name-hix','tinso-gold','japan-neon','godsave','clover','podium-gold','podium-silver']);
export function createEquipmentSync({read,apply,schedule=setTimeout,cancel=clearTimeout}) {
  let revision=0, busy=false, timer=null, retries=0, replay=false, disposed=false, current=null;
  const normalize = value => {
    if (!value || !Array.isArray(value.owned) || !BACKS.has(value.equipped)) throw Error('Invalid inventory');
    return value.equipped==='none'||value.owned.includes(value.equipped)?value.equipped:'none';
  };
  function arm(delay) { if(timer!==null)cancel(timer);timer=schedule(()=>{timer=null;void sync();},delay); }
  async function sync() {
    if(disposed||replay||busy)return;
    busy=true;const rev=revision;
    try {
      const back=normalize(await read());
      if(disposed||replay||rev!==revision)return;
      current=back;retries=0;apply(back);
    } catch {
                                                                                                
      if(!disposed&&!replay&&rev===revision&&retries<3)arm([1000,3000,10000][retries++]);
    } finally {
      busy=false;
      if(!disposed&&!replay&&rev!==revision)arm(100);
    }
  }
  return {
    refresh() { if(disposed)return;revision++;retries=0;if(!replay)arm(100); },
    hint(accessory) {
      if(disposed||replay)return;
      if(!busy && current!==null && accessory===(current==='eclipse'?'wings':current)) { apply(current);return; }
      this.refresh();
    },
    setReplay(value) {
      if(replay===value)return;replay=value;revision++;
      if(timer!==null){cancel(timer);timer=null;}
      if(!replay){if(current!==null)apply(current);arm(100);}
    },
    dispose() { disposed=true;revision++;if(timer!==null)cancel(timer); },
    get replay(){return replay;}
  };
}
