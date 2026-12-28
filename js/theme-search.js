// sRGB → OKLab. 밝기와 색감을 분리해 색상 필터와 추천에 함께 쓴다.
function themeLab(hex){
  return rgbLab(...hex.slice(1).match(/../g).map(pair => parseInt(pair,16)));
}

function rgbLab(red,green,blue){
  const [r,g,b] = [red,green,blue].map(channel => {
    const v = channel/255;
    return v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4;
  });
  const l = Math.cbrt(.41222*r + .53633*g + .05145*b);
  const m = Math.cbrt(.21190*r + .68070*g + .10740*b);
  const s = Math.cbrt(.08830*r + .28170*g + .63000*b);
  return {
    L: .21045*l + .79362*m - .00407*s,
    a: 1.978*l - 2.429*m + .451*s,
    b: .0259*l + .7828*m - .8087*s
  };
}

function indexThemes(themes){
  const chroma = c => Math.hypot(c.a,c.b);
  return Object.fromEntries(Object.entries(themes).map(([name,t]) => {
    const colors = [t.outerBg,t.card,t.hl,t.hl2 || t.hl,t.accent].map(themeLab);
    // 흰 본문에 묻히지 않도록 채도가 가장 높은 색을 대표색으로 삼는다.
    const main = colors.reduce((x,y) => chroma(x) >= chroma(y) ? x : y);
    const angle = (Math.atan2(main.b,main.a)*180/Math.PI + 360) % 360;
    const hue = chroma(main)<.026 ? 8 :
      [38,72,115,165,212,273,320,360].findIndex(end => angle < end);
    return [name, {colors,hue,soft:chroma(main)<.085,
      white:t.card.toLowerCase()==='#ffffff', light:colors[1].L>=.65}];
  }));
}

// 원본 비율과 무관하게 각 영역을 같은 비중으로 표본화한다.
function photoThemes(image,index){
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image,0,0,32,32);
  const pixels = ctx.getImageData(0,0,32,32).data;
  const samples = [], edge = [];
  for (let i=0; i<pixels.length; i+=4){
    if (pixels[i+3]<128) continue;
    const color = rgbLab(pixels[i],pixels[i+1],pixels[i+2]);
    samples.push(color);
    const x = (i/4)%32, y = Math.floor(i/128);
    if (x<4 || x>=28 || y<4 || y>=28) edge.push(color);
  }
  if (!samples.length) throw new Error('사진에 분석할 색이 없습니다.');

  // 사진의 전체 색감과 가장자리 배경을 각각 비교한다.
  const distance = (x,y) => Math.hypot((x.L-y.L)*.55,x.a-y.a,x.b-y.b);
  const background = edge.length ? edge : samples;
  return Object.entries(index).map(([name,{colors}])=>{
    let total = 0, border = 0;
    for (const sample of samples){
      let best = Infinity;
      for (const color of colors) best = Math.min(best,distance(sample,color));
      total += best;
    }
    for (const sample of background) border += distance(sample,colors[0]);
    return {name,score:total/samples.length + .45*border/background.length};
  }).sort((a,b)=>a.score-b.score).slice(0,6).map(item=>item.name);
}
