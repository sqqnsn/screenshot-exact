/** Original schematic fashion plates. All illustrations share the same mannequin.
 * Recipes come from the editorial data only. Never insert a search term or tag note
 * into the SVG. Prefix clip ids so multiple copies can sit on the same page.
 */
const windows: Record<string, string> = {
  figure: '-115 -4 230 417', length: '-98 -4 196 417', shape: '-120 -4 240 417',
  neck: '-72 38 144 108', waist: '-90 60 180 156', torso: '-82 47 164 145',
  sleeve: '-94 46 188 169', back: '-80 36 160 157', skirt: '-119 112 238 302',
  hem: '-102 194 204 220', train: '-120 88 240 337',
}
const stroke = '#412e40', pale = '#f8e7d2', skin = '#e6d6c4', skinLine = '#9c7f78'
const gold = '#e9bd80', fine = '#c999ac', deep = '#42253e'
const refPoints: Record<string, [number, number]> = {
  neckMark: [0, 76], shoulderMark: [-32, 68], armMark: [34, 88], chestMark: [0, 103],
  waistMark: [0, 133], hipMark: [24, 164], skirtMark: [-6, 238], edgeMark: [0, 326],
  openingMark: [0, 111], backMark: [0, 86],
}

export function dressDrawing(recipe: string, crop: string, key: string): string {
  const f = new Set(recipe.split(' '))
  const any = (...tokens: string[]) => tokens.some(t => f.has(t))
  if (any('tee')) { f.add('set'); f.add('trim'); f.add('shift') }
  if (any('shirt')) { f.add('collar'); f.add('buttons'); if (!any('long')) f.add('elbow') }
  if (any('coat','blazer')) { f.add('long'); f.add('jacket') }
  if (any('baby')) { f.add('empire'); f.add('gather'); f.add('full') }
  if (any('smock')) { f.add('chestyoke'); f.add('trapeze'); f.add('elbow') }
  if (any('tunic')) { f.add('splitneck'); f.add('easy'); if (!any('shortbell')) f.add('threequarter') }
  if (any('kaftan')) { f.add('easy'); if (!any('surplice')) f.add('v') }
  if (any('bubble')) f.add('full')
  if (any('chestMark')) f.add('dart')
  if (any('openingMark')) f.add('buttons')
  if (any('waistMark')) f.add('natural')
  if (any('jacket')) f.add('notch')
  if (any('milk')) { f.add('empire'); f.add('bustgather') }
  if (any('bowstrap','slip')) f.add('strap')
  if (any('tank')) { f.add('widestrap'); f.add('slim') }
  if (any('slip','pencil','sheath','mermaid','trumpet','bodycon','straight','cocoon','tulip')) f.add('slim')
  if (any('drop','blouse','cocoon')) f.add('easy')
  const uid = 'vg'+key.replace(/[^a-zA-Z0-9_-]/g,'')
  const path = (d:string, fill='none', line=stroke,w=1.25,extra='') =>
    '<path d="'+d+'" fill="'+fill+'" stroke="'+line+'" stroke-width="'+w+'" '+extra+'/>'
  const line = (d:string,c=fine,w=1.15,extra='') => path(d,'none',c,w,extra)
  const dot = (x:number,y:number,r=1.5,c=gold,edge='none') =>
    '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" stroke="'+edge+'" stroke-width="0.9"/>'
  const pair = (part:string) => part+'<g transform="scale(-1 1)">'+part+'</g>'
  const series = (n:number, fn:(i:number)=>string) => Array.from({length:n},(_,i)=>fn(i)).join('')
  const at = (x:number,y:number,g:string,s=1) => '<g transform="translate('+x+' '+y+') scale('+s+')">'+g+'</g>'
  const skinShape = (d:string) => path(d,skin,skinLine,1)
  const cloth=any('ivory')?'#c6a986':any('dark')?'#332c36':'#804c69'
  const lining=any('ivory')?'#a18065':'#563449'
  const shade=(d:string)=>path(d,deep,'none',0,'opacity=".28"')
  const material=(d:string)=>path(d,cloth)
  const panel=(d:string)=>path(d,'#ad7189',stroke,1)
  const glint=(d:string)=>line(d,pale,1.1,'opacity=".8"')
  const dash='stroke-dasharray="3 3"'
  const bow=(x:number,y:number,s=1)=>at(x,y,
    pair(path('M0 0 Q10 7 8 23 L13 21 Q10 9 2 0Z',gold,deep,1)+
    path('M0 0 Q16 -15 15 -3 Q19 6 1 2Z',gold,deep,1)+line('M2 0 L10 -3',deep,.7))+dot(0,0,3,gold,deep),s)
  const mark = Object.keys(refPoints).find(t=>f.has(t))
  // Joint landmarks. Hem depth never moves the figure.
  const h = crop==='shape'?401:any('micro')?211:any('mini')?235:any('knee')?284:any('tea')?350:any('ankle')?382:
    any('maxi')?393:any('floor','train','mermaid','trumpet','ball')?401:324
  const waist=any('empire')?109:any('high')?121:any('drop')?163:133
  const isBack=any('back')
  const easy=any('easy','shift','column','trapeze','straight','kaftan')
  const a=any('trapeze')?46:any('easy')?42:any('column')?34:any('shift')?39:any('straight')?33:26
  const b=any('ball')?110:any('full','robe')?89:any('widea','trapeze')?78:any('column')?40:any('easy')?49:any('straight','shift')?43:
    any('sheath','pencil','bodycon','cocoon','tulip','slim')?38:any('gentle')?50:63
  const width=any('ball')?110:any('mermaid','trumpet')?92:any('bubble')?56:any('pencil','bodycon')?32:
    any('cocoon','tulip')?35:any('robe')?(any('broad')?110:96):
    any('slip')?48:any('kaftan')?63:any('trapeze')?83:
    b<=49?b:Math.round(41+(b-41)*Math.min(1.21,(h-165)/159))
  const W=width, y=waist, w=any('drop')?41:any('empire')?32:any('high')?29:a
  const radius=(v:number)=>Math.min(W-2, (w-2)+(W-w)*(v-y)/(h-y))
  const skinPart=skinShape('M-9 44 Q-8 59 -15 61 L-38 68 Q-42 73 -35 94 Q-30 106 -25 132 C-29 144 -41 154 -39 178 L0 199 39 178 Q42 155 25 132 Q31 108 35 94 L38 68 15 61 Q8 59 9 44')
  const body=pair(skinShape('M0 185 Q-4 190 -4 211 L-8 266 Q-8 278 -7 286 Q-1 305 -10 343 L-14 378 Q-15 389 -10 398 Q-11 405 -22 402 Q-32 400 -26 393 L-21 381 Q-21 360 -28 324 Q-32 306 -26 286 L-30 263 Q-43 206 -39 170')+
      skinShape('M-36 68 C-52 69 -49 99 -56 131 Q-62 147 -62 181 L-67 195 L-65 214 Q-60 221 -59 211 L-58 197 L-55 202 Q-52 201 -54 193 L-56 183 Q-48 165 -46 143 L-33 97 Q-29 79 -36 68Z')+
      line('M-25 290 Q-17 294 -12 289 M-21 380 L-17 382 M-62 200 L-62 213',skinLine,.8))+
    skinPart+pair(line(isBack?'M-10 66 Q-22 80 -22 93':'M-25 69 Q-18 68 -5 74',skinLine,.9))+
    (isBack?line('M0 57 V114',skinLine,.7):'')+
    skinShape('M-17 28 C-19 -1 16 -3 17 21 Q18 44 3 52 Q0 54 -3 52 Q-15 44 -17 28Z')+
    (isBack?path('M-17 30 Q-18 5 0 5 Q21 6 16 34 Q12 45 0 48 Q-13 46 -17 30Z','#715557',stroke,1)+dot(0,10,8,'#715557',stroke):'')
  const ground=line('M-85 404 H85','#cbbeb1',.9)
  const guides=(crop==='length'?[284,324,382]:crop==='shape'?[133,284]:crop==='waist'?[133]:[])
  const rulers=guides.map(v=>line('M-97 '+v+' H97','#ac9186',.9,dash)).join('')
  // Upper boundary, read from left shoulder to right shoulder.
  const unsupported=any('tube','off')||(any('sweet','softheart','cup')&&!any('strap','widestrap'))
  const lowerNeck=any('lowback','vback','squareback','openback','cross','halterback','backcowl','racer')
  const cut=any('strap','widestrap','halter','halterv','bib','cutin')||lowerNeck
  const sideY=unsupported?87:cut?96:68
  let neck='L-15 63 Q0 87 15 63 L36 68'
  if(isBack) neck='L-14 63 Q0 71 14 63 L36 68'
  if(any('jewel','highneck','stand','roll','wing','frillcollar')) neck='L-11 61 Q0 68 11 61 L36 68'
  if(any('v','notch','shawl','vest','opencollar','sailor','plunge','highv','surplice','wrap','fixedwrap','buttonwrap','deepcross')) neck='L-13 63 L0 '+(any('highv')?77:any('plunge')?117:any('deepcross')?108:95)+' L13 63 L36 68'
  if(any('openround','scoop','deepu')) neck=any('deepu')?'L-13 63 C-13 129 13 129 13 63 L36 68':'L-21 64 Q0 '+(any('scoop')?124:102)+' 21 64 L36 68'
  if(any('square','squarelow','squarenarrow','frontstays','milk')) {
    const x=any('squarenarrow')?14:23,z=any('squarelow')?96:84
    neck='L-'+x+' 64 V'+z+' H'+x+' V64 L36 68'
  }
  if(any('boat','boatlow')) neck='L-30 66 Q0 '+(any('boatlow')?83:72)+' 30 66 L36 68'
  if(any('slant')) neck='L-30 66 Q-21 107 25 66 L36 68'
  if(any('queen'))neck='L-13 55 L-20 83 '+(any('pointed')?'L0 98 L20 83':'Q-10 76 0 87 Q10 76 20 83')+' L13 55 L36 68'
  if(any('splitneck'))neck='L-14 63 Q-10 73 -4 73 L0 '+(any('extended')?102:85)+' L4 73 Q10 73 14 63 L36 68'
  if(any('cowl','deep','offset','shallow')&&!any('sheer')) neck=any('offset')?'L-25 65 C-16 76 21 129 24 65 L36 68':'L-23 65 Q0 '+(any('shallow')?87:any('deep')?139:111)+' 23 65 L36 68'
  if(cut)neck='Q-24 84 -22 76 Q0 '+(any('cowl')?119:any('tank')?120:100)+' 22 76 Q24 84 36 96'
  if(any('bib'))neck='L-24 91 L-23 78 '+(any('curve')?'Q0 91 23 78':'H23')+' L24 91 L36 96'
  if(any('halterv'))neck='Q-21 81 -10 58 L0 97 L10 58 Q21 81 36 96'
  if(any('halter','cutin')) neck='Q-21 81 -10 58 Q0 61 10 58 Q21 81 36 96'
  if(unsupported)neck='Q0 92 36 87'
  if(any('sweet','softheart'))neck='Q-17 70 0 '+(any('softheart')?84:92)+' Q17 70 36 87'
  if(any('sweet')&&cut)neck='Q-20 67 0 89 Q20 67 36 96'
  if(any('asym','onearm','onestrap'))neck='L-22 64 Q-6 83 36 92'
  if(lowerNeck)neck=any('vback')?'L-24 66 L0 130 L24 66 L36 96':
    any('lowback')?'L-24 66 C-22 144 22 144 24 66 L36 96':
    any('squareback')?'L-24 66 V112 H24 V66 L36 96':
    any('backcowl')?'L-24 66 Q0 '+(any('shallowback')?106:156)+' 24 66 L36 96':
    'Q0 138 36 96'
  const start='M-36 '+sideY+' '+neck
  const rightY=any('asym','onearm','onestrap')?92:sideY
  const shoulder=(s:number,v:number)=>v>=87?'':' Q'+(s*30)+' 84 '+(s*36)+' 98'
  // Two mirrored side curves, with a single continuous fill beneath surface details.
  function flank(s:number) {
    const edges:number[][]=[]
    const p=(...values:number[])=>edges.push(values.map((v,i)=>i%2===0?s*v:v))
    if(any('trapeze')){p(50,149,W,h)}
    else if(any('robe')){p(31,115,26,133);p(68,140,W-5,173);p(W,260,W,h)}
    else if(any('cocoon')){p(62,185,54,231);p(51,275,W,h)}
    else {
      if(any('empire'))p(36,100,32,109)
      else if(any('blouse')){p(52,y-6,w,y);p(w-2,y+2,w-2,y+4)}
      else if(any('kaftan'))p(44,120,47,144)
      else p(easy?38:29,115,a,133)
      if(any('ball')){p(77,141,91,203);p(107,255,W,h)}
      else if(any('bubble')){p(102,202,82,h-29);p(80,h-5,W,h)}
      else if(any('full')){p(46,157,W,h)}
      else if(any('tulip')){p(60,155,47,200);p(38,242,W,h)}
      else if(any('empire','kaftan','drop','shift','straight','easy','column','blouse')) {p(Math.max(w+1,41),173,Math.max(w+1,41),184);p(42,206,W,h)}
      else {
        p(40,151,40,175)
        if(any('mermaid','trumpet')) {const z=any('mermaid')?297:237;p(38,z-29,any('mermaid')?26:35,z);p(41,h-43,W,h)}
        else if(any('bodycon'))p(31,219,W,h)
        else p(42,190,W,h)
      }
    }
    return edges
  }
  const R=flank(1), L=flank(-1)
  const right=R.map(q=>'Q'+q.join(' ')).join(' ')
  const left=L.map(([cx,cy],i)=>'Q'+cx+' '+cy+' '+(i===0?'-36 '+Math.max(98,sideY):L[i-1]!.slice(2).join(' '))).reverse().join(' ')
  let edge='Q0 '+(h+7)+' '+(-W)+' '+h

  if(any('hanky'))edge='L'+(W*.72)+' '+(h+37)+' L'+(W*.4)+' '+(h-5)+' L0 '+(h+(any('short')?17:42))+' L'+(-W*.48)+' '+(h-5)+' L'+(-W*.76)+' '+(h+37)+' L'+(-W)+' '+h
  if(any('scallop')){
    const n=any('fine')?14:7
    edge=series(n,()=> 'q-'+(W/n)+' '+(any('fine')?8:16)+' -'+(W*2/n)+' 0 ')
  }
  if(any('hilow'))edge=(any('angular')?'L0 '+(h-65)+' L':'Q0 '+(h-(any('extended')?174:99))+' ')+(-W)+' '+h
  if(any('petal'))edge='Q0 '+(h-3)+' '+(any('offsetedge')?18:0)+' '+(h-48)+' Q-32 '+h+' '+(-W)+' '+h
  const hemEnd=any('diagonal')?h-(any('extended')?95:58):h
  if(any('diagonal')){edge=(any('curve')?'Q-10 '+(h+3)+' ':'L')+(-W)+' '+hemEnd}
  const D=start+shoulder(1,rightY)+right+edge+left+(sideY<87?' Q-30 84 -36 68':'')+'Z'
  let behind='', rear='', inside='', over=''
  const thread=(x1:number,y1:number,x2:number,y2:number,size:number)=>line('M'+x1+' '+y1+' L'+x2+' '+y2,stroke,size+1.8)+line('M'+x1+' '+y1+' L'+x2+' '+y2,cloth,size)
  if(any('strap','widestrap','bib','openback')&&!any('lowback'))behind+=pair(thread(23,66,any('openback')?28:21,any('openback')?106:89,any('widestrap','bib','openback')?7:2.4))
  if(any('bowstrap'))over+=pair(bow(23,65,.65))
  if(any('cross'))behind+=pair(thread(24,65,-25,110,any('broad')?9:3)+(any('double')?thread(17,64,-31,107,2):''))
  if(any('halterback'))over+=bow(0,64,.8)+(any('extended')?line('M-4 70 L-8 107 M5 69 L11 99',deep,2):'')
  if(any('openback'))behind+=line('M-25 69 H25',cloth,6)
  if(any('bridge'))over+=line('M-28 86 H28',cloth,4)
  if(any('racer'))behind+=material('M-25 65 L-12 62 Q0 67 12 62 L25 65 Q0 91 '+(any('broad')?'34':'18')+' 118 H-'+(any('broad')?'34':'18')+' Q0 91 -25 65Z')
  if(any('hilow'))rear+=path('M-44 194 L44 194 L'+W+' '+h+' Q0 '+(h+30)+' '+(-W)+' '+h+'Z',lining)
  if(any('train'))behind+=path('M-32 155 Q-37 304 -103 391 Q-120 421 0 420 Q120 421 103 391 Q37 304 32 155Z',lining,stroke,1.2,any('short')?'transform="translate(0 85) scale(.71 .78)"':'')+
    pair(line('M35 263 Q42 389 83 403',fine,1.4))
  inside+=shade('M-51 52 L-27 78 Q-38 95 -21 131 Q-41 158 -20 410 H-120Z')+
    shade('M25 87 Q33 110 21 137 Q39 158 33 407 H120 V52Z')
  if(!any('diagonal','hilow','hanky','petal','scallop'))inside+=line('M-118 '+(h-10)+' Q0 '+(h+5)+' 118 '+(h-10),fine,1)
  if(any('backcowl','cowl','offset','deep','shallow')&&!any('sheer')){
    const low=any('backcowl')?(any('shallowback')?85:111):any('deep')?102:any('shallow')?77:any('slip')?98:88
    const dx=any('offset')?10:0
    inside+=series(any('deep')?4:3,i=>line('M-24 '+(70+i*4)+' Q'+(dx*2)+' '+(low*2-63+i*7)+' 24 '+(68+i*3),i===1?deep:pale,i===1?1.7:1.15))
    if(any('support'))inside+=pair(line('M24 69 Q17 98 19 129 L8 133',gold,2,dash))+line('M-24 110 Q0 120 24 110',gold,2,dash)
  }
  if(any('inset')&&any('plunge','bib','vest'))behind=path('M-38 68 L-11 61 Q0 74 11 61 L38 68 L30 117 H-30Z',any('inset')?'#d6c3ad':skin,skinLine,.8)+behind

  // Sleeves are placed behind the armhole, so the join remains legible.
  let sleeve=''
  const clothSleeve=(d:string)=>path(d,any('contrast')?'#bd8b81':cloth)
  const standard=(x:number,z:number)=>clothSleeve('M35 67 Q48 65 50 93 L'+(x+7)+' '+z+' L'+(x-6)+' '+(z-2)+' L32 87Z')
  if(any('set','elbow','long','threequarter','wristcuff','bracelet','raglan','dropped','onearm','coldlong')){
    const [sx,sy]:[number,number]=any('set','short')?[45,110]:any('elbow')?[51,136]:any('threequarter')?[55,158]:any('bracelet')?[57,172]:[59,185]
    sleeve=standard(sx,sy)+line('M'+(sx-5)+' '+(sy-6)+' l12 2',fine)
    if(any('wristcuff','bracelet'))sleeve+=panel('M51 '+(sy-(any('deepcuff')?25:12))+' L64 '+(sy-(any('deepcuff')?23:10))+' L65 '+sy+' L52 '+(sy-1)+'Z')+dot(61,sy-6)
    if(any('raglan'))over+=pair(path('M13 63 L37 67 Q45 75 47 86 L36 99Z',any('contrast')?'#bd8b81':cloth,'none')+line('M13 63 L36 99',pale))
    if(any('dropped'))sleeve+=panel('M32 66 Q51 66 50 97 L35 93Z')+line('M36 92 L50 96',pale,1.5)
  }
  if(any('smallcap','cap'))sleeve=clothSleeve(any('smallcap')?'M34 67 Q44 65 49 76 L34 86Z':'M34 67 Q48 65 52 85 Q42 81 33 93Z')
  if(any('flutter','longflutter'))sleeve=clothSleeve('M33 68 Q48 62 63 96 Q56 89 51 101 Q45 96 35 108Z')+line('M39 72 Q50 83 51 101 M36 78 L41 98')+
    (any('double','longflutter')?panel('M34 106 Q46 88 55 97 L66 120 Q56 115 52 123 Q44 117 39 123Z')+line('M46 101 L52 123',pale):'')
  const puff=clothSleeve('M33 68 C55 47 75 89 54 110 Q47 115 36 106 Q24 91 33 68Z')+
    line('M36 68 Q48 61 55 82 M54 107 L56 96 M48 109 L48 100 M41 108 L39 100')+
    panel('M36 105 L55 109 L54 114 L36 111Z')
  if(any('puffsmall','puff','elbowpuff'))sleeve=any('puffsmall')?at(9,20,puff,.71):any('elbowpuff')?'<g transform="translate(0 -32) scale(1 1.5)">'+puff+'</g>':puff
  if(any('bishop','thinbishop','peasant')) {
    sleeve=any('short')?clothSleeve('M32 66 Q64 70 61 134 L42 132 L31 91Z')+line('M41 129 L60 132',pale,2):
    clothSleeve('M33 67 Q48 64 51 98 Q'+(any('thinbishop')?68:91)+' 166 66 178 Q44 185 43 158 L34 96Z')+
    line('M39 82 Q45 128 54 175 M46 97 Q68 148 62 170 M58 173 L55 158')+
    panel(any('deepcuff')?'M47 155 L70 157 L65 187 L52 185Z':'M50 174 L67 175 L65 187 L52 185Z')
    if(any('peasant'))inside+=pair(line('M12 63 L36 96 M18 64 L22 80 M24 65 L30 81',pale,.9))+line('M-36 69 Q0 91 36 69',gold,1.6)
  }
  if(any('shortbell','bell','flouncesleeve')){
    sleeve=any('shortbell')?clothSleeve('M32 66 Q50 69 53 95 L72 140 Q58 133 36 137 L31 87Z')+
      line('M44 86 L54 135'):clothSleeve('M34 67 Q46 66 53 116 L83 189 Q68 183 38 185 L41 126 L31 89Z')+
      line('M48 115 L65 185 M46 132 L49 178')
    if(any('seambell'))sleeve+=line('M40 126 L57 130',gold,1.9)
    if(any('flouncesleeve')){
      const hem=panel('M38 114 L54 115 L73 144 Q64 139 58 147 Q51 142 45 147 L35 144Z')+line('M48 118 L59 146 M44 122 L44 146',pale)
      sleeve=standard(46,116)+(any('double')?at(2,21,hem):'')+hem
      if(any('short'))sleeve=at(3,8,sleeve,.84)
    }
  }
  if(any('dolman','dolmanshort','kaftan','angel')){
    sleeve=clothSleeve(any('kaftan')?'M32 66 Q60 72 83 139 L38 151 L23 95Z':any('angel')?
       (any('short')?'M34 66 Q54 66 79 137 L36 105Z':'M34 66 Q56 59 88 200 Q49 157 32 104Z'):
       any('dolmanshort')?'M31 67 Q57 72 67 128 L29 151Z':'M34 67 Q50 64 66 183 L52 185 Q51 153 26 144Z')
    sleeve+=line('M40 74 L53 112 M36 76 L40 106')+(any('double')?line('M37 91 Q49 129 80 162',pale,2):'')
    if(any('deepcuff'))sleeve+=panel('M46 157 L61 155 L67 184 L52 186Z')
  }
  if(any('gigot','smallgigot'))sleeve=standard(58,188)+clothSleeve(any('smallgigot')?'M34 69 Q68 44 56 130 L44 128 Q26 102 34 69Z':'M33 68 C59 21 95 82 56 130 L43 128 Q20 95 33 68Z')+
    line('M42 68 Q54 64 56 112 M39 79 Q40 106 48 124 M43 128 L56 131')+(any('deepcuff')?line('M47 148 L60 150',gold,2):'')
  if(any('juliet'))sleeve=(any('short')?standard(51,139):any('lowerpuff')?clothSleeve('M36 91 L60 98 Q86 159 64 182 L51 180Z'):standard(59,185))+puff
  if(any('petalsleeve')){
    sleeve=clothSleeve('M33 66 Q58 67 53 111 Q37 103 32 81Z')+panel('M34 66 Q55 67 55 96 Q34 96 34 66Z')
    if(any('extended'))sleeve='<g transform="translate(0 -37) scale(1 1.56)">'+sleeve+'</g>'
  }
  if(any('splitsleeve'))sleeve=clothSleeve('M33 68 Q59 53 68 186 L49 185 L34 99Z')+skinShape(any('extended')?'M41 77 Q60 101 59 181 Q44 137 41 77Z':'M41 77 Q53 90 55 137 Q41 119 41 77Z')
  if(any('cold','coldwide','coldlong'))sleeve=skinShape('M35 69 Q48 68 50 91 L36 87Z')+clothSleeve('M35 87 L52 91 L58 119 L36 115Z')
  if(any('coldwide'))sleeve+=thread(32,66,42,92,9)
  if(any('wristfrill'))sleeve+=panel('M51 180 L66 181 L74 199 Q68 193 63 199 L56 196 L49 199Z')
  behind+=any('onearm')?'<g transform="scale(-1 1)">'+sleeve+'</g>':pair(sleeve)
  if(any('off'))over+=material('M-51 85 Q0 89 51 85 L52 101 Q0 105 -52 101Z')
  if(any('fold'))over+=panel(any('off')?'M-51 84 Q0 91 51 84 L52 95 Q0 103 -52 95Z':'M-31 65 Q0 73 31 65 L35 75 Q0 87 -35 75Z')
  if(any('onestrap'))over+=skinShape('M-35 67 L-26 65 L-22 73 L-33 84Z')+thread(-25,65,-20,83,3)
  // Panel seams, shaping, waist position and surface.
  if(any('blocks'))inside+=path('M-39 59 H1 V136 H-39Z',gold)+path('M2 135 H94 V218 H2Z',lining)+line('M-42 101 H45 M1 60 V278 M-45 136 H45',deep,3)
  if(any('sideblocks'))inside+=pair(path('M20 63 Q5 97 18 178 H42 V60Z',gold))
  if(any('diagblock'))inside+=path('M-39 58 L44 136 V60Z',gold)
  if(any('rib')){const n=any('broad')?15:33;inside+=series(n,i=>line('M'+(i-(n-1)/2)*(any('broad')?5:2.5)+' 50 v370',fine,.8))}
  if(any('pull'))inside+=pair(series(4,i=>line('M37 '+(125+i*8)+' l-23 5',gold,1,dash)))
  if(any('bands'))inside+=series(17,i=>line('M-43 '+(81+i*12)+' q43 8 86 0',pale,1.6))
  if(any('dart'))inside+=pair(line('M11 97 L8 133 L11 157 L13 133Z',gold))
  if(any('bustdart'))inside+=pair(line('M40 109 L17 98 L38 102',gold))
  if(any('princess','longprincess','armprincess'))inside+=pair(line((any('armprincess')?'M36 88 Q21 82 15 95':'M20 63 Q18 77 15 95')+' Q8 108 11 132 '+(any('longprincess')?'L28 407':'L14 157'),any('trim')?pale:gold,any('trim')?2.5:1.3))
  if(any('corset'))inside+=pair(line('M23 66 Q10 91 13 138 M28 72 L21 143 M6 77 L4 144',gold,1.4)+line('M26 66 Q13 91 16 138 M9 77 L7 144',pale,.5))
  if(any('cup','corset'))inside+=pair(panel('M0 95 Q11 74 32 87 Q31 114 6 106Z')+(any('cupseam')?line('M15 83 Q24 93 16 107',pale):''))
  if(any('drape','ruche','midruche'))inside+=series(7,i=>{
    const end=any('midruche')?0:-30
    const section=line('M36 '+(75+i*7)+' Q5 '+(any('drape')?100+i*7:82+i*10)+' '+end+' '+(any('drape')?126+i*2:95+i*5),i%2?deep:pale,1.15)
    return any('midruche')?pair(section):section
  })
  if(any('neckgather','waistgather','bustgather'))inside+=series(12,i=>{
    const x=(i-5.5)*3.5, top=any('neckgather')
    return line('M'+x+' '+(top?66:waist)+' l'+x/3+' '+((top?1:-1)*(10+i%3*5)),i%2?deep:fine)
  })
  if(any('chestyoke'))inside+=path('M-48 48 V82 '+(any('curve')?'Q0 100 48 82':'H48')+' V48Z',any('inset')?'#c1a5a1':lining,pale)
  if(any('blouse'))inside+=shade('M-50 '+(y-9)+' q50 -3 100 0 l-8 16 h-78Z')+line('M-45 '+(y-5)+' q50 12 90 0',fine)
  if(any('natural','drop','high','empire','belt','full','sash','dart','corset','yoke','gather','peplum','pleats','ball','skirtpeplum','bib','surplice','deepcross','waistgather','fixedwrap','smoke')&&!any('basque','softpoint','anglewaist','bodycon'))inside+=line('M-62 '+y+' Q0 '+(y+(any('curve')?19:4))+' 62 '+y,gold,1.3)
  if(any('basque','softpoint','anglewaist','swoop'))inside+=path('M-43 '+(any('anglewaist','swoop')?105:121)+' '+(any('anglewaist')?'L45 159':any('swoop')?'Q-12 156 44 136':any('curve')?'Q-8 130 0 161 Q9 130 42 121':'L0 '+(any('softpoint')?143:157)+' L44 121')+' V40 H-44Z',lining,gold,1.5,'fill-opacity=".28"')
  if(any('belt','sash')){const t=any('sash')?16:7;inside+=path('M-51 '+(y-t/2)+' h102 v'+t+' h-102Z',deep,gold,1)+path('M-5 '+(y-t/2)+' h10 v'+t+' h-10Z','none',gold,1.7)}
  if(any('tie','wrap'))over+=line('M-27 '+y+' Q2 '+(y+2)+' 26 '+(y-1),gold,3)+bow(24,y,.83)
  if(any('surplice','wrap','deepcross','fixedwrap','buttonwrap')) {
    const cross = any('deepcross') ? 108 : 95
    inside+=line('M-14 64 L0 '+cross+' L24 '+y+' M14 64 L0 '+cross,pale,1.6)
    if(any('surplice','deepcross')) inside+=shade('M0 '+cross+' L27 133 L-26 133Z')
  }
  if(any('openedge'))inside+=path('M28 133 L-14 '+h+' H7Z',lining,gold,1,dash)
  if(any('fixedwrap'))inside+=line('M-28 135 H28 M18 134 l-7 16',pale,1.3,dash)
  if(any('buttonwrap'))over+=dot(20,132,3.7,gold,deep)
  if(any('vest','jacket'))inside+=path('M-40 62 V122 L-12 148 L0 132 L12 148 L40 122 V59Z',lining,fine,1.2,'fill-opacity=".6"')
  if(any('milk'))over+=bow(0,84,.58)
  if(any('bolero'))inside+=pair(panel(any('straightedge')?'M10 59 L9 111 H41 V57Z':'M16 59 Q-3 103 40 112 L46 57Z'))
  if(any('peplum','skirtpeplum')){
    const p=panel(any('petalshape')?'M-29 133 H29 L48 173 Q14 184 0 149 Q-14 184 -48 173Z':'M-28 133 H28 L47 '+(any('diagonal')?152:174)+(any('curve')?' Q0 148 -47 174Z':' Q0 189 -47 174Z'))+pair(line('M12 134 L26 174',fine))
    over+=(any('double')?at(0,11,p):'')+p
  }
  if(any('struct','crisp'))inside+=pair(shade('M17 134 L31 392 L46 403Z')+line('M14 132 L52 399',gold,1.2))

  // Neck finishes and overlapping supports.
  if(any('collar','dagger','opencollar'))over+=pair(panel('M11 59 L27 66 L'+(any('dagger')?'23 97':any('opencollar')?'34 81':'20 84')+' L2 75Z'))
  if(any('notch','opencollar'))over+=pair(panel('M10 61 L'+(any('broad')?'38 73 L23 78 L34 82':'28 71 L19 75 L26 80')+' L0 105 L14 75Z'))
  if(any('peter','scallopcollar'))over+=pair(at(0,any('broad')?-11:0,
     path(any('peter')?'M12 62 L29 66 Q34 85 16 85 Q6 85 0 75 Q11 72 12 62Z':
     'M12 62 L27 66 Q34 73 28 76 Q29 85 21 82 Q16 91 11 83 Q2 86 0 75 Q10 73 12 62Z',pale),any('broad')?1.2:1))
  if(any('stand','highneck','roll','wing')) {
    const top=any('roll')?any('extended')?42:49:any('highneck')?48:54
    over+=panel('M-12 '+top+' Q0 '+(top+3)+' 12 '+top+' V65 Q0 70 -12 65Z')
    if(any('gap'))over+=skinShape('M-4 53 H4 L0 66Z')
    if(any('roll'))over+=line('M-13 57 Q0 64 13 57 M-11 54 Q0 60 11 54',pale)
    if(any('wing'))over+=pair(path('M0 57 L12 54 L'+(any('broad')?'33 74':'20 66')+'Z',pale))
  }
  if(any('shawl'))over+=pair(panel('M11 59 C34 72 21 90 0 111 Q17 76 11 59Z')+(any('broad')?panel('M11 59 C48 72 27 90 0 111 Q15 71 11 59Z'):''))
  if(any('sailor'))over+=isBack?panel('M-29 66 Q0 56 29 66 L32 97 H-32Z')+line('M-29 72 V94 H29 V72',pale,2):
    pair(panel('M13 62 L36 68 L0 108 V95Z')+(any('stripe')?line('M32 67 L0 104 M28 66 L0 100',pale,1.35):''))
  if(any('ruffle','frillcollar','lace','beadneck','jabotrim')){
    const z=any('frillcollar')?56:any('off')?86:any('slip','bib')?79:65
    const span=any('off')?47:any('bib','slip')?23:16
    over+=series(15,i=>{const k=(i-7)/7, x=span*k, v=z+(1-k*k)*(any('off','bib')?1:any('frillcollar')?4:10)
      if(any('jabotrim'))return dot(3*Math.sin(i),73+i*4,3.7,pale,deep)
      if(any('beadneck'))return dot(x,v+1.2,1.3,pale)
      if(any('lace'))return at(x,v,dot(0,0,1.8,'none',pale)+dot(0,2,1,pale))
      return at(x,v,path('M-2 1 L-3 '+(i%2?8:6)+' Q0 11 3 7 L2 -2Z','#c18ca0',deep,.7))
    })
  }
  if(any('neckbow'))over+=bow(any('offsettie')?17:0,71,1)
  if(any('necktie'))over+=pair(panel('M1 72 L4 70 L13 112 L6 108Z'))
  if(any('trim'))inside+=line('M-16 62 Q0 94 16 62',pale,2.8)
  if(any('keyhole','keylong','diamond'))inside+=skinShape(any('diamond')?'M0 102 L13 119 L0 137 L-13 119Z':
    any('keylong')?'M0 69 C-27 119 27 119 0 69Z':'M0 75 C-20 102 20 102 0 75Z')
  if(any('cutout','cutouts')){const opening=skinShape('M37 106 Q-4 126 37 147Z');inside+=any('cutouts')?pair(opening):opening}
  // Fastening diagrams are deliberately enlarged at the scale of the bodice.
  if(any('buttons','doublebuttons','halfbuttons','vest','jacket','doublerow','openingMark')){
    const stop=any('halfbuttons','vest','jacket')&&!any('coat','blazer')?y:Math.min(h-3,320)
    const row=(x:number)=>series(Math.floor((stop-81)/15)+1,i=>dot(x,81+i*15,2.35,gold,deep))
    inside+=line('M-4 73 V'+stop+' M4 73 V'+stop,fine,1.2)+(any('doublebuttons','doublerow')?pair(row(12)):row(0))
  }
  if(any('zip','invisible','sidezip')){
    const x=any('sidezip')?23:0,z=any('shortzip')?118:175,t=any('hook')?86:75
    inside+=line('M'+x+' '+t+' V'+z,any('zip')?deep:pale,any('zip')?6:1)
    if(any('zip')) inside+=series(Math.floor((z-t)/3),i=>line('M'+(x-2)+' '+(t+i*3)+' h4',gold,1.3))
    inside+=path('M'+(x-1.7)+' '+t+' h3.4 l1 9 h-5Z',gold,deep,.7)
  }
  if(any('hooks','hook','snaps','snap')){
    const n=any('hook','snap')?1:5
    inside+=at(any('offsnap')?15:0,74,line('M0 -6 v90',fine,1.2)+series(n,i=>at(0,4+i*16,any('hooks','hook')?
       line('M-8 -3 H1 C8 -3 8 3 1 3 H-8 M8 -5 V5 M-6 -4 V4',gold,1.8):
       dot(-6,0,4.4,pale,deep)+dot(-6,0,2,deep)+dot(6,0,4.4,gold,deep)+dot(6,0,2,lining))))
  }
  if(any('laceup','ladder','frontstays')){
    inside+=path('M-11 74 H11 L8 132 H-8Z',any('frontstays')?pale:lining,fine)
    inside+=series(6,i=>at(0,(any('frontstays')?85:76)+i*8,
      pair(dot(10,0,1.8,gold,deep))+(i===5?'':any('ladder')?line('M-10 0 H10',pale,1.7):
        pair(line('M-10 0 L10 8',any('frontstays')?deep:gold,1.25)))))
  }
  if(any('bib')&&any('curve'))inside+=line('M-31 100 Q0 85 31 100',gold,1.6)
  if(any('pocket','pockets'))inside+=any('pocket')?panel('M12 96 H29 V109 L21 113 L12 109Z'):
    pair(panel('M14 159 H37 V186 H14Z')+line('M13 162 H38',pale))
  // Skirt panels and supporting layers.
  const baseY=any('yoke')?168:y+2
  if(any('skirtwrap','wrap','buttonwrap','petal'))inside+=
    path('M23 '+y+' Q20 '+(y+34)+' '+(any('petal')?any('offsetedge')?18:0:-W*.75)+' '+(any('petal')?h-48:h)+' H-115 V'+y+'Z',lining,pale,1.4,'fill-opacity=".38"')
  if(any('gore','manygore','longprincess','inserts','spiral','spiralextra')) {
    const n=any('manygore','spiralextra')?9:5
    inside+=series(n,i=>{
      const ratio=(2*i+1-n)/n,x=ratio*W
      if(any('inserts'))return path('M'+x+' '+(h+8)+' l'+(-W*.14)+' 0 L'+(ratio*34)+' '+(any('highinsert')?199:h-77)+' L'+(x+W*.14)+' '+(h+8)+'Z','#c08094',gold,1)
      return line('M'+(ratio*w)+' '+baseY+' Q'+(ratio*w+(any('spiral')?50:0))+' '+((h+baseY)/2)+' '+(x+(any('spiral')?-27:0))+' '+h,gold)
    })
  }
  if(any('lowtier','lowseam'))inside+=line('M-40 288 Q0 309 40 288',gold,1.5)+(any('lowtier')?line('M-64 328 Q0 345 64 328 M-92 354 Q0 377 92 354',pale):'')
  if(any('circle','flow','full','ball','bubble','gather','robe','tulip'))inside+=
    series(any('flow')?10:7,i=>{
      const r=any('flow')?(i-4.5)/5:(i-3)/3.8
      const u=any('flow')?80:baseY
      return path('M'+(r*(w-4))+' '+u+' Q'+(r*W*.84+8)+' '+((u+h)/2)+' '+(r*W+5)+' '+h+
        ' l-11 1 Q'+(r*W*.7-5)+' '+((u+h)/2)+' '+(r*(w-4))+' '+u+'Z',i%2?pale:deep,'none',0,'opacity=".15"')
    })
  if(any('gather','tulip'))inside+=series(19,i=>line('M'+(i-9)*w/10+' '+baseY+' l'+(i-9)*.7+' '+(i%3*6+10),i%2?deep:gold))
  if(any('pleats','box','accordion','inverted')){
    const n=any('accordion')?35:any('box','inverted')?5:15
    inside+=series(n,i=>{
      const x=(i+.5-n/2)*2/n
      const group=any('box','inverted'), d=group?(any('box')?.11:-.11):.7/n
      return path('M'+(x*w)+' '+baseY+' L'+(x*W)+' '+h+' h'+(d*W)+' L'+((x+d*.3)*w)+' '+baseY+'Z',lining,fine,.75)+
        (group?line('M'+((x-.09)*w)+' '+baseY+' L'+((x-.13)*W)+' '+h,gold):'')
    })
  }
  if(any('yoke'))inside+=path('M-30 134 H30 L42 164 Q0 '+(any('flatyoke')?164:184)+' -42 164Z',lining,gold)
  if(any('tier','twotier','multitier','flounce','bubble')){
    const n=any('flounce')?(any('double')?2:1):any('multitier')?4:any('twotier','bubble')?1:2
    inside+=series(n,i=>{
      const z=any('bubble')?h-16:any('flounce')?h-(any('extended')?75:29)*(i+1):y+(h-y)*(i+1)/(n+1)
      return line('M-102 '+(z-7)+' q102 17 204 0',gold,1.7)+series(15,j=>line('M'+(j-7)*radius(z)/7+' '+(z+1-j%3)+' l'+(j-7)*.7+' '+(4+j%4*3),fine))
    })
  }
  if(any('bias'))inside+=series(25,i=>line('M-90 '+(y+i*16)+' l180 -180',gold,.8,dash))
  if(any('slit','doubleslit','midslit')){
    const s=any('midslit')?0:W*.53
    const gap=path('M'+s+' '+(h-72)+' l-8 79 h15Z',skin,stroke)
    inside+=any('doubleslit')?pair(gap):gap
  }
  if(any('vent','vents')){const q=at(any('vents')?16:0,h,path('M-4 6 V-'+(any('longvent')?92:61)+' l10 8 V5Z',lining,gold));inside+=any('vents')?pair(q):q}
  if(any('sheer'))inside+=path('M-75 '+(any('deep')?h-28:h-76)+' h150 V408 H-75Z','#d3b9c5',fine)+
     pair(path('M8 '+(any('deep')?h-28:h-76)+' L11 348 L24 357 L29 '+(any('deep')?h-28:h-76)+'Z','#b696a4','none',0,'opacity=".56"'))
  if(any('overlay','robe'))inside+=isBack?pair(series(4,i=>line('M'+(i*3+7)+' 65 L'+(i*12+16)+' '+h,gold))):
    pair(path('M15 134 Q26 216 '+(W*.7)+' '+(h+4)+' H118 V134Z',lining,gold,1.6))
  if(any('overlayer','apron'))inside+=path(any('apron')?'M-25 133 H25 L39 274 Q0 291 -39 274Z':'M-37 133 H37 L69 281 Q0 304 -69 281Z','#ab788b',gold)+
     (any('ruffle')?pair(series(14,i=>dot(26+i,136+i*10,4,pale))):'')
  if(any('waterfall'))inside+=series(any('double')?2:1,k=>series(any('extended')?6:4,i=>at(25-i*6-k*15,140+i*28,panel('M0 0 Q-30 22 3 40 L18 45 Q-2 22 0 0Z')+glint('M-4 8 L0 35'))))
  if(any('bustle'))over+=series(any('extended')?5:3,i=>at(0,137+i*19,panel('M-31 0 C-75 21 -33 60 0 53 C33 60 75 21 31 0 Q0 24 -31 0Z')+line('M-44 14 Q0 58 44 14',pale)))
  if(any('cape'))over+=path('M-26 67 L-96 394 Q0 423 96 394 L26 67Z','#ab788b',pale,1,'opacity=".72"')
  if(any('scallop','hanky')&&any('double','short'))inside+=line('M'+W+' '+h+' '+edge,fine,1.2,'transform="translate(0 -8)"')
  if(any('flounce'))inside+=series(16,i=>{const p=(i-7.5)/8;return line('M'+p*(W-6)+' '+(h-(any('extended')?73:28))+' L'+(p*W+3)+' '+h,fine,1.15)})
  if(any('smoke','shirr','pintuck')){
    const z=any('high')?88:any('extended')?79:100
    if(any('pintuck'))inside+=pair(series(any('extended')?9:4,i=>line('M'+((any('double')?10:2)+i*3)+' 60 v64',gold,1.2)))
    else inside+=series(any('extended')?8:4,i=>at(0,z+6*i,
      any('smoke')?line('M-48 0 '+series(12,()=> 'l4 -3 4 3 '),gold,1.2)+line('M-48 0 '+series(12,()=> 'l4 3 4 -3 '),fine,.95):
      line('M-45 0 '+series(24,()=> 'q2 2 4 0 '),gold,1.25)))
  }
  if(any('embroider','applique')){
    const flower=series(5,i=>'<g transform="rotate('+i*72+')">'+path('M0 0 Q-8 -13 0 -14 Q8 -13 0 0Z',any('applique')?gold:'none',any('applique')?deep:pale,1.1)+'</g>')+dot(0,0,2.3,pale)
    const one=at(16,98,flower,any('applique')?1.22:.66)+line('M16 105 Q11 119 22 132 M14 118 q-9 -10 -6 1Z',gold,1.35)
    inside+=any('border')?series(5,i=>at(i*12-24,120,flower,.42)):any('double')?pair(one):one+(any('extended')?at(-8,108,flower,.72):'')
  }
  if(any('lacepanel'))inside+=series(10,i=>at(0,75+6*i,dot(-3,0,3,'none',pale)+dot(3,0,3,'none',pale)))
  if(any('scatter','beads'))inside+=series(8,i=>series(12,j=>dot((j-5.5)*5.4,(any('scatter')?((j*23+i*17)%102)+67:(i%2)*4+Math.floor(i/2)*26+90+Math.abs(j-5.5)*1.6),1.1,gold)))
  if(any('weight'))inside+=line('M-99 '+(h-12)+' h198',gold,11)
  if(any('fringe'))over+=series(27,i=>line('M'+(i-13)*(W-2)/13+' '+(h-6)+' l'+(i%3-1)*3+' '+(17+i%3*4),cloth,2.35))
  if(any('lustre'))inside+=pair(path('M18 81 Q8 124 20 145 L31 254 L21 318 L16 174Z',pale,'none',0,'opacity=".42" '+(any('lower')?'transform="translate(0 110)"':'')))
  const point=mark?refPoints[mark]:undefined
  if(point)over+=at(point[0],point[1],dot(0,0,13,'none','#fff3cf')+line('M-18 0 H-10 M10 0 H18 M0 -18 V-10 M0 10 V18','#b15f32',2)+dot(0,0,10.5,'none','#c26633')+dot(0,0,2.3,gold,deep))
  const foreground='<g clip-path="url(#'+uid+')">'+inside+'</g>'
  const box=windows[crop]??windows['figure']
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+box+'" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">'+
    '<defs><clipPath id="'+uid+'"><path d="'+D+'"/></clipPath></defs>'+ground+rulers+rear+body+behind+material(D)+foreground+line(D,stroke,1.38)+over+'</svg>'
}
