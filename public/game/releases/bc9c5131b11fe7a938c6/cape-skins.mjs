                                                                          
                                                                              
export function createCapeSkinPolicy(send) {
  let initialized = false;
  let probing = false;
  return {
    command(command) {
      return command.type === 'skin' && Number(command.skin) === 1001
        ? {...command, skin: 0}
        : command;
    },
    event(event) {
      if (event.type === 'loaded' && !event.bridgeReady && !initialized) {
        initialized = true;
                                                                             
                                                                             
        probing = true;
        try { send({type: 'skins'}); }
        finally { probing = false; }
      }
      if (probing && event.type === 'lobby') return false;
      if (event.type === 'skin-selected' && Number(event.skin) === 1001) {
                                                                           
                                                                              
        send({type: 'skin', skin: 0});
        return false;
      }
      return true;
    }
  };
}
