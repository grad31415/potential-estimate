(function (root) {
  'use strict';
  const { R, fieldAt, trajectory, closest, deflection } = Physics;
  const { M, atRadius } = Inverse;
  const { t, particles } = I18n;
  const teal = '#50e0c2', gold = '#ffbc63', violet = '#be9afd';
  const muted = '#96aabe', gridColor = '#263345', tau = 2 * Math.PI;
  const mono = 'Consolas,monospace', sans = '"Segoe UI","Yu Gothic UI",sans-serif';
  const display = (n, digits = 2) => n.toFixed(digits);
  function surface(canvas) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    const width = Math.round(w * dpr), height = Math.round(h * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.setLineDash([]);
    ctx.lineJoin = ctx.lineCap = 'round';
    return { ctx, w, h, dpr };
  }
  function line(c, x, y, a, b, color, width = 1) {
    c.beginPath(); c.moveTo(x, y); c.lineTo(a, b);
    c.strokeStyle = color; c.lineWidth = width; c.stroke();
  }
  function label(c, msg, x, y, color = muted, align = 'left', size = 12, family = mono) {
    c.fillStyle = color;
    c.font = size + 'px ' + family;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(msg, x, y);
  }
  function dot(c, x, y, r, color, stroke = false) {
    c.beginPath(); c.arc(x, y, r, 0, tau);
    if (stroke) { c.lineWidth = 1; c.strokeStyle = color; c.stroke(); }
    else { c.fillStyle = color; c.fill(); }
  }
  function glow(c, x, y, radius, colors) {
    const g = c.createRadialGradient(x, y, 0, x, y, radius);
    colors.forEach(([t, color]) => g.addColorStop(t, color));
    dot(c, x, y, radius, g);
  }
  function stroke(c, points, color, width, dashed = false) {
    c.beginPath();
    points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    if (dashed) c.setLineDash([6, 5]);
    c.strokeStyle = color; c.lineWidth = width; c.stroke();
    c.setLineDash([]);
  }
  function arrow(c, x, y, theta, color, size = 5) {
    c.save(); c.translate(x, y); c.rotate(theta);
    c.beginPath(); c.moveTo(size, 0); c.lineTo(-size * 0.7, size * 0.65);
    c.lineTo(-size * 0.7, -size * 0.65); c.closePath(); c.fillStyle = color; c.fill();
    c.restore();
  }

  // A static layer for the field and orbits. The moving lights follow the
  // actual time steps from Verlet; b is signed for display in a common plane.
  let tracks = [], probe, rMin, buffer, backgroundKey, current, selected;
  function prepare(config, data) {
    current = config;
    rMin = closest(config.key, config.energy, 0);
    const count = 34;
    const chosen = [];
    if (data) {
      const available = Array.from(data.x, (x, i) => x * R * data.sign[i]).sort((a,b) => a-b);
      // Take one representative actual shot near each signed target b.
      for (let j = 0; j < count && available.length; j++) {
        const b = ((j + 0.5) / count * 2 - 1) * R;
        let idx = 0;
        while (idx+1 < available.length && Math.abs(available[idx+1]-b) < Math.abs(available[idx]-b)) idx++;
        chosen.push(available.splice(idx, 1)[0]);
      }
    } else {
      for (let i = 0; i < count; i++) chosen.push(R * (2*(i+0.5)/count - 1));
    }
    tracks = chosen.map(b => trajectory(config.key, config.energy, b).path);
    setProbe(selected ?? 2.1);
  }
  function setProbe(b) {
    selected = b;
    probe = trajectory(current.key, current.energy, b);
    probe.angle = deflection(current.key, current.energy, b);
    backgroundKey = '';
    return probe.angle / Math.PI * 180;
  }

  function baseLayer(w, h, dpr, x0, y0, scale, axes) {
    buffer = document.createElement('canvas');
    buffer.width = Math.round(w*dpr); buffer.height = Math.round(h*dpr);
    const c = buffer.getContext('2d');
    c.scale(dpr,dpr);
    c.fillStyle='#06101d'; c.fillRect(0,0,w,h);
    glow(c,x0,y0,w*.58,[[0,'#12304ba8'],[.75,'#0d223b40'],[1,'#0b203600']]);
    for (let i = -Math.floor(x0/scale); i <= Math.ceil((w-x0)/scale); i++) {
      line(c,x0+i*scale,0,x0+i*scale,h,'#6396ab13');
      for (let j = -Math.ceil(y0/scale); j <= h/scale/2; j++) {
        c.fillStyle='#83b1be29'; c.fillRect(x0+i*scale-.75,y0+j*scale-.75,1.5,1.5);
      }
    }
    for (let j = -Math.floor(y0/scale); j <= y0/scale; j++)
      line(c,0,y0+j*scale,w,y0+j*scale,'#6396ab13');
    c.setLineDash([4,7]);
    line(c,0,y0,w,y0,'#6f93af73');
    line(c,x0,0,x0,h,'#6f93af49');
    c.setLineDash([]);
    const unit = scale*rMin;
    glow(c,x0,y0,unit*2.1,[[0,'#f98528aa'],[.36,'#f58c2839'],[.65,'#ef933012'],[1,'#fa843000']]);
    for (const t of [0.32,0.54,0.76,1,1.24,1.49,1.76]) {
      if (rMin*t > R) break;
      dot(c,x0,y0,unit*t,t===1?'#ffb3586e':t>1?'#ffb35823':'#ffb35842',true);
    }
    dot(c,x0,y0,unit,'#ff99300b');
    const core = Math.min(15,Math.max(8,unit*.24));
    glow(c,x0,y0,core*3.7,[[0,'#ffeab7'],[.15,'#ffbc64b0'],[.5,'#ff8b3133'],[1,'#ff932000']]);
    const orb = c.createRadialGradient(x0-core*.3,y0-core*.36,core*.05,x0,y0,core);
    orb.addColorStop(0,'#fff8dc'); orb.addColorStop(.45,'#ffd289'); orb.addColorStop(1,'#fc9934');
    dot(c,x0,y0,core,orb); dot(c,x0,y0,core,'#ffe0a1',true);
    const pos = ([x,y]) => [x0+x*scale,y0-y*scale];
    // Continue the incident and outgoing free motion to the viewport edges,
    // including in very wide or short windows.
    const project = path => {
      const projected = path.map(pos);
      const first = projected[0], [x,y] = projected.at(-1), [px,py] = projected.at(-2);
      const tail = Math.max(0, Math.ceil((x0+30)/(.036*scale) - 12/.036));
      const head = Math.max(0, Math.ceil((Math.hypot(x0,y0)+65)/(.036*scale) - 13/.036));
      const before = Array.from({length:tail},(_,i)=>[first[0]-(tail-i)*scale*.036,first[1]]);
      const after = Array.from({length:head},(_,i)=>[x+(x-px)*(i+1),y+(y-py)*(i+1)]);
      return before.concat(projected,after);
    };
    const paths=tracks.map(project);
    const beam = c.createLinearGradient(0,0,w,0);
    beam.addColorStop(0,'#38b9d144');beam.addColorStop(.35,'#4adcd3a4');
    beam.addColorStop(.64,'#4fe1ce91');beam.addColorStop(1,'#38bccf22');
    for (const path of paths) {
      stroke(c,path.filter((_,i)=>i%3===0),beam,1);
    }
    const py = y0-selected*scale;
    const [x,y] = pos([-selected*Math.tan(probe.angle/2), selected]);
    c.setLineDash([4,5]);
    line(c,x0-w*.22,py,x0+w*.32,py,'#ffd38887');
    line(c,x,y,x+Math.cos(probe.angle)*w,y-Math.sin(probe.angle)*w,'#ffd38879');
    const bx = Math.max(35,x0-w*.34);
    line(c,bx,y0,bx,py,'#ffcb7bcb');
    c.setLineDash([]);
    if (selected * scale > 13) {
      arrow(c,bx,py+3,-Math.PI/2,gold,3.8); arrow(c,bx,y0-3,Math.PI/2,gold,3.8);
      label(c,'b',bx-12,(y0+py)/2,'#ffdb9f','center',17,'Georgia');
    }
    if (probe.angle>.055 && selected>.05) {
      const radius = Math.min(54,Math.max(22,py*.55));
      c.beginPath();c.moveTo(x,y);c.arc(x,y,radius,-probe.angle,0);c.closePath();
      c.fillStyle='#ffbd5924';c.fill();
      c.beginPath();c.arc(x,y,radius,-probe.angle,0);
      c.strokeStyle='#ffce80';c.lineWidth=1.4;c.stroke();
      label(c,'χ',x+(radius+13)*Math.cos(probe.angle/2),y-(radius+13)*Math.sin(probe.angle/2),
        '#ffdc9d','center',18,'Georgia');
    }
    const points = project(probe.path);
    stroke(c,points,'#ffb55623',6);stroke(c,points,'#ffbf66',2);
    const guide = points.find(([xx]) => xx > w*.245);
    if (guide) arrow(c,guide[0],guide[1],0,gold,5);
    axes.trails = [...paths,points];
  }

  const axes = {};
  function drawBurst(c, flight, progress, x0, y0, scale) {
    const {paths:p,size,samples,pitch,dt} = flight;
    const extent = Math.hypot(x0,y0)/scale+1;
    for (let j = 0; j < size; j++) {
      const base=j*pitch,end=base+2*samples-2;
      const start=(p[end+4]+.5)/current.count*.74;
      const f=(progress-start)/.26;
      if (f<0||f>1) continue;
      const time=R-extent+f*(2*extent+5);
      const i=Math.min(samples-2,Math.max(0,Math.floor(time/dt)));
      const off=base+i*2,frac=time/dt-i;
      let x,y,vx,vy;
      if(time<0){
        x=-R+time; y=p[base+1]; vx=1; vy=0;
      } else if (time/dt>=samples-1) {
        const t=time-(samples-1)*dt;
        vx=p[end+2];vy=p[end+3];x=p[end]+vx*t;y=p[end+1]+vy*t;
      } else {
        vx=(p[off+2]-p[off])/dt;vy=(p[off+3]-p[off+1])/dt;
        x=p[off]+vx*frac*dt;y=p[off+1]+vy*frac*dt;
      }
      x=x0+x*scale;y=y0-y*scale;
      const dense=size>450;
      const r=dense?1.55:2.3;
      line(c,x-vx*scale*.34,y+vy*scale*.34,x,y,'#4dffcf59',1.4);
      dot(c,x,y,r*2.7,'#24dbba28');dot(c,x,y,r,'#98ffe1');
    }
  }
  function drawBeam(canvas, time, burst, progress) {
    const {ctx:c,w,h,dpr}=surface(canvas);
    if (!w || !h || !probe) return;
    const scale=Math.min(h/10.65,w/12.7), x0=w*.515, y0=h*.5;
    const key = [w,h,dpr].join();
    if (key!==backgroundKey) {baseLayer(w,h,dpr,x0,y0,scale,axes);backgroundKey=key;}
    c.drawImage(buffer,0,0,w,h);
    c.globalCompositeOperation='lighter';
    const left = Math.max(0, (12-(x0+16)/scale)/.036);
    const clock = time * .000215;
    if (burst) drawBurst(c,burst,progress,x0,y0,scale);
    axes.trails.forEach((path,i)=>{
      const test=i===tracks.length;
      if (burst && !test) return;
      const travel = path.length-1-left;
      const n = test ? 1 : 2;
      for(let k=0;k<n;k++){
        const frac=(clock + (test ? .385 : i*.61803399) + k/n)%1;
        const idx = Math.floor(left + frac * travel);
        const [x,y] = path[idx];
        if(x < -8 || x>w+8 || y < -8 || y>h+8) continue;
        const r=test?3.7:2.1;
        const tail = path[Math.max(0,idx-32)];
        const g=c.createLinearGradient(...tail,x,y);
        g.addColorStop(0,test?'#ff971000':'#46eda700');
        g.addColorStop(1,test?'#ffad36ce':'#38e8c5b8');
        stroke(c,path.slice(Math.max(0,idx-32),idx+1),g,r*.9);
        glow(c,x,y,r*4.5,[[0,test?'#ffb544db':'#50ffdfdd'],[.32,test?'#ec7b204f':'#1dffca42'],[1,'#17323800']]);
        dot(c,x,y,r,test?'#ffe297':'#7dffe2');
      }
    });
    c.globalCompositeOperation='source-over';
  }

  function drawGrid(c, x, y, xTicks, yTicks, fmtX, fmtY, xLabel, yLabel, size=12) {
    const l=x(xTicks[0]),r=x(xTicks.at(-1)),b=y(yTicks[0]),t=y(yTicks.at(-1));
    for (const v of xTicks) {
      line(c,x(v),t,x(v),b,gridColor);
      label(c,fmtX(v),x(v),b+16,muted,'center',size);
    }
    for (const v of yTicks) {
      line(c,l,y(v),r,y(v),gridColor);
      label(c,fmtY(v),l-9,y(v),muted,'right',size);
    }
    label(c,yLabel,l,t-15,'#bdccdc','left',size,sans);
    label(c,xLabel,r+6,b+16,'#bdccdc','left',size+1,sans);
  }

  function drawCurve(canvas, state, hover, tip) {
    const {ctx:c,w,h}=surface(canvas);
    if (!w || !h || !state.truth) return;
    const {config,truth,frame,delta,showTruth,showEstimate} = state;
    const r0=truth.r0*R, left=delta?55:42, right=w-30, top=24, bottom=h-31;
    const minR = Math.max(0,Math.floor((r0-.38)*2)/2);
    const xticks=[minR];
    for(let r=Math.floor(minR)+1;r<R;r++) if (r-minR>.32) xticks.push(r);
    xticks.push(R);
    const x=r=>left+(r-minR)*(right-left)/(R-minR);
    const value=r=>fieldAt(config.key,r);
    const estimate=r=>config.energy*atRadius(frame,r/R);
    const firstEstimate=frame?frame.radius[0]*R:Infinity;
    const firstCommon=Math.max(firstEstimate,r0);
    let max=config.energy, min=0, ticks=[0,.25,.5,.75,1].map(f=>f*max);
    if (delta && frame) {
      let m=0;
      for(let i=0;i<=400;i++) {
        const r=firstCommon+(R-firstCommon)*i/400;
        m=Math.max(m,Math.abs(estimate(r)-value(r)));
      }
      max=Math.max(.0001,Number((1.08*m).toPrecision(2)));
      min=-max; ticks=[min,0,max];
    }
    const y=v=>bottom-(v-min)*(bottom-top)/(max-min);
    drawGrid(c,x,y,xticks,ticks,r=>String(r),v=>String(v),
      ' r',delta?'Û(r) − U(r)':'U(r)',w<420?11:12);
    c.save();
    c.beginPath();c.rect(left,top,x(r0)-left,bottom-top);c.clip();
    c.fillStyle='#222d3a8f';c.fillRect(left,top,x(r0)-left,bottom-top);
    for(let i=left-200;i<=x(r0);i+=8) line(c,i,top,i+bottom-top,bottom,'#61718433');
    if(x(r0)-left>t(49,68)) label(c,t('到達不可','Unreachable'),(left+x(r0))/2,(top+bottom)/2,muted,'center',11,sans);
    c.restore();
    line(c,x(r0),top,x(r0),bottom,'#61738e');
    c.save();c.beginPath();c.rect(left,top-2,right-left,bottom-top+4);c.clip();
    if (delta && frame) {
      line(c,x(r0),y(0),right,y(0),'#6c8198');
      stroke(c,Array.from({length:401},(_,i)=>{
        const r=firstCommon+(R-firstCommon)*i/400;return [x(r),y(estimate(r)-value(r))];
      }),teal,2);
    } else {
      if (frame && showEstimate) {
        const points=Array.from(frame.radius,(r,i)=>[x(r*R),y(frame.potential[i]*config.energy)]);
        const fill=c.createLinearGradient(0,top,0,bottom);
        fill.addColorStop(0,'#43dfbf2d');fill.addColorStop(1,'#43dfbf04');
        c.beginPath();c.moveTo(points[0][0],bottom);
        points.forEach(p=>c.lineTo(...p));
        c.lineTo(right,bottom);c.closePath();c.fillStyle=fill;c.fill();
        stroke(c,points,teal,2.75);
        dot(c,...points[0],3.2,teal);
      }
      if (showTruth) {
        const points=Array.from(truth.potential,(v,i)=>[x(r0+(R-r0)*i/M),y(v*config.energy)]);
        stroke(c,points,'#15202a',3.6,true);
        stroke(c,points,gold,2.1,true);
      }
    }
    c.restore();
    const picked=frame && state.index===state.frames.length-1?state.resultRadius:null;
    if(frame && picked!=null && picked>=r0 && picked<=R){
      c.setLineDash([3,4]);line(c,x(picked),top,x(picked),bottom,'#879bb8');c.setLineDash([]);
      if(!delta&&showTruth)dot(c,x(picked),y(value(picked)),4.6,gold);
      if(picked>=firstCommon && (delta||showEstimate)){
        const py=y(estimate(picked)-(delta?value(picked):0));
        dot(c,x(picked),py,3.5,'#0a101a');dot(c,x(picked),py,2.6,teal);
      }
    }
    tip.hidden=true;
    if (hover!=null && hover>=left && hover<=right) {
      const r=minR+(hover-left)*(R-minR)/(right-left);
      line(c,hover,top,hover,bottom,'#859ab9');
      const lines=['r = '+r.toFixed(3)];
      if (r<r0) lines.push(t('到達不可','Unreachable'));
      else {
        if (showTruth||delta) lines.push(t('真値　 ','True     ')+value(r).toFixed(5));
        if (frame && (showEstimate||delta)) {
          const inside=r/R<frame.radius[0];
          lines.push(t('推定値 ','Estimate ')+(inside?t('範囲外','Out of range'):estimate(r).toFixed(5)));
          if (!inside && (showTruth||delta)) lines.push(t('差　　 ','Diff.    ')+(estimate(r)-value(r)).toFixed(5));
        }
      }
      tip.innerText=lines.join('\n');tip.hidden=false;
      tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,hover>w/2?hover-tip.offsetWidth-10:hover+10))+'px';
      tip.style.top=(top+4)+'px';
    }
    return pixel=>minR+(pixel-left)*(R-minR)/(right-left);
  }

  function drawData(canvas, state, n) {
    const {ctx:c,w,h}=surface(canvas);
    if (!w || !h || !state.data || !n) return;
    const l=55,r=w-36,top=w<440?90:74,b=h-37;
    const legendY=w<440?top-36:top-18;
    const x=v=>l+(r-l)*v;
    if(state.view==='hist'){
      const rows=Physics.angularBins(state.data.measured,n);
      const bins=rows.length,max=Math.ceil(Math.max(...rows.map(row=>row.count))/4)*4;
      const y=v=>b-(b-top)*v/max;
      const ticks=w<375?[0,1/3,2/3,1]:[0,1/6,2/6,3/6,4/6,5/6,1];
      drawGrid(c,x,y,ticks,[0,max/4,max/2,max*.75,max],
        x=>Math.round(x*180)+'°',v=>v,'',t('粒子数（発）','Particles'),11);
      label(c,'χ',r+23,b+16,muted,'center',13,sans);
      const fill=c.createLinearGradient(0,top,0,b);
      fill.addColorStop(0,teal);fill.addColorStop(1,'#36b9ab');
      const selected=rows[state.threshold/5];
      const start=x(state.threshold/180);
      c.fillStyle='#28bda710';c.fillRect(start,top,r-start,b-top);
      rows.forEach(({count,lower},i)=>{
        c.fillStyle=lower>=state.threshold?fill:'#475b74';
        const height=count ? Math.max(1,b-y(count)) : 0;
        c.fillRect(x(i/bins)+.8,b-height,(r-l)/bins-1.6,height);
      });
      c.setLineDash([3,4]);line(c,start,top,start,b,gold,1.7);c.setLineDash([]);
      arrow(c,start,top,Math.PI/2,gold,4);
      label(c,'χ ≥ '+state.threshold+'°    '+particles(selected.tail),r,legendY,teal,'right',w<420?12:14,sans);
      return selected;
    } else {
      const y=v=>b-(b-top)*v;
      drawGrid(c,x,y,[0,.25,.5,.75,1],[0,.25,.5,.75,1],x=>x*R,
        v=>v*180+'°',' b',t('散乱角 χ','Scattering angle χ'),11);
      const data = n===state.data.x.length ? state.points :
        Inverse.observations(state.data.measured.slice(0,n),state.config.mode==='paired'?state.data.x.slice(0,n):null);
      if (state.showTruth) stroke(c,Array.from(state.truth.angles,(v,i)=>[x(i/M),y(v)]),gold,1.8,true);
      const step=Math.ceil(n/4000);
      for(let i=0;i<data.length;i+=step) dot(c,x(data[i].x),y(data[i].y),1.9,'#ccd9ed86');
      if(state.frame && state.showEstimate)
        stroke(c,Array.from(state.frame.angles,(v,i)=>[x(i/M),y(v)]),teal,2.1);
      const gap=w<355?55:80, font=w<355?11:12;
      label(c,t('● 観測','● Data'),r,legendY,'#ccd9ed','right',font,sans);
      if(state.showTruth)label(c,t('┄ 真値','┄ True'),r-gap,legendY,gold,'right',font,sans);
      if(state.frame&&state.showEstimate)label(c,t('━ 推定',w<355?'━ Est.':'━ Estimate'),r-2*gap,legendY,teal,'right',font,sans);
    }
  }

  function drawLoss(canvas, frames, current) {
    const {ctx:c,w,h}=surface(canvas);
    if(!w||!h||!frames) return;
    const log=v=>Math.log10(Math.max(v,1e-14));
    const values=frames.map(f=>log(f.loss));
    const max=Math.ceil(Math.max(...values)), min=Math.min(max-1,Math.floor(Math.min(...values)));
    const x=i=>37+(w-51)*i/Math.max(frames.length-1,1);
    const y=v=>h-27-(h-40)*(v-min)/(max-min);
    const xticks=[0,Math.floor((frames.length-1)/2),frames.length-1];
    const yticks=[min];
    for(let j=min+Math.ceil((max-min)/3);j<max;j+=Math.ceil((max-min)/3)) yticks.push(j);
    yticks.push(max);
    drawGrid(c,x,y,xticks,yticks,i=>i,k=>'1e'+k,'','',11);
    const points=values.map((v,i)=>[x(i),y(v)]).slice(0,current+1);
    const [px,py]=points.at(-1);
    const fill=c.createLinearGradient(0,0,0,h);
    fill.addColorStop(0,'#43dfbf30');fill.addColorStop(1,'#43dfbf03');
    c.beginPath();c.moveTo(x(0),h-27);
    points.forEach(p=>c.lineTo(...p));c.lineTo(px,h-27);c.closePath();
    c.fillStyle=fill;c.fill();
    stroke(c,points,teal,2);dot(c,px,py,3,teal);
  }

  function neural(c,w,h,trace,reverse,time,method,large) {
    const {dims,weights,gradients,activations}=trace;
    const color=reverse?violet:teal, edge=large?46:Math.min(28,w*.12);
    const x=i=>edge+(w-2*edge)*i/3;
    const y=(i,n)=>(h-21)/2 + (n-(dims[i]-1)/2)*(h-48)/9;
    const radius=large?6.6:Math.min(4.6,w/51);
    let index=0;
    const vector=reverse?gradients:weights;
    const rays=[];
    for(let l=0;l<3;l++){
      for(let j=0;j<dims[l+1];j++){
        for(let k=0;k<dims[l];k++){
          const v=vector[index++];
          rays.push({l,x1:x(l),y1:y(l,k),x2:x(l+1),y2:y(l+1,j),v});
        }
        index++;
      }
    }
    const phase=time%2400/2400;
    for(let l=0;l<3;l++){
      const subset=rays.filter(r=>r.l===l);
      const scale=Math.max(...subset.map(r=>Math.abs(r.v)),1e-18);
      const frac=reverse?3-phase*3-l:phase*3-l;
      for(const ray of subset) {
        const {x1,y1,x2,y2,v}=ray;
        const strength=Math.sqrt(Math.abs(v)/scale);
        c.globalAlpha=.08+.55*strength;
        line(c,x1,y1,x2,y2,v>0?color:'#55a6e9',.55+strength*.8);
        c.globalAlpha=1;
        if (time>0 && frac>=0 && frac<=1 && strength>.48)
          dot(c,x1+frac*(x2-x1),y1+frac*(y2-y1),large?2.1:1.5,v>0?color:'#77beff');
      }
      if(large){
        line(c,x(l)+14,9,x(l+1)-14,9,color,1.3);
        arrow(c,reverse?x(l)+14:x(l+1)-14,9,reverse?Math.PI:0,color,4.5);
      }
    }
    const labels=[method==='fourier'?'φ(x)':method==='physics'?'s/R':'b/R','10','8',method==='physics'?'D':'χ/π'];
    dims.forEach((count,l)=>{
      for(let k=0;k<count;k++) {
        const dx=x(l),dy=y(l,k),r=(count===1?1.45:1)*radius;
        dot(c,dx,dy,r,'#0b1724');
        c.globalAlpha=.2+.78*Math.min(1,Math.abs(activations[l][k]));
        dot(c,dx,dy,r-1,activations[l][k]>=0?color:'#54a5e6');
        c.globalAlpha=1;
        dot(c,dx,dy,r,l===0||l===3?teal:'#a4bddf',true);
      }
      label(c,large&&l>0&&l<3?t('隠れ層 '+labels[l],labels[l]+' units'):labels[l],x(l),h-11,muted,'center',large?13:11,sans);
    });
  }
  function drawModel(canvas, frame, reverse, time, method, large=false) {
    const {ctx:c,w,h}=surface(canvas);
    if (!w||!h||!frame) return;
    const {trace}=frame;
    if (trace.dims) return neural(c,w,h,trace,reverse,time,method,large);
    const x=t=>15+(w-30)*t, y=v=>(h-23)*(.5-v*.4);
    if(method==='ridge'){
      const m=Math.max(1e-10,...trace.weights.map(Math.abs));
      line(c,15,y(0),w-15,y(0),gridColor);
      trace.weights.forEach((v,i)=>{
        c.fillStyle=v>=0?teal:violet;
        c.fillRect(x(i/20)+1,y(0),(w-30)/20-2,y(v/m)-y(0));
      });
      label(c,t('基底係数 1 – 20','Basis weights 1–20'),w/2,h-10,muted,'center',12,sans);
    } else if(method==='boost'){
      const m=Math.max(1e-10,...trace.leaves.map(l=>Math.abs(l.value)));
      line(c,15,y(0),w-15,y(0),gridColor);
      trace.leaves.forEach(({lo,hi,value})=>{
        const l=x(lo/M), r=x(hi/M), e=y(value/m);
        c.fillStyle=value>=0?'#50e0c235':'#be9afd35';
        c.fillRect(l,y(0),r-l,e-y(0));
        line(c,l,e,r,e,value>=0?teal:violet,2);
        line(c,l,12,l,h-34,gridColor);
      });
      label(c,t('葉ごとの補正量  /  b','Leaf correction vs. b'),w/2,h-10,muted,'center',12,sans);
    } else {
      for(let i=0;i<=4;i++) line(c,x(i/4),10,x(i/4),h-32,gridColor);
      stroke(c,Array.from(frame.angles,(v,i)=>[x(i/M),y(2*v-1)]),teal,2.4);
      label(c,t('観測から得た χ(b)','Observed χ(b)'),w/2,h-10,muted,'center',12,sans);
    }
  }
  root.Plots={prepare,setProbe,drawBeam,drawData,drawCurve,drawModel,drawLoss};
})(globalThis);
