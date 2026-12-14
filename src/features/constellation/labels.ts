export interface LabelItem { id: string; name: string; x: number; y: number; visible: boolean; opacity?: number; memorial?: boolean; singleLine?: boolean; foreground?: boolean }
export interface LabelBox { left: number; right: number; top: number; bottom: number }
export interface SkyLabel { id: string; x: number; y: number; font: number; lineHeight: number; lines: string[]; box: LabelBox; leader: { x: number; y: number } }
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n))
// A person always owns this tier. Other arrivals cannot swap their label to
// another row. Siblings, friends and children also have separate physical lanes.
export const LABEL_TIERS:Record<string,number>={self:-1,partner:1,mom:-2,dad:1,brother:-3,sister:2,grandma:-1,grandpa:1,'kindergarten-friend':2,'grade-school-friend':2,'middle-school-friend':2,coworker:-6,'childhood-friend':-4,'first-love':-2,'college-friends':2,child:-2,daughter:3,'child-partner':1,'grandchild-1':-3,'grandchild-2':-4}
const hash=(id:string)=>[...id].reduce((n,c)=>n*31+c.charCodeAt(0),0)>>>0
function withPosition(label:SkyLabel,x:number,y:number,item:LabelItem):SkyLabel {
  const dx=x-label.x,dy=y-label.y
  const box={left:label.box.left+dx,right:label.box.right+dx,top:label.box.top+dy,bottom:label.box.bottom+dy}
  return {...label,x,y,box,leader:{x:clamp(item.x,box.left+4,box.right-4),y:item.y<box.top?box.top:box.bottom}}
}
export function layoutLabels(items:LabelItem[],width:number,viewHeight:number) {
  const unit=800/width,short=viewHeight/unit<500
  const normalFont = Math.min(35, 16 * unit), gap = 10 * unit
  const multiline = items.filter(item => item.visible && !item.singleLine && item.name.length > 11)
  const tallRows = multiline.length > 2 && !short
  const step = normalFont * (tallRows ? 2.16 : 1.08) + 11*unit
  const sources=new Map(items.map(item=>[item.id,item]))
  const labels:SkyLabel[]=[]
  for(const item of items) {
    if(!item.visible||item.x<104||item.x>788||item.y<15||item.y>viewHeight*.73)continue
    // In landscape, leave a row between Dad and the caption. A moving
    // name can cross Dad faster than horizontal collision easing can react.
    const passingRow = short && item.singleLine
    const font = passingRow ? Math.min(normalFont, viewHeight * .055) : normalFont
    const spaces=[...item.name.matchAll(/ /g)].map(m=>m.index)
    const split=spaces.sort((a,b)=>Math.abs(a-item.name.length/2)-Math.abs(b-item.name.length/2))[0]
    const lines=!item.singleLine&&item.name.length>11&&split!==undefined?[item.name.slice(0,split),item.name.slice(split+1)]:[item.name]
    const w=Math.max(...lines.map(line=>line.length))*font*.60+8*unit,h=lines.length*font*1.08+6*unit
    const shortTiers:Record<string,number>={sister:-5,daughter:-4,grandpa:1,'kindergarten-friend':2,coworker:-3,'college-friends':-4,'grandchild-2':-5}
    // If clamping below would put the name over its own star, use the
    // space above it. This matters where the foreground meets the captions.
    const fitsBelow = item.y + gap + h <= viewHeight * .74
    const below = fitsBelow && (['grandpa','partner'].includes(item.id) || (item.id === 'brother' && item.foreground && short))
    const tier=item.memorial?(below?1:-1):((short?shortTiers[item.id]:undefined)??LABEL_TIERS[item.id]??((hash(item.id)%3)+1)*(hash(item.id)%2?1:-1))
    const bottomLimit = viewHeight * (item.singleLine ? .795 : tallRows && tier > 1 ? .77 : .74)
    let top: number
    if (passingRow) top = viewHeight * .74 + 4
    else if (item.singleLine) top = Math.min(width > 700 ? item.y + font * 1.08 + 30 : viewHeight * .74, bottomLimit - h)
    else if (item.memorial && short && !item.foreground) top = 18
    else top = clamp(tier < 0 ? item.y - h - gap - (Math.abs(tier) - 1) * step : item.y + gap + (tier - 1) * step, 18, bottomLimit - h)
    const x=clamp(item.x,104+w/2,788-w/2),y=top+font
    labels.push({id:item.id,x,y,font,lineHeight:font*1.08,lines,box:{left:x-w/2,right:x+w/2,top,bottom:top+h},leader:{x:item.x,y:item.y<top?top:top+h}})
  }
  // Soft continuous separation within the owned tier, without choosing cells
  // or sorting nearest candidates. Separation is planned while names fade in.
  const memorials = items.filter(item => item.memorial)
  for(let pass=0;pass<24;pass++)for(let i=0;i<labels.length;i++) {
    // A remembered star still occupies space after its name has faded.
    for (const star of memorials) {
      const label = labels[i], { box } = label
      const padding = 4 * unit
      if (star.id === label.id || star.y < box.top - padding || star.y > box.bottom + padding) continue
      if (star.x < box.left - padding || star.x > box.right + padding) continue
      const half = (box.right - box.left) / 2
      const left = star.x - half - padding, right = star.x + half + padding
      const useLeft = right + half > 788 || (star.x > label.x && left - half >= 104)
      labels[i] = withPosition(label, clamp(useLeft ? left : right, 104 + half, 788 - half), label.y, sources.get(label.id)!)
    }
    for(let j=i+1;j<labels.length;j++) {
      const a=labels[i],b=labels[j],ab=a.box,bb=b.box
      const ox=Math.min(ab.right,bb.right)-Math.max(ab.left,bb.left)+24*unit
      const oy=Math.min(ab.bottom,bb.bottom)-Math.max(ab.top,bb.top)+4
      if(ox<=0||oy<=0)continue
      const ai=sources.get(a.id)!,bi=sources.get(b.id)!
      const direction=ai.x===bi.x?(hash(a.id)<hash(b.id)?-1:1):ai.x<bi.x?-1:1
      const push=ox*.51
      const ax=clamp(a.x+direction*push,104+(ab.right-ab.left)/2,788-(ab.right-ab.left)/2)
      const bx=clamp(b.x-direction*push,104+(bb.right-bb.left)/2,788-(bb.right-bb.left)/2)
      labels[i]=withPosition(a,ax,a.y,ai);labels[j]=withPosition(b,bx,b.y,bi)
    }
  }
  return labels
}
export class StableLabelLayout {
  private previous=new Map<string,{label:SkyLabel;starX:number;starY:number}>()
  private viewport=''
  private lastPoints=new Map<string,{x:number;y:number}>()
  update(items:LabelItem[],width:number,height:number,deltaSeconds:number) {
    const viewport=`${width}:${height}`
    if(viewport!==this.viewport || deltaSeconds < 0 || deltaSeconds > .5){this.previous.clear();this.lastPoints.clear();this.viewport=viewport}
    const dt=clamp(deltaSeconds,0,.1),blend=1-Math.exp(-dt/.3)
    // Plan separation ahead of the moving stars, so easing begins before
    // names touch, rather than responding only after an overlap occurs.
    const ahead=items.map(item=>{
      const previous=this.lastPoints.get(item.id)
      const vx=previous&&dt>0?(item.x-previous.x)/dt:0,vy=previous&&dt>0?(item.y-previous.y)/dt:0
      this.lastPoints.set(item.id,{x:item.x,y:item.y})
      return {...item,x:clamp(item.x+vx*.8,104,788),y:clamp(item.y+vy*.8,15,height*.73)}
    })
    const presentTargets=new Map(layoutLabels(items,width,height).map(label=>[label.id,label]))
    const targets=layoutLabels(ahead,width,height).map(label=>{
      const actual=items.find(item=>item.id===label.id)!,future=ahead.find(item=>item.id===label.id)!
      const present=presentTargets.get(label.id)
      const predicted=withPosition(label,label.x+actual.x-future.x,label.y+actual.y-future.y,actual)
      return present&&Math.abs(present.x-actual.x)>Math.abs(predicted.x-actual.x)?present:predicted
    })
    const visibleIds=new Set(targets.map(target=>target.id))
    for(const id of this.previous.keys())if(!visibleIds.has(id))this.previous.delete(id)
    return targets.map(target=>{
      const item=items.find(item=>item.id===target.id)!,old=this.previous.get(target.id)
      let label=target
      if(old) {
        // Follow the star directly. Only collision corrections ease slowly;
        // their maximum speed is 55 CSS pixels/second, independent of viewport.
        const x=old.label.x+item.x-old.starX,y=old.label.y+item.y-old.starY
        const limit=55*800/width*dt
        label=withPosition(target,x+clamp((target.x-x)*blend,-limit,limit),y+clamp((target.y-y)*blend,-limit,limit),item)
      }
      this.previous.set(item.id,{label,starX:item.x,starY:item.y})
      return label
    })
  }
}
