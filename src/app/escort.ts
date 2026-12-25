// 六條巡線上各有一名劫匪。位置和下一步均公開，讓玩家規劃鏢路。
export class Escort {
  readonly grid=Array.from({length:49},(_,i)=>i);
  readonly patrols:{row:boolean;lane:number;phase:number}[]=[];
  readonly parcels=new Set<number>();
  readonly rocks=new Set<number>();
  player=42;
  turn=0;
  moves=0;
  life=4;
  freeze=3;
  frozen=false;
  stage=1;
  message='';
  get won(){return this.stage>3;}
  get finished(){return this.life===0||this.won;}
  constructor(private rng=Math.random){this.route();}
  private route(){
    this.player=42;this.rocks.clear();this.parcels.clear();this.patrols.length=0;
    const pick=(n:number)=>Math.floor(n*this.rng());
    const rows=[1,2,3,4,5];
    const cols=rows.slice();
    for(let i=0;i<3+this.stage;i++){
      const row=i%2===0;
      const lanes=row?rows:cols;
      this.patrols.push({row,lane:lanes.splice(pick(lanes.length),1)[0],phase:pick(12)});
    }
    // 岩石只設於奇數行列交點，保留連通的道路。
    for(const pos of [8,10,12,22,24,26,36,38,40])if(pick(3))this.rocks.add(pos);
    for(const zone of [[2,9,15,16,17],[23,29,30,31,37],[18,19,25,32,33]]){
      this.parcels.add(zone[pick(zone.length)]);
    }
    this.message='收齊三件貨，送到右上角的驛站。';
  }
  patrol(offset:number){
    return this.patrols.map(p=>{
      const x=6-Math.abs((p.phase+this.turn+offset)%12-6);
      return p.row?p.lane*7+x:x*7+p.lane;
    });
  }
  get positions(){return this.patrol(0);}
  get forecast(){return this.patrol(this.frozen?0:1);}
  canGo(i:number){
    const distance=Math.abs((i%7)-(this.player%7))+Math.abs(Math.floor(i/7)-Math.floor(this.player/7));
    return !this.finished&&distance<=1&&i>=0&&i<49&&!this.rocks.has(i);
  }
  move(i:number){
    if(!this.canGo(i))return;
    const prev=this.player;
    this.player=i;this.moves++;
    if(this.frozen){this.freeze--;this.frozen=false;}else this.turn++;
    this.message=prev===i?'停步觀望。':'沿小徑前行。';
    if(this.positions.includes(i)){
      this.life--;this.message='被劫匪攔截，鏢車耐久 −1。';
      if(!this.life){this.message='鏢車損毀。再整旗鼓，另尋一條鏢路。';return;}
    }
    if(this.parcels.delete(i))this.message=this.parcels.size?'已取貨，還剩 '+this.parcels.size+' 件。':'貨物已齊，快到驛站交鏢！';
    if(i===6&&!this.parcels.size){
      this.stage++;
      if(this.won)this.message='三站平安抵達。';
      else{this.route();this.life=Math.min(4,this.life+1);this.freeze++;this.message='交鏢成功，修復鏢車並補充一次點穴。';}
    }
  }
}
