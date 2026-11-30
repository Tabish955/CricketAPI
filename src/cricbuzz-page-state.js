import {load} from 'cheerio';
/** Read inert Next Flight JSON; never evaluate scripts or follow arbitrary URLs. */
export function findPageObjects(html, predicate) {
 const $=load(html), found=[];
 function walk(value, depth=0){
  if(depth>35 || value==null)return;
  if(typeof value==='string'){
   try{walk(JSON.parse(value),depth+1)}catch{}
   for(const line of value.split('\n')){const at=line.indexOf(':');if(at>=0)try{walk(JSON.parse(line.slice(at+1)),depth+1)}catch{}}
  } else if(Array.isArray(value))value.forEach(x=>walk(x,depth+1));
  else if(typeof value==='object'){
   if(predicate(value))found.push(value);
   Object.values(value).forEach(x=>walk(x,depth+1));
  }
 }
 $('script:not([src])').each((_,n)=>{const t=$(n).text().trim();
 try{if(t.startsWith('self.__next_f.push(')&&t.endsWith(')'))walk(JSON.parse(t.slice(19,-1)));else if($(n).attr('type')==='application/json')walk(JSON.parse(t));}catch{}
 });
 return found;
}
