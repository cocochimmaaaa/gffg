                                                                             
                                                                                
export function subscribeGameEvents(getFrame, receive, env=window) {
  const origin=env.location.origin;
  let port=null, frame=null, stream=null, disposed=false;
  const timers=[];
  function close(){if(port){port.onmessage=null;port.close();}port=null;frame=null;stream=null;}
  function listen(e){
    const target=getFrame();
    if(e.isTrusted!==true||disposed||!target||e.source!==target||e.origin!==origin)return;
    if(e.data?.source==='ranked-game-bridge'&&e.data.type==='ready'&&typeof e.data.stream==='string'){
      if(port&&frame===target&&stream===e.data.stream)return;
      close();
      if(!env.MessageChannel)return;
      const ch=new env.MessageChannel();port=ch.port1;frame=target;stream=e.data.stream;
      const expected=stream,connected=port;
      port.onmessage=event=>{
        if(event.isTrusted!==true||disposed||port!==connected||getFrame()!==target||event.data?.stream!==expected||event.data?.source!=='ranked-game')return;
        receive({source:target,origin,data:event.data});
      };
      try{target.postMessage({source:'ranked-site',type:'bridge-connect',stream},origin,[ch.port2]);}
      catch{ch.port2.close();close();}
      return;
    }
                                                                              
                                                                           
    if(e.data?.source==='ranked-game'&&!(port&&frame===target&&stream===e.data.stream&&e.data.channel===true))receive(e);
  }
  env.addEventListener('message',listen);
  const probe=()=>{if(disposed||port)return;try{getFrame()?.postMessage({source:'ranked-site',type:'bridge-probe'},origin);}catch{}};
  probe();for(const delay of [250,1000])timers.push(env.setTimeout(probe,delay));
  return()=>{disposed=true;env.removeEventListener('message',listen);timers.forEach(t=>env.clearTimeout(t));close();};
}

export function createGameEventSender(env=window){
  const origin=env.location.origin,stream=env.crypto.randomUUID();let port=null,disposed=false;
  const ready=()=>{if(!disposed)env.parent.postMessage({source:'ranked-game-bridge',type:'ready',stream},origin);};
  function listen(e){
    if(e.isTrusted!==true||disposed||e.source!==env.parent||e.origin!==origin||e.data?.source!=='ranked-site')return;
    if(e.data.type==='bridge-probe'){ready();return;}
    if(e.data.type!=='bridge-connect'||e.data.stream!==stream||e.ports?.length!==1)return;
    port?.close();port=e.ports[0];port.start();
  }
  env.addEventListener('message',listen);ready();
  return{
    send(event){
      if(disposed)return;
      const data={source:'ranked-game',event,stream,channel:!!port};
      if(port)try{port.postMessage(data);}catch{port.close();port=null;data.channel=false;}
                                                                                 
                                                                              
      env.parent.postMessage(data,origin);
    },
    dispose(){disposed=true;env.removeEventListener('message',listen);port?.close();port=null;}
  };
}
