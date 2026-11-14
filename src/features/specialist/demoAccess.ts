export function localDemoEnabled(config:string|undefined,hostname:string){return config==='1'&&['127.0.0.1','localhost','[::1]'].includes(hostname);}
export const specialistDemoEnabled=()=>localDemoEnabled(import.meta.env.VITE_APIP_SPECIALIST_DEMO_ENABLED,window.location.hostname);
