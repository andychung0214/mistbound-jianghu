export type Point = {x:number;z:number};
export type Rect = Point & {w:number;d:number};
export const bridgeCenters=[-14,0,14];
export const canalStart=5.8,canalEnd=10.4;
export const bridgeWidth=4.2;
export function blocks(region:number):Rect[]{
  const out:Rect[]=[];
  for(const z of [-16,-6,17])for(const x of [-16,-5.9,5.9,16]){
    if(region%3===1&&x===-16&&z===-16)continue;
    if(region%3===2&&x===16&&z===17)continue;
    out.push({x,z,w:7.15,d:z===17?6.1:6.3});
  }
  return out;
}
export const stalls:Rect[]=[
  {x:-7.3,z:-1.95,w:3.55,d:1.45},
  {x:6.25,z:-1.95,w:3.65,d:1.45},
  {x:17.3,z:-2,w:3.5,d:1.4},
  {x:-16,z:-11.05,w:3.6,d:1.5},
  {x:5.3,z:-11.05,w:3.4,d:1.5},
  {x:-6,z:13.3,w:3.6,d:1.4},
  {x:8,z:13.3,w:3.6,d:1.4},
];
export const trees:Point[]=[
  {x:-9.75,z:3.8},{x:5.75,z:4.5},{x:-18.6,z:4.7},{x:18.8,z:4.6},
  {x:-9.8,z:-10.75},{x:2.8,z:-10.8},{x:18.6,z:-11.25},
  {x:-10,z:12.6},{x:4.6,z:12.1},{x:19.2,z:13},
];
export function layout(region:number):{bounds:Rect;obstacles:Rect[];sites:Point[];spawn:Point}{
  const bounds={x:0,z:0,w:44,d:44};
  const obstacles=[...blocks(region),...stalls,...trees.map(p=>({...p,w:.65,d:.65}))];
  let left=-23;
  for(const center of [...bridgeCenters,23+bridgeWidth/2]){
    const right=center-bridgeWidth/2;
    obstacles.push({x:(left+right)/2,z:(canalStart+canalEnd)/2,w:right-left,d:canalEnd-canalStart});
    left=center+bridgeWidth/2;
  }
  const sites=[{x:-3.3,z:-.55},{x:-16,z:.35},{x:-3.8,z:-10.8},{x:13,z:-10.85},{x:12.5,z:2.85},{x:-15,z:12.25}];
  const shift=region===0?0:(region*5+Math.floor(region/4))%6;
  return {bounds,obstacles,sites:sites.map((_,i)=>sites[(i+shift)%6]),spawn:{x:-.25,z:2.85}};
}
