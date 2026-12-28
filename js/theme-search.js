// sRGB → OKLab. 밝기와 색감을 분리해 색상 필터와 추천에 함께 쓴다.
function themeLab(hex){
  const [r,g,b] = hex.slice(1).match(/../g).map(pair => {
    const v = parseInt(pair,16)/255;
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

function rankThemes(names,index,base,mode){
  // 바깥 배경, 본문, 대사, 속마음, 강조색 순
  const weights = [[3,3,2,1,2],[4,4,0,0,0],[0,0,4,3,0]][mode];
  const reference = index[base].colors;
  return names.filter(n => n!==base).map(name => {
    const distance = index[name].colors.reduce((sum,c,i) => {
      const other = reference[i];
      return sum + weights[i]*Math.hypot(c.L-other.L,c.a-other.a,c.b-other.b);
    },0);
    return {name,distance};
  }).sort((x,y) => x.distance-y.distance).map(item => item.name);
}
