export type Member = {id:number;name:string;email:string;admin:boolean;active:boolean}
export type Candidate = {id:number;member_id:number;name:string;category:'speaker'|'evaluator'}
export type Round = {id:number;title:string;kind:'weekly'|'championship';status:'draft'|'open'|'closed';created_at:string;closed_at:string|null;candidates:Candidate[]}
export type Count = Candidate & {votes:number}
export type Results = Record<'speaker'|'evaluator',{counts:Count[];winners:Count[]}>
export const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'
export async function api<T>(path:string, options:RequestInit = {}):Promise<T> {
  const token = typeof window !== 'undefined' ? sessionStorage.getItem('awards_token') : null
  const headers = new Headers(options.headers)
  if(token) headers.set('Authorization','Bearer '+token)
  if(options.body && !(options.body instanceof URLSearchParams)) headers.set('Content-Type','application/json')
  const response = await fetch(base+path,{...options,headers,cache:'no-store'})
  if(!response.ok) {
    const data = await response.json().catch(()=>({detail:'Request failed'}))
    throw new Error(typeof data.detail === 'string' ? data.detail : 'Please check your entries')
  }
  return response.json() as Promise<T>
}
export const post = (body?:unknown):RequestInit => ({method:'POST',body:body===undefined?undefined:JSON.stringify(body)})
