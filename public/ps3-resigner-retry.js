// Bounded retry policy for temporary Worker/edge failures. Validation and
// authentication failures are intentionally not retried.
export const RATE_RETRIES=3;
export const SERVICE_RETRIES=4;
export const BATCH_PAUSE_MS=2500;
const MAX_BATCH_PAUSE_MS=8000;
const SERVICE_BACKOFF=[8,20,45,90];
export function retryableStatus(status,detail){
 return status===500||status===502||status===504||
  (status===503&&!detail)||([520,521,522,523,524].includes(status)&&!detail);
}
export function retryDelaySeconds({rate=false,attempt=1,retryAfter=null}={}){
 const base=rate?60:SERVICE_BACKOFF[Math.max(0,Math.min(SERVICE_BACKOFF.length-1,attempt-1))];
 const hint=Number.isFinite(retryAfter)&&retryAfter>=0?retryAfter:0;
 // Honor a longer server-requested wait and add a small safety margin.
 return Math.max(base,Math.ceil(hint))+2;
}
export function nextBatchPause(current=BATCH_PAUSE_MS,failed=false){
 return failed?Math.min(MAX_BATCH_PAUSE_MS,Math.max(BATCH_PAUSE_MS,current)*2):Math.max(BATCH_PAUSE_MS,current-500);
}
