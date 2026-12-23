const {test} = require('node:test');
const assert = require('node:assert/strict');
const P = require('../physics.js');
const I = require('../inverse.js');
const {M} = I;
const standard = {key:'gaussian', energy:1, count:1000, noise:0, seed:42, stratified:false};
const close = (x,y,tol=1e-10) => assert.ok(Math.abs(x-y)<=tol, x+' differs from '+y+' by more than '+tol);
const angles = P.experiment(standard);
const grid = f => Float64Array.from({length:M+1},(_,i)=>f(i/M));
const increasing = a => a.every((v,i)=>!i||v>=a[i-1]-1e-10);
const decreasing = a => a.every((v,i)=>!i||v<=a[i-1]+1e-10);

test('central fields and fixed-energy angular quadrature',()=>{
  for(const key in P.fields){
    for(let r=.1;r<P.R;r+=.1){
      const h=1e-6;
      const derivative=(P.fieldAt(key,r+h)-P.fieldAt(key,r-h))/(2*h);
      assert.ok(derivative<=0);
      close(P.fieldAt(key,r,true),derivative,1e-7*Math.max(1,Math.abs(derivative)));
    }
    for(const energy of [.5,1,1.5,2]){
      const truth=P.truth(key,energy,M);
      assert.equal(P.fieldAt(key,4),0);
      close(P.fieldAt(key,truth.r0*P.R),energy);
      close(truth.angles[0],1); close(truth.angles[M],0);
      assert.ok(decreasing(truth.angles) && decreasing(truth.potential));
      for(const b of [0,.1,.8,1.3,2,2.8,3.7,3.99]){
        const flight=P.trajectory(key,energy,b);
        assert.ok(flight.maxDrift<3e-5);
        close(flight.angle,P.deflection(key,energy,b),.0006*Math.PI/180);
      }
      const perfect={...I.firsov(truth.angles),angles:truth.angles};
      assert.ok(I.score(perfect,truth).relative<.1);
    }
  }
});

test('forward and inverse integrals agree with an analytic field D=1−s²',()=>{
  const d=grid(x=>1-x*x);
  const g=grid(x=>2/Math.PI*(Math.acos(x)-x*Math.sqrt(1-x*x)));
  const predicted=I.scatterFromDensity(d);
  const direct=I.integrateDensity(d), inverted=I.firsov(g);
  for(let i=0;i<=M;i++){
    const s=i/M,r=Math.exp((s*s-1)/2);
    close(predicted[i],g[i],1e-5);
    close(direct.radius[i],r,4e-5);
    close(inverted.radius[i],r,4e-5);
    close(inverted.potential[i],1-(s/r)**2,4e-5);
  }
});

test('uniform-area beam, reproducible samples, and independent measurement noise',()=>{
  assert.deepEqual(angles,P.experiment(standard));
  const noisy=P.experiment({...standard,noise:2});
  assert.deepEqual(angles.angle,noisy.angle);
  assert.deepEqual(angles.x,noisy.x);
  assert.notDeepEqual(angles.measured,noisy.measured);
  const stratified=P.experiment({...standard,stratified:true});
  assert.equal(new Set(stratified.x.map(x=>Math.floor(x*x*standard.count))).size,standard.count);
  const empirical=I.observations(angles.measured,null);
  assert.ok(decreasing(empirical.map(t=>t.y)));
  empirical.forEach(({x},i)=>close(x*x,(i+.5)/standard.count));
  const randomizedOrder=angles.measured.slice().reverse();
  assert.deepEqual(I.observations(randomizedOrder,null),empirical);
});

test('every displayed shot has the simulated outgoing angle and signed impact parameter',()=>{
  const {paths,size,pitch,samples}=P.burst(standard,angles);
  assert.equal(size,standard.count);
  for(let i=0;i<size;i++){
    const offset=i*pitch, at=offset+2*samples;
    close(paths[offset+1],angles.x[i]*P.R*angles.sign[i],1.3e-7);
    close(Math.atan2(paths[at+1],paths[at]),angles.angle[i]*Math.PI*angles.sign[i],3e-5);
    close(Math.hypot(paths[at],paths[at+1]),1,1e-5);
  }
});

test('tridiagonal loss equals explicit per-event loss',()=>{
  const obs=I.observations(angles.measured,angles.x), fn=I.objective(obs);
  const g=grid(x=>Math.cos(x*2));
  const mse=obs.reduce((acc,{x,y})=>{
    const j=Math.min(M-1,Math.floor(x*M));
    return acc+(g[j]+(g[j+1]-g[j])*(x*M-j)-y)**2;
  },0)/obs.length;
  close(fn.assess(g).loss,mse,1e-14);
});

test('angular-bin areas sum to the incident disk and count the tail including π',()=>{
  const bins=P.angularBins([0,0.5,0.5,1]);
  assert.equal(bins.length,36);
  close(bins.reduce((sum,b)=>sum+b.density*Math.PI/36,0),Math.PI*P.R**2);
  close(bins[0].b,P.R);
  close(bins[18].b,P.R*Math.sqrt(3/4));
  assert.equal(bins[35].tail,1);
  assert.equal(bins[35].count,1);
});

for(const method of ['mlp','physics','fourier']){
  test('all backpropagated weights and biases match central differences, '+method,()=>{
    const fn=I.objective(I.observations(angles.measured,null));
    const net=I.network(method,fn);
    const {w,evaluate}=net;
    const dw=evaluate().dw;
    for(let j=0;j<w.length;j++){
      const old=w[j],h=1e-5;
      w[j]=old+h;const plus=evaluate().loss;
      w[j]=old-h;const minus=evaluate().loss;
      w[j]=old;
      close(dw[j],(plus-minus)/(2*h),2e-8);
    }
  });
}

test('solvers reduce loss and reconstruct the reference experiment',()=>{
  const truth=P.truth('gaussian',1,M);
  for(const method in I.methods) {
    for(const known of [null,angles.x]){
      const frames=I.solve(angles.measured,known,method),f=frames.at(-1);
      if(method!=='direct')assert.ok(f.loss<frames[0].loss*.01);
      const score=I.score(f,truth);
      assert.ok(score.relative<(known?5:7));
      if(method==='direct'&&known)assert.ok(score.relative<.025);
      if(method==='mlp'&&!known)close(score.relative,4.7917982,1e-5);
    }
  }
});

test('noisy and sparse data stay finite on the full grid',()=>{
  for(const count of [10,137,50000]){
    const data=P.experiment({...standard,key:'power',energy:2,count,noise:10});
    const truth=P.truth('power',2,M);
    for(const method in I.methods){
      for(const known of [null,data.x]){
        const frames=I.solve(data.measured,known,method,50);
        for(const f of frames){
          assert.ok(increasing(f.radius)&&decreasing(f.potential));
          assert.ok(f.angles.every(v=>Number.isFinite(v)));
          assert.ok(f.loss>=0 && Number.isFinite(I.score(f,truth).relative));
        }
      }
    }
  }
});
