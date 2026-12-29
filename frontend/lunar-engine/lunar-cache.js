/* Weather Station Premium · Dynamic Lunar Engine · bounded LRU cache
   Christian Köhler, ursprünglicher Schöpfer und Projektgründer.
   Size-aware (bytes) with an optional dispose hook (canvas reset, ImageBitmap.close, URL revoke). */
export class LunarCache{
 constructor(limitBytes,limitEntries=Infinity,onDispose=null){this.limitBytes=limitBytes;this.limitEntries=limitEntries;this.onDispose=onDispose;this.map=new Map();this.bytes=0;this.hits=0;this.misses=0;this.evictions=0;}
 get(key){const e=this.map.get(key);if(!e){this.misses++;return undefined;}this.map.delete(key);this.map.set(key,e);this.hits++;return e.value;}
 peek(key){return this.map.get(key)?.value;}
 has(key){return this.map.has(key);}
 set(key,value,bytes=0,pinned=false){
  const old=this.map.get(key);if(old){this.map.delete(key);this.bytes-=old.bytes;if(old.value!==value)this.onDispose?.(old.value,key);}
  this.map.set(key,{value,bytes,pinned});this.bytes+=bytes;this.trim();return value;
 }
 pin(key,on=true){const e=this.map.get(key);if(e)e.pinned=on;}
 delete(key){const e=this.map.get(key);if(!e)return false;this.map.delete(key);this.bytes-=e.bytes;this.onDispose?.(e.value,key);return true;}
 trim(){
  for(const [key,e] of this.map){
   if(this.bytes<=this.limitBytes&&this.map.size<=this.limitEntries)break;
   if(e.pinned)continue;
   this.map.delete(key);this.bytes-=e.bytes;this.evictions++;this.onDispose?.(e.value,key);
  }
 }
 clear(){for(const [key,e] of this.map)this.onDispose?.(e.value,key);this.map.clear();this.bytes=0;}
 stats(){return {entries:this.map.size,bytes:this.bytes,limitBytes:this.limitBytes,hits:this.hits,misses:this.misses,evictions:this.evictions};}
}
