// 點穴時，本穴與四方相鄰穴位同時翻轉。從解答倒推，保證每局有解。
export class Meridian {
  slots=Array.from({length:16},(_,i)=>i);
  answer=new Set<number>();
  lit=new Set<number>();
  moves=0;
  hint=-1;
  constructor() {
    const shuffled=this.slots.slice();
    for(let i=15;i>0;i--){
      const n=Math.floor(Math.random()*(i+1));
      [shuffled[i],shuffled[n]]=[shuffled[n],shuffled[i]];
    }
    for(const n of shuffled.slice(0,4+Math.floor(Math.random()*5)))this.toggle(n);
    if(!this.lit.size)this.toggle(4);
    this.moves=0;
  }
  toggle(n:number){
    this.hint=-1;
    this.moves++;
    if(this.answer.has(n))this.answer.delete(n);else this.answer.add(n);
    for(const i of this.slots){
      if(Math.abs(i%4-n%4)+Math.abs((i>>2)-(n>>2))>1)continue;
      if(this.lit.has(i))this.lit.delete(i);else this.lit.add(i);
    }
  }
  assist(){ this.hint=Array.from(this.answer)[0]; }
}
