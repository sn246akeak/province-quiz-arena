import { getPlatformService } from '../skill-modules/platform-services/platform-service.mjs'

// The official identity service owns the single parent-frame listener, all
// account changes and credential refreshes. Only the room metadata lives here.
export const service=getPlatformService({
  initTimeoutMs:20000,
  ...(document.referrer ? {} : {targetOrigin:'https://craft.qq.com'})
})
let ctx=null
let parentOrigin=null
const waiters=new Set()
const runtimeListeners=new Set()
export function onRuntimeChange(listener){
  runtimeListeners.add(listener)
  return ()=>runtimeListeners.delete(listener)
}
service.on('room-context',({version,origin,context,resume})=>{
  parentOrigin=origin
  ctx={
    api:service.getApi(), app_id:service.getAppId(), player_name:service.getPlayerName(),
    version_id:version, room_context:typeof context==='string'?context:ctx?.room_context||'',
    resume_room_id:typeof resume==='string'?resume:ctx?.resume_room_id||''
  }
  for(const notify of waiters)notify()
  waiters.clear()
  for(const notify of runtimeListeners)notify()
})
service.on('dispose',()=>{
  ctx=null
  parentOrigin=null
  runtimeListeners.clear()
})
void service.init()
if(import.meta.hot)import.meta.hot.dispose(()=>service.dispose())

export async function getRuntime() {
  if (!ctx && service.getState()==='noop') throw Error('当前环境暂不支持联机')
  if (!ctx) await new Promise((resolve, reject) => {
    const done = () => { clearTimeout(timer); resolve() }
    const timer = setTimeout(() => {
      waiters.delete(done)
      reject(new Error("平台连接未就绪，联机暂不可用"))
    }, 5000)
    waiters.add(done)
  })
  return ctx
}

export async function resumeOriginalRoom(original) {
  await getRuntime()
  if (!original?.version_id || !original?.room_id) throw new Error("无法确认原房版本，请先退出原房")
  window.parent.postMessage({
    type: "multiplayer-resume-version",
    data: { version_id: original.version_id, room_id: original.room_id }
  }, parentOrigin === "null" ? "*" : parentOrigin)
}

export const onResumeFailure=listener=>service.on('room-resume-error',listener)

async function post(action,body) {
  const c=await getRuntime()
  const response=await service.request({
    path:'/api/room/'+action,
    body:{...body,app_id:c.app_id},
    timeoutMs:action==='create'?32000:action==='list'?3700:8500,
  })
  if(!response.ok || !response.data){
    throw Object.assign(new Error(response.message||'房间请求失败'),{
      action,data:response.data||{result:response.code}
    })
  }
  return response.data
}

let contextRequest = null
async function ensureRoomContext(force = false) {
  const c = await getRuntime()
  if (!c.version_id) throw new Error("请先打包固定版本，再使用联机")
  if (force) c.room_context = ""
  if (c.room_context) return c.room_context
  if (!contextRequest) {
    contextRequest = post("runtime-context", { version_id: c.version_id }).then(data => {
      if (data.version_id !== c.version_id || !data.room_context) throw new Error("联机版本凭据无效")
      c.room_context = data.room_context
      return c.room_context
    }).finally(() => { contextRequest = null })
  }
  return contextRequest
}

export async function roomCall(action, body = {}) {
  const c = await getRuntime()
  for (let attempt = 0; attempt < 2; attempt++) {
    const room_context = await ensureRoomContext(attempt === 1)
    try {
      return await post(action, { ...body, version_id: c.version_id, room_context })
    } catch (error) {
      // 缺失或过期上下文在执行开房前被拒绝；只补取一次，不更换版本。
      if (attempt !== 0 || error.data?.result !== "FORBIDDEN") throw error
    }
  }
}

export const createRoom = (game_mode, title) => roomCall("create", { game_mode, title })
export async function listRooms(game_mode) {
  const { items, total } = await roomCall("list", { game_mode })
  if (!Array.isArray(items) || items.some(item =>
    typeof item?.room_id !== "string" || !item.room_id
  )) {
    throw new Error("房间列表响应格式无效")
  }
  return { items, total }
}
export const joinRoom = (room_id) => roomCall("join", { room_id })
export const describeRoom = (room_id) => roomCall("describe", { room_id })
export const listGameModes = () => roomCall("list-gamemodes")

// roomType 与 maxPlayers 从根声明推导，只用于校验列表结果，不发给开房接口。
export async function checkMultiplayer(config) {
  const runtime=await getRuntime()
  if(!runtime.version_id)return {status:'no-fixed-version',modes:[]}
  const {items}=await listGameModes()
  if(!Array.isArray(items))throw Error('联机模式列表无效')
  const modes=Object.keys(config.gameModes).filter(name=>{
    const mode=config.gameModes[name]
    const entry=items.find(item=>item.game_mode===name)
    return entry?.room_type===mode.roomType &&
      entry.max_players===config.factionSets[mode.factionSet].teamOverall.totalPlayers
  })
  return {status:modes.length?'ready':'mode-unavailable',modes}
}
// 退出与取消只清理身份占用，不要求当前版本等于旧房版本。
export const leaveRoom = (room_id) => post("leave", { room_id })
