// Deterministic, independent Monte Carlo replications. Each method sees
// exactly the same measurements for a given trial.
const P=require('../physics.js'),I=require('../inverse.js');
const trials=Number(process.argv[2] || 12);
const methods=Object.keys(I.methods);
const truth=P.truth('gaussian',1,I.M);
const median=arr=>{
  const sorted=arr.slice().sort((a,b)=>a-b),m=sorted.length>>1;
  return sorted.length%2?sorted[m]:(sorted[m-1]+sorted[m])/2;
};
console.log(['observations','N','noise_deg','seeds',...methods].join(','));
for(const [paired,count,noise] of [[false,100,0],[false,1000,0],[false,10000,0],[true,1000,0],[false,1000,2],[true,1000,2]]){
  const scores=methods.map(()=>[]);
  for(let seed=1;seed<=trials;seed++){
    const data=P.experiment({key:'gaussian',energy:1,seed,count,noise});
    methods.forEach((key,i)=>{
      const f=I.solve(data.measured,paired?data.x:null,key).at(-1);
      scores[i].push(I.score(f,truth).relative);
    });
  }
  console.log([paired?'paired':'angle',count,noise,trials,...scores.map(v=>median(v).toFixed(3))].join(','));
}
