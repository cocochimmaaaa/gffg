                                                                      
import {r as React,j as jsx} from '/assets/client-Pp6hiLUC.js';
import {MatchFound,RoundResult,MatchResult,ChatBar,useChatMute} from '/assets/shop-v1/screens-2v2-6.mjs';
import {matchPhase,completedRounds,playerDistance,chatAllowed} from './match-state.mjs';
import {readEquipment} from '/assets/shop-v1/rs-shop-rs2.mjs';
import {cosmeticBack} from '/assets/shop-v1/cosmetic-slot-rs2.mjs';
import {resumeGame} from './game-focus.mjs';
const h=jsx.jsx;
                                                                                 
function useAction(key){
 const [state,setState]=React.useState(null),[failure,setFailure]=React.useState(null),current=React.useRef(null);
 const run=(fn,label)=>async(...args)=>{
  if(!fn||current.current?.key===key)return;
  const operation={key,label};current.current=operation;setState(operation);setFailure(null);
  try{return await fn(...args);}catch(e){if(current.current===operation)setFailure({key,message:e.message||'Please try again.'});}
  finally{if(current.current===operation)current.current=null;setState(previous=>previous===operation?null:previous);}
 };
 return {run,pending:state?.key===key,label:state?.key===key?state.label:null,error:failure?.key===key?failure.message:''};
}
export function MatchExperience(props){
 const {match:m,me,now=Date.now(),busy,gameLoaded,ready,decline,skipWait,onChat,onDismiss,onReplay,onQueue,renderName}=props;
 const phase=matchPhase(m,now);
 const action=useAction(m.id+':'+phase),chatAction=useAction(m.id+':'+phase);
 const error=action.error||chatAction.error;
 const [muted,toggleMute]=useChatMute();
 React.useEffect(()=>{document.body.classList.toggle('rs-round-playing',phase==='live');return()=>document.body.classList.remove('rs-round-playing');},[phase]);
 React.useEffect(()=>{if(phase==='live'&&gameLoaded&&!props.localFinished)return resumeGame({defer:true});},[m.id,phase,gameLoaded,props.localFinished]);
                                                                            
 if(phase==='cancelled'||!m.players?.some(p=>p.id===me?.id)||m.players.length!==2)return null;
 if(phase==='live'){
  const result=m.results?.[me.id];
  if(!props.localFinished&&!result)return null;
  const text=result?'Run saved · Waiting for the round to finish…':'Run ended · Confirming result…';
  return h('div',{className:'rs-run-confirmation',role:'status','aria-live':'polite',style:{position:'absolute',bottom:'20px',left:'50%',transform:'translateX(-50%)',maxWidth:'90%',padding:'10px 18px',borderRadius:'24px',background:'rgba(245,252,255,.94)',color:'#173b51',boxShadow:'0 3px 16px #1233',fontSize:'14px',fontWeight:800,textAlign:'center',pointerEvents:'none'},children:text});
 }
 const act=action.run;
 const rounds=completedRounds(m).map(r=>({...r,meters:Object.fromEntries(m.players.map(p=>[p.id,playerDistance(r,p.id)??0]))}));
 const match={...m,players:m.players.map(p=>p.id===me.id?{...p,skin:props.localSkin??p.skin,cosmetics:{back:cosmeticBack(readEquipment()),aura:readEquipment().aura}}:p),ready:m.ready||[],deadline:m.ready_deadline,starts:m.started,rounds,delta:m.deltas?.[me.id]??0};
 const chat={};if(!muted)for(const msg of m.chat||[])chat[msg.player_id||msg.playerId]=msg;
 const chatBar=chatAllowed(m,now)&&onChat?h(ChatBar,{onSend:chatAction.run(text=>onChat({id:crypto.randomUUID(),text}),'chat'),muted,onMute:toggleMute,disabled:chatAction.pending,error}):error?h('p',{role:'alert',children:error}):null;
 const shared={match,me:me.id,chat,chatBar,renderName,now,busy:busy||action.pending,pendingAction:action.label};
 if(phase==='ready'||phase==='between'&&!rounds.length)return h(MatchFound,{...shared,onAccept:act(ready,'accept'),onDecline:act(decline),acceptDisabled:!gameLoaded||now>=m.ready_deadline,onSkip:act(skipWait,'skip'),showSkip:phase==='between'&&!!m.skipAvailable,skipDisabled:!gameLoaded||m.skipVotes?.includes(me.id)});
 if(phase==='between')return h(RoundResult,{...shared,onSkip:act(skipWait,'skip'),showSkip:!!m.skipAvailable,skipDisabled:!gameLoaded||m.skipVotes?.includes(me.id)});
 if(phase==='complete')return h(MatchResult,{...shared,rematchAction:props.rematchAction,onQueue:act(onQueue),onReplay:act(onReplay),onClose:act(onDismiss),onReport:props.onReport});
 return h('div',{className:'gx-overlay',role:'dialog','aria-modal':true,'aria-label':'Match ended',children:h('section',{className:'gx-sheet',children:[props.nativeOutcome,h('button',{className:'gx-btn gx-primary',onClick:onDismiss,children:'Back to lobby'})]})});
}
